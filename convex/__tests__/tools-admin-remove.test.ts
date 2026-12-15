/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, describe, expect, it } from "vitest";
import schema from "../schema";
import { api, internal } from "../_generated/api";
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

function isoDateWithOffset(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

afterEach(drainTrackedTests);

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

async function createTool(
  asLender: Awaited<ReturnType<typeof seededTest>>["asAlice"],
) {
  return await asLender.mutation(api.tools.create, {
    name: "Drill",
    category: "power_tools",
    condition: "good",
    description: "Cordless drill",
  });
}

describe("convex/tools remove by a non-owner Admin", () => {
  it("removes another Lender's Tool Listing and cancels pending Loans with the Admin reason", async () => {
    const { t, asAlice, asBob, asCarol } = await seededTest();
    const drill = await createTool(asAlice);
    const pendingLoanId = await asBob.mutation(api.loans.request, {
      toolId: drill,
      startDate: isoDateWithOffset(2),
      endDate: isoDateWithOffset(4),
    });

    await asCarol.mutation(api.tools.remove, { toolId: drill });

    expect(await asAlice.query(api.tools.listMine, {})).toEqual([]);
    expect(await t.query(api.tools.listPublic, {})).toEqual([]);

    const loan = await t.run(async (ctx) => ctx.db.get(pendingLoanId));
    expect(loan).toMatchObject({
      status: "cancelled",
      cancelReason: "Tool Listing removed by an Admin",
    });
  });

  it("still rejects a non-owner regular Member", async () => {
    const { t, asAlice, asBob } = await seededTest();
    const drill = await createTool(asAlice);

    await expect(
      asBob.mutation(api.tools.remove, { toolId: drill }),
    ).rejects.toThrow("Only the Lender can remove this Tool Listing");

    expect(await t.query(api.tools.listPublic, {})).toHaveLength(1);
  });

  it("still rejects removal when an approved Loan exists, even for an Admin", async () => {
    const { asAlice, asBob, asCarol } = await seededTest();
    const drill = await createTool(asAlice);
    const approvedLoanId = await asBob.mutation(api.loans.request, {
      toolId: drill,
      startDate: isoDateWithOffset(2),
      endDate: isoDateWithOffset(4),
    });
    await asAlice.mutation(api.loans.approve, { loanId: approvedLoanId });

    await expect(
      asCarol.mutation(api.tools.remove, { toolId: drill }),
    ).rejects.toThrow("Cannot remove a Tool Listing with an active approved Loan");

    expect(await asAlice.query(api.tools.listMine, {})).toHaveLength(1);
  });
});
