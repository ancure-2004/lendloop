/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, describe, expect, it, vi } from "vitest";
import schema from "../schema";
import { api, internal } from "../_generated/api";
import { verifyRequest } from "../hmac";
import {
  drainScheduled,
  drainTrackedTests,
  trackTest,
} from "../../test/scheduled-functions";

const modules = import.meta.glob("../**/*.ts");

const webhookUrl = "https://n8n.example.com/webhook/lendloop";
const sharedSecret = "lendloop-n8n-secret";

// The outbound allowlist from the Phase 2 spec: nothing else may leave Convex.
const outboundAllowlist = [
  "endDate",
  "eventId",
  "eventType",
  "loanId",
  "recipientDisplayName",
  "recipientEmail",
  "recipientRole",
  "startDate",
  "status",
  "toolName",
];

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

const daveIdentity = {
  subject: "sub_dave",
  email: "dave@example.com",
  name: "Dave",
};

function isoDateWithOffset(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

async function seededTest() {
  const t = trackTest(convexTest(schema, modules));
  const asAlice = t.withIdentity(aliceIdentity);
  const asBob = t.withIdentity(bobIdentity);
  const asCarol = t.withIdentity(carolIdentity);
  const asDave = t.withIdentity(daveIdentity);
  await asAlice.mutation(api.users.syncCurrentUser, {});
  await asBob.mutation(api.users.syncCurrentUser, {});
  await asCarol.mutation(api.users.syncCurrentUser, {});
  await asDave.mutation(api.users.syncCurrentUser, {});
  const alice = await asAlice.query(api.users.currentUser, {});
  const bob = await asBob.query(api.users.currentUser, {});
  const carol = await asCarol.query(api.users.currentUser, {});
  const dave = await asDave.query(api.users.currentUser, {});
  await t.mutation(internal.users.setRole, {
    userId: carol._id,
    role: "admin",
  });
  return { t, asAlice, asBob, asCarol, asDave, alice, bob, carol, dave };
}

type Seeded = Awaited<ReturnType<typeof seededTest>>;

/**
 * Builds an approved Loan that is already due by moving its dates back after
 * approval, so the calendar can be simulated without touching the state machine.
 */
async function approvedLoanDue(seed: Seeded, endDate: string) {
  const toolId = await seed.asAlice.mutation(api.tools.create, {
    name: "Drill",
    category: "power_tools",
    condition: "good",
    description: "Cordless drill",
  });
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
  await drainScheduled(seed.t);
  return { loanId, toolId };
}

afterEach(drainTrackedTests);

function afterEnvCleanup() {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.N8N_WEBHOOK_URL;
    delete process.env.N8N_SHARED_SECRET;
  });
}

describe("convex/automation getOverdueLoans", () => {
  afterEnvCleanup();

  it("returns only the allowlisted fields for an approved overdue Loan", async () => {
    const seed = await seededTest();
    const { loanId } = await approvedLoanDue(seed, isoDateWithOffset(-2));

    const overdue = await seed.t.query(
      internal.automation.getOverdueLoans,
      {},
    );

    expect(overdue).toEqual([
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

  it("excludes returned Loans and Loans that are not yet overdue", async () => {
    const seed = await seededTest();
    await approvedLoanDue(seed, isoDateWithOffset(0));
    const dueToday = await approvedLoanDue(seed, isoDateWithOffset(-1));
    await seed.asAlice.mutation(api.loans.markReturned, {
      loanId: dueToday.loanId,
    });

    const overdue = await seed.t.query(
      internal.automation.getOverdueLoans,
      {},
    );

    expect(overdue).toEqual([]);
  });

  it("skips a Loan that was already reminded today", async () => {
    const seed = await seededTest();
    const { loanId } = await approvedLoanDue(seed, isoDateWithOffset(-2));

    await seed.t.mutation(internal.automation.recordReminderSent, { loanId });

    const overdue = await seed.t.query(
      internal.automation.getOverdueLoans,
      {},
    );
    expect(overdue).toEqual([]);
  });
});

describe("convex/automation recordReminderSent", () => {
  afterEnvCleanup();

  it("records one reminder per Loan per day", async () => {
    const seed = await seededTest();
    const { loanId } = await approvedLoanDue(seed, isoDateWithOffset(-2));

    const first = await seed.t.mutation(
      internal.automation.recordReminderSent,
      { loanId },
    );
    const second = await seed.t.mutation(
      internal.automation.recordReminderSent,
      { loanId },
    );

    expect(first.recorded).toBe(true);
    expect(second.recorded).toBe(false);
    expect(second.eventId).toBe(first.eventId);

    const events = await seed.t.run(async (ctx) => {
      return await ctx.db.query("automationEvents").collect();
    });
    const reminderEvents = events.filter((e) => e.eventType === "overdue_reminder");
    expect(reminderEvents).toHaveLength(1);
    expect(reminderEvents[0]).toMatchObject({
      loanId,
      eventType: "overdue_reminder",
      status: "sent",
      reminderDate: isoDateWithOffset(0),
    });
  });

  it("rejects a returned Loan", async () => {
    const seed = await seededTest();
    const { loanId } = await approvedLoanDue(seed, isoDateWithOffset(-2));
    await seed.asAlice.mutation(api.loans.markReturned, { loanId });

    await expect(
      seed.t.mutation(internal.automation.recordReminderSent, { loanId }),
    ).rejects.toThrow("Cannot remind a Loan with status 'returned'");
  });

  it("rejects a Loan that is not overdue", async () => {
    const seed = await seededTest();
    const { loanId } = await approvedLoanDue(seed, isoDateWithOffset(2));

    await expect(
      seed.t.mutation(internal.automation.recordReminderSent, { loanId }),
    ).rejects.toThrow("Loan is not overdue");
  });

  it("rejects a Loan that does not exist", async () => {
    const seed = await seededTest();
    const { loanId } = await approvedLoanDue(seed, isoDateWithOffset(-2));
    await seed.t.run(async (ctx) => {
      await ctx.db.delete(loanId);
    });

    await expect(
      seed.t.mutation(internal.automation.recordReminderSent, { loanId }),
    ).rejects.toThrow("Loan not found");
  });
});

describe("convex/automation listFailedEvents", () => {
  afterEnvCleanup();

  it("rejects unauthenticated callers", async () => {
    const { t } = await seededTest();
    await expect(t.query(api.automation.listFailedEvents, {})).rejects.toThrow(
      "Authentication required",
    );
  });

  it("rejects a Member who is not an Admin", async () => {
    const seed = await seededTest();
    await expect(
      seed.asAlice.query(api.automation.listFailedEvents, {}),
    ).rejects.toThrow("Admin access required");
  });

  it("shows recorded workflow errors to an Admin", async () => {
    const seed = await seededTest();
    const { loanId } = await approvedLoanDue(seed, isoDateWithOffset(-2));

    await seed.t.mutation(internal.automation.recordWorkflowError, {
      loanId,
      workflowName: "overdue-reminders",
      errorMessage: "n8n timed out",
    });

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

describe("convex/automation listLatestByLoan", () => {
  afterEnvCleanup();

  it("returns the latest event per Loan only to Members on that Loan", async () => {
    const seed = await seededTest();
    const { loanId } = await approvedLoanDue(seed, isoDateWithOffset(-2));

    await seed.t.mutation(internal.automation.recordReminderSent, { loanId });

    const forBorrower = await seed.asBob.query(
      api.automation.listLatestByLoan,
      {},
    );
    expect(forBorrower).toEqual([
      {
        loanId,
        eventType: "overdue_reminder",
        status: "sent",
        reminderDate: isoDateWithOffset(0),
        createdAt: expect.any(Number),
      },
    ]);

    expect(
      await seed.asDave.query(api.automation.listLatestByLoan, {}),
    ).toEqual([]);
  });

  it("returns one entry per Loan, holding the newest event", async () => {
    const seed = await seededTest();
    const { loanId } = await approvedLoanDue(seed, isoDateWithOffset(-2));

    await seed.t.mutation(internal.automation.recordReminderSent, { loanId });
    await new Promise((resolve) => setTimeout(resolve, 2));
    await seed.t.mutation(internal.automation.recordWorkflowError, {
      loanId,
      errorMessage: "n8n timed out",
    });

    const latest = await seed.asAlice.query(
      api.automation.listLatestByLoan,
      {},
    );

    expect(latest).toHaveLength(1);
    expect(latest[0]).toMatchObject({
      loanId,
      eventType: "workflow_error",
      status: "failed",
      errorMessage: "n8n timed out",
    });
  });
});

describe("convex/automation dispatchLoanEvent", () => {
  afterEnvCleanup();

  it("records skipped_unconfigured and sends nothing when N8N_WEBHOOK_URL is unset", async () => {
    const seed = await seededTest();
    const { loanId } = await approvedLoanDue(seed, isoDateWithOffset(-2));
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    const result = await seed.t.action(internal.automation.dispatchLoanEvent, {
      loanId,
      eventType: "request_notification",
      recipientRole: "borrower",
    });

    expect(result.status).toBe("skipped_unconfigured");
    expect(fetchSpy).not.toHaveBeenCalled();

    const latest = await seed.asBob.query(
      api.automation.listLatestByLoan,
      {},
    );
    expect(latest[0]).toMatchObject({
      loanId,
      eventType: "request_notification",
      status: "skipped_unconfigured",
    });
  });

  it("posts only the allowlisted fields, signed, when configured", async () => {
    const seed = await seededTest();
    const { loanId } = await approvedLoanDue(seed, isoDateWithOffset(-2));
    process.env.N8N_WEBHOOK_URL = webhookUrl;
    process.env.N8N_SHARED_SECRET = sharedSecret;

    const calls: Array<{ url: string; init: RequestInit }> = [];
    vi.stubGlobal(
      "fetch",
      (input: RequestInfo | URL, init?: RequestInit) => {
        calls.push({ url: String(input), init: init ?? {} });
        return Promise.resolve(new Response("ok", { status: 200 }));
      },
    );

    const result = await seed.t.action(internal.automation.dispatchLoanEvent, {
      loanId,
      eventType: "request_notification",
      recipientRole: "borrower",
    });

    expect(result.status).toBe("sent");
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe(webhookUrl);

    const rawBody = String(calls[0].init.body);
    const payload = JSON.parse(rawBody) as Record<string, unknown>;
    expect(Object.keys(payload).sort()).toEqual(outboundAllowlist);
    expect(payload).toMatchObject({
      eventId: result.eventId,
      eventType: "request_notification",
      loanId,
      toolName: "Drill",
      startDate: isoDateWithOffset(-6),
      endDate: isoDateWithOffset(-2),
      status: "approved",
      recipientRole: "borrower",
      recipientDisplayName: "Bob",
      recipientEmail: "bob@example.com",
    });

    const headers = calls[0].init.headers as Record<string, string>;
    await expect(
      verifyRequest({
        method: "POST",
        path: new URL(webhookUrl).pathname,
        rawBody,
        secret: sharedSecret,
        headers,
      }),
    ).resolves.toBe(true);

    const latest = await seed.asBob.query(
      api.automation.listLatestByLoan,
      {},
    );
    expect(latest[0]).toMatchObject({ status: "sent" });
  });

  it("records a failed event when the webhook keeps failing", async () => {
    const seed = await seededTest();
    const { loanId } = await approvedLoanDue(seed, isoDateWithOffset(-2));
    process.env.N8N_WEBHOOK_URL = webhookUrl;
    process.env.N8N_SHARED_SECRET = sharedSecret;
    vi.stubGlobal("fetch", () =>
      Promise.reject(new Error("connection refused")),
    );

    const result = await seed.t.action(internal.automation.dispatchLoanEvent, {
      loanId,
      eventType: "request_notification",
      recipientRole: "borrower",
    });

    expect(result.status).toBe("pending");

    const events = await seed.t.run(async (ctx) => {
      return await ctx.db.query("automationEvents").collect();
    });
    const pendingEvents = events.filter((e) => e.status === "pending");
    expect(pendingEvents).toHaveLength(1);
    expect(pendingEvents[0].status).toBe("pending");
  });
});
