/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, describe, expect, it } from "vitest";
import schema from "../schema";
import { api, internal } from "../_generated/api";
import type { Id } from "../_generated/dataModel";
import { drainTrackedTests, trackTest } from "../../test/scheduled-functions";

const modules = import.meta.glob("../**/*.ts");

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

type Seeded = Awaited<ReturnType<typeof seededTest>>;
type Session = Seeded["asAlice"];

afterEach(drainTrackedTests);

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

async function createTool(asLender: Session, name = "Drill") {
  return await asLender.mutation(api.tools.create, {
    name,
    category: "power_tools",
    condition: "good",
    description: `${name} description`,
  });
}

async function requestLoan(
  asBorrower: Session,
  toolId: Id<"tools">,
  startOffset: number,
  endOffset: number,
) {
  return await asBorrower.mutation(api.loans.request, {
    toolId,
    startDate: isoDateWithOffset(startOffset),
    endDate: isoDateWithOffset(endOffset),
  });
}

describe("convex/admin listAllLoans", () => {
  it("lists every Loan across all Members with tool and display names", async () => {
    const { asAlice, asBob, asCarol } = await seededTest();
    const drill = await createTool(asAlice, "Drill");
    const rake = await createTool(asAlice, "Rake");

    const approved = await requestLoan(asBob, drill, 2, 4);
    await asAlice.mutation(api.loans.approve, { loanId: approved });
    const pending = await requestLoan(asBob, rake, 2, 4);
    const cancelled = await requestLoan(asBob, rake, 6, 8);
    await asBob.mutation(api.loans.cancel, {
      loanId: cancelled,
      cancelReason: "Plans changed",
    });

    const rows = await asCarol.query(api.admin.listAllLoans, {});

    expect(rows).toHaveLength(3);
    expect(
      rows.find((row: { _id: string }) => row._id === approved),
    ).toMatchObject({
      toolId: drill,
      toolName: "Drill",
      lenderDisplayName: "Alice",
      borrowerDisplayName: "Bob",
      startDate: isoDateWithOffset(2),
      endDate: isoDateWithOffset(4),
      status: "approved",
    });
    expect(
      rows.find((row: { _id: string }) => row._id === pending),
    ).toMatchObject({
      toolName: "Rake",
      status: "pending",
    });
    expect(
      rows.find((row: { _id: string }) => row._id === cancelled),
    ).toMatchObject({
      status: "cancelled",
      cancelReason: "Plans changed",
    });
    expect(JSON.stringify(rows)).not.toContain("alice@example.com");
    expect(JSON.stringify(rows)).not.toContain("sub_alice");
  });
});

describe("convex/admin removeTool", () => {
  it("cancels pending and approved Loans, then deletes another Lender's listing", async () => {
    const { t, asAlice, asBob, asCarol, alice, bob } = await seededTest();
    const drill = await createTool(asAlice, "Drill");

    const approved = await requestLoan(asBob, drill, 2, 4);
    await asAlice.mutation(api.loans.approve, { loanId: approved });
    const pending = await requestLoan(asBob, drill, 6, 8);
    const declined = await requestLoan(asBob, drill, 10, 12);
    await asAlice.mutation(api.loans.decline, { loanId: declined });
    const returned = await t.run(async (ctx) =>
      ctx.db.insert("loans", {
        toolId: drill,
        lenderId: alice._id,
        borrowerId: bob._id,
        startDate: isoDateWithOffset(14),
        endDate: isoDateWithOffset(16),
        status: "returned",
      }),
    );

    await asCarol.mutation(api.admin.removeTool, { toolId: drill });

    expect(await asAlice.query(api.tools.listMine, {})).toEqual([]);
    expect(await t.query(api.tools.listPublic, {})).toEqual([]);

    const loans = await asBob.query(api.loans.listMyRequests, {});
    const byId = new Map(
      loans.map((loan: { _id: string }) => [loan._id, loan]),
    );
    expect(byId.get(approved)).toMatchObject({
      status: "cancelled",
      cancelReason: "Removed by admin",
    });
    expect(byId.get(pending)).toMatchObject({
      status: "cancelled",
      cancelReason: "Removed by admin",
    });
    expect(byId.get(declined)).toMatchObject({ status: "declined" });
    expect(byId.get(returned)).toMatchObject({ status: "returned" });
  });

  it("rejects a toolId that does not exist", async () => {
    const { asAlice, asCarol } = await seededTest();
    const drill = await createTool(asAlice, "Drill");
    await asAlice.mutation(api.tools.remove, { toolId: drill });

    await expect(
      asCarol.mutation(api.admin.removeTool, { toolId: drill }),
    ).rejects.toThrow("Tool Listing not found");
  });
});

describe("convex/admin toggleTrustedLender", () => {
  it("toggles isTrustedLender and can set it explicitly", async () => {
    const { asAlice, asCarol, alice } = await seededTest();

    await asCarol.mutation(api.admin.toggleTrustedLender, {
      userId: alice._id,
    });
    expect(
      (await asAlice.query(api.users.currentUser, {})).isTrustedLender,
    ).toBe(true);

    await asCarol.mutation(api.admin.toggleTrustedLender, {
      userId: alice._id,
    });
    expect(
      (await asAlice.query(api.users.currentUser, {})).isTrustedLender,
    ).toBe(false);

    await asCarol.mutation(api.admin.toggleTrustedLender, {
      userId: alice._id,
      isTrustedLender: true,
    });
    expect(
      (await asAlice.query(api.users.currentUser, {})).isTrustedLender,
    ).toBe(true);
  });

  it("rejects a target Member that does not exist", async () => {
    const { t, asCarol, alice } = await seededTest();
    await t.run(async (ctx) => {
      await ctx.db.delete(alice._id);
    });

    await expect(
      asCarol.mutation(api.admin.toggleTrustedLender, { userId: alice._id }),
    ).rejects.toThrow("Member not found");
  });
});

describe("convex/admin authorization", () => {
  it("rejects a normal user calling any admin function", async () => {
    const { asAlice, asBob, alice } = await seededTest();
    const drill = await createTool(asAlice, "Drill");

    await expect(asBob.query(api.admin.listAllLoans, {})).rejects.toThrow(
      "Admin access required",
    );
    await expect(
      asBob.mutation(api.admin.removeTool, { toolId: drill }),
    ).rejects.toThrow("Admin access required");
    await expect(
      asBob.mutation(api.admin.toggleTrustedLender, { userId: alice._id }),
    ).rejects.toThrow("Admin access required");

    expect(await asBob.query(api.tools.listPublic, {})).toHaveLength(1);
    expect(
      (await asAlice.query(api.users.currentUser, {})).isTrustedLender,
    ).toBe(false);
  });

  it("rejects unauthenticated callers", async () => {
    const { t, asAlice, alice } = await seededTest();
    const drill = await createTool(asAlice, "Drill");

    await expect(t.query(api.admin.listAllLoans, {})).rejects.toThrow(
      "Authentication required",
    );
    await expect(
      t.mutation(api.admin.removeTool, { toolId: drill }),
    ).rejects.toThrow("Authentication required");
    await expect(
      t.mutation(api.admin.toggleTrustedLender, { userId: alice._id }),
    ).rejects.toThrow("Authentication required");
  });
});
