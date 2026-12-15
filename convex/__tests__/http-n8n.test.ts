/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import schema from "../schema";
import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import {
  REPLAY_WINDOW_SECONDS,
  SIGNATURE_HEADER,
  signRequest,
} from "../hmac";

const modules = import.meta.glob("../**/*.ts");
const sharedSecret = "lendloop-n8n-secret";

const aliceIdentity = {
  subject: "sub_alice",
  email: "alice@example.com",
  name: "Alice",
};

const bobIdentity = {
  subject: "sub_bob",
  email: "bob@example.com",
  name: "Bob",
};

const carolIdentity = {
  subject: "sub_carol",
  email: "carol@example.com",
  name: "Carol",
};

function isoDateWithOffset(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function nowSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

async function seededTest() {
  const t = convexTest(schema, modules);
  const asAlice = t.withIdentity(aliceIdentity);
  const asBob = t.withIdentity(bobIdentity);
  const asCarol = t.withIdentity(carolIdentity);
  await asAlice.mutation(api.users.syncCurrentUser, {});
  await asBob.mutation(api.users.syncCurrentUser, {});
  await asCarol.mutation(api.users.syncCurrentUser, {});
  const alice = await asAlice.query(api.users.currentUser, {});
  const bob = await asBob.query(api.users.currentUser, {});
  const carol = await asCarol.query(api.users.currentUser, {});
  await t.mutation(internal.users.setRole, {
    userId: carol._id,
    role: "admin",
  });
  return { t, asAlice, asBob, asCarol, alice, bob, carol };
}

type Seeded = Awaited<ReturnType<typeof seededTest>>;

async function createTool(asLender: Seeded["asAlice"]) {
  return await asLender.mutation(api.tools.create, {
    name: "Drill",
    category: "power_tools",
    condition: "good",
    description: "Cordless drill",
  });
}

/**
 * Builds an approved Loan that is already due by moving its dates back after
 * approval, so the calendar can be simulated without touching the state machine.
 */
async function approvedLoanDue(seed: Seeded, endDate: string) {
  const toolId = await createTool(seed.asAlice);
  const loanId = await seed.asBob.mutation(api.loans.request, {
    toolId,
    startDate: isoDateWithOffset(1),
    endDate: isoDateWithOffset(3),
  });
  await seed.asAlice.mutation(api.loans.approve, { loanId });
  await seed.t.run(async (ctx) => {
    await ctx.db.patch(loanId, {
      startDate: isoDateWithOffset(-6),
      endDate,
    });
  });
  return { loanId, toolId };
}

async function outboundEvents(t: Seeded["t"], loanId: Id<"loans">) {
  return await t.run(async (ctx) => {
    const events = await ctx.db
      .query("automationEvents")
      .withIndex("by_loan", (q) => q.eq("loanId", loanId))
      .collect();
    return events.filter((event) => event.direction === "outbound");
  });
}

/**
 * Waits for the scheduled dispatch action to finish writing its automation
 * event. The action never runs inline with the mutation, so this is the only
 * place the test advances real time.
 */
async function waitForOutboundEvents(
  t: Seeded["t"],
  loanId: Id<"loans">,
  count: number,
) {
  let events = await outboundEvents(t, loanId);
  for (let attempt = 0; attempt < 100 && events.length < count; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 2));
    events = await outboundEvents(t, loanId);
  }
  expect(events).toHaveLength(count);
  return events;
}

const routes = [
  { method: "GET" as const, path: "/api/n8n/overdue", body: undefined },
  {
    method: "POST" as const,
    path: "/api/n8n/reminder-sent",
    body: { loanId: "10000;loans" },
  },
  {
    method: "POST" as const,
    path: "/api/n8n/error",
    body: { loanId: "10000;loans", errorMessage: "boom" },
  },
];

async function signedInit(
  method: "GET" | "POST",
  path: string,
  body?: unknown,
  timestamp = nowSeconds(),
): Promise<RequestInit> {
  const rawBody = method === "POST" ? JSON.stringify(body ?? {}) : "";
  const headers = await signRequest({
    method,
    path,
    rawBody,
    secret: sharedSecret,
    timestamp,
  });
  return {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: method === "POST" ? rawBody : undefined,
  };
}

beforeEach(() => {
  process.env.N8N_SHARED_SECRET = sharedSecret;
  delete process.env.N8N_WEBHOOK_URL;
});

afterEach(() => {
  delete process.env.N8N_SHARED_SECRET;
  delete process.env.N8N_WEBHOOK_URL;
});

describe("convex/http signed n8n routes", () => {
  it("returns only the allowlisted overdue Loans for a signed GET", async () => {
    const seed = await seededTest();
    const { loanId } = await approvedLoanDue(seed, isoDateWithOffset(-2));
    await waitForOutboundEvents(seed.t, loanId, 2);

    const response = await seed.t.fetch(
      "/api/n8n/overdue",
      await signedInit("GET", "/api/n8n/overdue"),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual([
      {
        loanId,
        toolName: "Drill",
        endDate: isoDateWithOffset(-2),
        daysOverdue: 2,
        borrowerDisplayName: "Bob",
        borrowerEmail: "bob@example.com",
      },
    ]);
  });

  it("records an idempotent reminder write-back for a signed POST", async () => {
    const seed = await seededTest();
    const { loanId } = await approvedLoanDue(seed, isoDateWithOffset(-2));
    await waitForOutboundEvents(seed.t, loanId, 2);

    const body = { loanId, reminderDate: isoDateWithOffset(0) };
    const first = await seed.t.fetch(
      "/api/n8n/reminder-sent",
      await signedInit("POST", "/api/n8n/reminder-sent", body),
    );
    expect(first.status).toBe(200);
    const firstResult = (await first.json()) as {
      eventId: string;
      recorded: boolean;
    };
    expect(firstResult.recorded).toBe(true);

    const second = await seed.t.fetch(
      "/api/n8n/reminder-sent",
      await signedInit("POST", "/api/n8n/reminder-sent", body),
    );
    expect(second.status).toBe(200);
    await expect(second.json()).resolves.toEqual({
      eventId: firstResult.eventId,
      recorded: false,
    });

    await expect(
      seed.t.query(internal.automation.getOverdueLoans, {}),
    ).resolves.toEqual([]);
  });

  it("records an n8n workflow error for a signed POST", async () => {
    const seed = await seededTest();
    const { loanId } = await approvedLoanDue(seed, isoDateWithOffset(-2));
    await waitForOutboundEvents(seed.t, loanId, 2);

    const response = await seed.t.fetch(
      "/api/n8n/error",
      await signedInit("POST", "/api/n8n/error", {
        loanId,
        workflowName: "overdue-reminders",
        errorMessage: "n8n timed out",
      }),
    );

    expect(response.status).toBe(200);
    const result = (await response.json()) as { eventId: string };
    expect(result.eventId).toEqual(expect.any(String));

    const failed = await seed.asCarol.query(
      api.automation.listFailedEvents,
      {},
    );
    expect(failed).toHaveLength(1);
    expect(failed[0]).toMatchObject({
      loanId,
      eventType: "workflow_error",
      direction: "inbound",
      status: "failed",
      workflowName: "overdue-reminders",
      errorMessage: "n8n timed out",
    });
  });
});

describe("convex/http signature verification", () => {
  for (const route of routes) {
    it(`returns 401 without a signature on ${route.method} ${route.path}`, async () => {
      const { t } = await seededTest();
      const response = await t.fetch(route.path, {
        method: route.method,
        headers: { "Content-Type": "application/json" },
        body: route.method === "POST" ? JSON.stringify(route.body) : undefined,
      });
      expect(response.status).toBe(401);
    });

    it(`returns 401 for an invalid signature on ${route.method} ${route.path}`, async () => {
      const { t } = await seededTest();
      const init = await signedInit(route.method, route.path, route.body);
      const headers = { ...(init.headers as Record<string, string>) };
      headers[SIGNATURE_HEADER] = "0".repeat(64);
      const response = await t.fetch(route.path, { ...init, headers });
      expect(response.status).toBe(401);
    });

    it(`returns 401 for a signature older than the replay window on ${route.method} ${route.path}`, async () => {
      const { t } = await seededTest();
      const response = await t.fetch(
        route.path,
        await signedInit(
          route.method,
          route.path,
          route.body,
          nowSeconds() - REPLAY_WINDOW_SECONDS - 1,
        ),
      );
      expect(response.status).toBe(401);
    });
  }
});

describe("convex/loans dispatch wiring", () => {
  it("schedules a dispatch when a Loan is requested", async () => {
    const seed = await seededTest();
    const toolId = await createTool(seed.asAlice);

    const loanId = await seed.asBob.mutation(api.loans.request, {
      toolId,
      startDate: isoDateWithOffset(2),
      endDate: isoDateWithOffset(4),
    });

    const events = await waitForOutboundEvents(seed.t, loanId, 1);
    expect(events[0]).toMatchObject({
      eventType: "request_notification",
      direction: "outbound",
      status: "skipped_unconfigured",
    });
  });

  it("schedules a dispatch when a Loan is approved", async () => {
    const seed = await seededTest();
    const toolId = await createTool(seed.asAlice);
    const loanId = await seed.asBob.mutation(api.loans.request, {
      toolId,
      startDate: isoDateWithOffset(2),
      endDate: isoDateWithOffset(4),
    });
    await waitForOutboundEvents(seed.t, loanId, 1);

    await seed.asAlice.mutation(api.loans.approve, { loanId });

    const events = await waitForOutboundEvents(seed.t, loanId, 2);
    expect(events.map((event) => event.eventType)).toEqual([
      "request_notification",
      "request_notification",
    ]);
  });

  it("schedules a dispatch when a Loan is declined", async () => {
    const seed = await seededTest();
    const toolId = await createTool(seed.asAlice);
    const loanId = await seed.asBob.mutation(api.loans.request, {
      toolId,
      startDate: isoDateWithOffset(2),
      endDate: isoDateWithOffset(4),
    });
    await waitForOutboundEvents(seed.t, loanId, 1);

    await seed.asAlice.mutation(api.loans.decline, { loanId });

    await waitForOutboundEvents(seed.t, loanId, 2);
  });

  it("schedules a dispatch when a Loan is marked returned", async () => {
    const seed = await seededTest();
    const toolId = await createTool(seed.asAlice);
    const loanId = await seed.asBob.mutation(api.loans.request, {
      toolId,
      startDate: isoDateWithOffset(2),
      endDate: isoDateWithOffset(4),
    });
    await waitForOutboundEvents(seed.t, loanId, 1);
    await seed.asAlice.mutation(api.loans.approve, { loanId });
    await waitForOutboundEvents(seed.t, loanId, 2);

    await seed.asAlice.mutation(api.loans.markReturned, { loanId });

    await waitForOutboundEvents(seed.t, loanId, 3);
  });

  it("schedules a dispatch when a Loan is cancelled", async () => {
    const seed = await seededTest();
    const toolId = await createTool(seed.asAlice);
    const loanId = await seed.asBob.mutation(api.loans.request, {
      toolId,
      startDate: isoDateWithOffset(2),
      endDate: isoDateWithOffset(4),
    });
    await waitForOutboundEvents(seed.t, loanId, 1);

    await seed.asBob.mutation(api.loans.cancel, { loanId });

    await waitForOutboundEvents(seed.t, loanId, 2);
  });
});
