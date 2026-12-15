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
  return { t, asAlice, asBob, asCarol, alice, bob, carol };
}

type Seeded = Awaited<ReturnType<typeof seededTest>>;
type Session = Seeded["asAlice"];

afterEach(drainTrackedTests);

async function createTool(asLender: Session) {
  return await asLender.mutation(api.tools.create, {
    name: "Drill",
    category: "power_tools",
    condition: "good",
    description: "Cordless drill",
  });
}

async function requestLoan(
  asBorrower: Session,
  toolId: Id<"tools">,
  startDate: string,
  endDate: string,
) {
  return await asBorrower.mutation(api.loans.request, {
    toolId,
    startDate,
    endDate,
  });
}

describe("convex/loans request", () => {
  it("rejects unauthenticated callers", async () => {
    const { t, asAlice } = await seededTest();
    const drill = await createTool(asAlice);

    await expect(
      t.mutation(api.loans.request, {
        toolId: drill,
        startDate: isoDateWithOffset(2),
        endDate: isoDateWithOffset(4),
      }),
    ).rejects.toThrow("Authentication required");
  });

  it("creates a pending Loan with the Tool Listing's owner as Lender", async () => {
    const { asAlice, asBob, alice, bob } = await seededTest();
    const drill = await createTool(asAlice);

    const loanId = await requestLoan(
      asBob,
      drill,
      isoDateWithOffset(2),
      isoDateWithOffset(4),
    );

    const [mine] = await asBob.query(api.loans.listMyRequests, {});
    expect(mine).toMatchObject({
      _id: loanId,
      toolId: drill,
      lenderId: alice._id,
      borrowerId: bob._id,
      startDate: isoDateWithOffset(2),
      endDate: isoDateWithOffset(4),
      status: "pending",
    });
    expect(await asAlice.query(api.loans.listIncoming, {})).toHaveLength(1);
  });

  it("rejects a Loan for a Tool Listing that does not exist", async () => {
    const { asBob, asAlice } = await seededTest();
    const drill = await createTool(asAlice);
    await asAlice.mutation(api.tools.remove, { toolId: drill });

    await expect(
      asBob.mutation(api.loans.request, {
        toolId: drill,
        startDate: isoDateWithOffset(2),
        endDate: isoDateWithOffset(4),
      }),
    ).rejects.toThrow("Tool Listing not found");
  });

  it("rejects self-borrowing", async () => {
    const { asAlice } = await seededTest();
    const drill = await createTool(asAlice);

    await expect(
      requestLoan(asAlice, drill, isoDateWithOffset(2), isoDateWithOffset(4)),
    ).rejects.toThrow("You cannot borrow your own Tool Listing");
  });

  it("rejects a startDate in the past", async () => {
    const { asBob, asAlice } = await seededTest();
    const drill = await createTool(asAlice);

    await expect(
      requestLoan(asBob, drill, isoDateWithOffset(-1), isoDateWithOffset(3)),
    ).rejects.toThrow("startDate cannot be in the past");
  });

  it("rejects an inverted date range", async () => {
    const { asBob, asAlice } = await seededTest();
    const drill = await createTool(asAlice);

    await expect(
      requestLoan(asBob, drill, isoDateWithOffset(5), isoDateWithOffset(3)),
    ).rejects.toThrow("endDate must be on or after startDate");
  });

  it("rejects dates that do not match YYYY-MM-DD", async () => {
    const { asBob, asAlice } = await seededTest();
    const drill = await createTool(asAlice);

    await expect(
      requestLoan(asBob, drill, "14/12/2026", isoDateWithOffset(4)),
    ).rejects.toThrow("startDate must be YYYY-MM-DD");
    await expect(
      requestLoan(asBob, drill, isoDateWithOffset(2), "2026-1-4"),
    ).rejects.toThrow("endDate must be YYYY-MM-DD");
  });
});

describe("convex/loans approve", () => {
  it("lets the Lender approve a pending Loan", async () => {
    const { asAlice, asBob } = await seededTest();
    const drill = await createTool(asAlice);
    const loanId = await requestLoan(
      asBob,
      drill,
      isoDateWithOffset(2),
      isoDateWithOffset(4),
    );

    await asAlice.mutation(api.loans.approve, { loanId });

    const [incoming] = await asAlice.query(api.loans.listIncoming, {});
    expect(incoming.status).toBe("approved");
  });

  it("rejects a non-Lender approving the Loan", async () => {
    const { asBob, asAlice, asCarol } = await seededTest();
    const drill = await createTool(asAlice);
    const loanId = await requestLoan(
      asBob,
      drill,
      isoDateWithOffset(2),
      isoDateWithOffset(4),
    );

    await expect(
      asBob.mutation(api.loans.approve, { loanId }),
    ).rejects.toThrow("Only the Lender can approve this Loan");
    await expect(
      asCarol.mutation(api.loans.approve, { loanId }),
    ).rejects.toThrow("Only the Lender can approve this Loan");

    const [incoming] = await asAlice.query(api.loans.listIncoming, {});
    expect(incoming.status).toBe("pending");
  });

  it("rejects an overlapping approve, then accepts it once the dates are cancelled", async () => {
    const { asAlice, asBob, asCarol } = await seededTest();
    const drill = await createTool(asAlice);
    const first = await requestLoan(
      asBob,
      drill,
      isoDateWithOffset(2),
      isoDateWithOffset(6),
    );
    const second = await requestLoan(
      asCarol,
      drill,
      isoDateWithOffset(4),
      isoDateWithOffset(8),
    );

    await asAlice.mutation(api.loans.approve, { loanId: first });
    await expect(
      asAlice.mutation(api.loans.approve, { loanId: second }),
    ).rejects.toThrow("This Tool Listing is already booked for those dates");

    await asBob.mutation(api.loans.cancel, { loanId: first });
    await asAlice.mutation(api.loans.approve, { loanId: second });

    const incoming = await asAlice.query(api.loans.listIncoming, {});
    const approved = incoming.find(
      (loan: { _id: string }) => loan._id === second,
    );
    expect(approved?.status).toBe("approved");
  });

  it("allows a non-overlapping approve on the same Tool Listing", async () => {
    const { asAlice, asBob, asCarol } = await seededTest();
    const drill = await createTool(asAlice);
    const first = await requestLoan(
      asBob,
      drill,
      isoDateWithOffset(2),
      isoDateWithOffset(4),
    );
    const second = await requestLoan(
      asCarol,
      drill,
      isoDateWithOffset(5),
      isoDateWithOffset(7),
    );

    await asAlice.mutation(api.loans.approve, { loanId: first });
    await asAlice.mutation(api.loans.approve, { loanId: second });

    const incoming = await asAlice.query(api.loans.listIncoming, {});
    expect(incoming.map((loan: { status: string }) => loan.status)).toEqual([
      "approved",
      "approved",
    ]);
  });

  it("rejects a returned Loan being approved again (invalid transition)", async () => {
    const { asAlice, asBob } = await seededTest();
    const drill = await createTool(asAlice);
    const loanId = await requestLoan(
      asBob,
      drill,
      isoDateWithOffset(2),
      isoDateWithOffset(4),
    );
    await asAlice.mutation(api.loans.approve, { loanId });
    await asAlice.mutation(api.loans.markReturned, { loanId });

    await expect(
      asAlice.mutation(api.loans.approve, { loanId }),
    ).rejects.toThrow("Cannot approve a Loan with status 'returned'");
  });

  it("rejects a Loan that does not exist", async () => {
    const { t, asAlice, asBob } = await seededTest();
    const drill = await createTool(asAlice);
    const loanId = await requestLoan(
      asBob,
      drill,
      isoDateWithOffset(2),
      isoDateWithOffset(4),
    );
    await t.run(async (ctx) => {
      await ctx.db.delete(loanId);
    });

    await expect(
      asAlice.mutation(api.loans.approve, { loanId }),
    ).rejects.toThrow("Loan not found");
  });
});

describe("convex/loans decline", () => {
  it("lets the Lender decline a pending Loan", async () => {
    const { asAlice, asBob } = await seededTest();
    const drill = await createTool(asAlice);
    const loanId = await requestLoan(
      asBob,
      drill,
      isoDateWithOffset(2),
      isoDateWithOffset(4),
    );

    await asAlice.mutation(api.loans.decline, { loanId });

    const [mine] = await asBob.query(api.loans.listMyRequests, {});
    expect(mine.status).toBe("declined");
  });

  it("rejects a non-Lender declining the Loan", async () => {
    const { asAlice, asBob, asCarol } = await seededTest();
    const drill = await createTool(asAlice);
    const loanId = await requestLoan(
      asBob,
      drill,
      isoDateWithOffset(2),
      isoDateWithOffset(4),
    );

    await expect(
      asBob.mutation(api.loans.decline, { loanId }),
    ).rejects.toThrow("Only the Lender can decline this Loan");
    await expect(
      asCarol.mutation(api.loans.decline, { loanId }),
    ).rejects.toThrow("Only the Lender can decline this Loan");
  });

  it("rejects declining an approved Loan", async () => {
    const { asAlice, asBob } = await seededTest();
    const drill = await createTool(asAlice);
    const loanId = await requestLoan(
      asBob,
      drill,
      isoDateWithOffset(2),
      isoDateWithOffset(4),
    );
    await asAlice.mutation(api.loans.approve, { loanId });

    await expect(
      asAlice.mutation(api.loans.decline, { loanId }),
    ).rejects.toThrow("Cannot decline a Loan with status 'approved'");
  });
});

describe("convex/loans markReturned", () => {
  it("lets the Lender mark an approved Loan returned", async () => {
    const { asAlice, asBob } = await seededTest();
    const drill = await createTool(asAlice);
    const loanId = await requestLoan(
      asBob,
      drill,
      isoDateWithOffset(2),
      isoDateWithOffset(4),
    );
    await asAlice.mutation(api.loans.approve, { loanId });

    await asAlice.mutation(api.loans.markReturned, { loanId });

    const [mine] = await asBob.query(api.loans.listMyRequests, {});
    expect(mine.status).toBe("returned");
  });

  it("rejects a non-Lender marking the Loan returned", async () => {
    const { asAlice, asBob } = await seededTest();
    const drill = await createTool(asAlice);
    const loanId = await requestLoan(
      asBob,
      drill,
      isoDateWithOffset(2),
      isoDateWithOffset(4),
    );
    await asAlice.mutation(api.loans.approve, { loanId });

    await expect(
      asBob.mutation(api.loans.markReturned, { loanId }),
    ).rejects.toThrow("Only the Lender can mark this Loan returned");
  });

  it("rejects marking a pending Loan returned", async () => {
    const { asAlice, asBob } = await seededTest();
    const drill = await createTool(asAlice);
    const loanId = await requestLoan(
      asBob,
      drill,
      isoDateWithOffset(2),
      isoDateWithOffset(4),
    );

    await expect(
      asAlice.mutation(api.loans.markReturned, { loanId }),
    ).rejects.toThrow("Cannot mark returned a Loan with status 'pending'");
  });
});

describe("convex/loans cancel", () => {
  it("lets the Borrower cancel a pending Loan with an optional cancelReason", async () => {
    const { asBob, asAlice } = await seededTest();
    const drill = await createTool(asAlice);
    const loanId = await requestLoan(
      asBob,
      drill,
      isoDateWithOffset(2),
      isoDateWithOffset(4),
    );

    await asBob.mutation(api.loans.cancel, {
      loanId,
      cancelReason: "Plans changed",
    });

    const [mine] = await asBob.query(api.loans.listMyRequests, {});
    expect(mine).toMatchObject({ status: "cancelled", cancelReason: "Plans changed" });
  });

  it("lets the Lender cancel an approved Loan", async () => {
    const { asAlice, asBob } = await seededTest();
    const drill = await createTool(asAlice);
    const loanId = await requestLoan(
      asBob,
      drill,
      isoDateWithOffset(2),
      isoDateWithOffset(4),
    );
    await asAlice.mutation(api.loans.approve, { loanId });

    await asAlice.mutation(api.loans.cancel, { loanId });

    const [incoming] = await asAlice.query(api.loans.listIncoming, {});
    expect(incoming).toMatchObject({ status: "cancelled" });
    expect(incoming.cancelReason).toBeUndefined();
  });

  it("lets an Admin cancel another Member's Loan", async () => {
    const { t, asAlice, asBob, asCarol, carol } = await seededTest();
    const drill = await createTool(asAlice);
    const loanId = await requestLoan(
      asBob,
      drill,
      isoDateWithOffset(2),
      isoDateWithOffset(4),
    );
    await t.mutation(internal.users.setRole, {
      userId: carol._id,
      role: "admin",
    });

    await asCarol.mutation(api.loans.cancel, {
      loanId,
      cancelReason: "Tool Listing withdrawn",
    });

    const [mine] = await asBob.query(api.loans.listMyRequests, {});
    expect(mine).toMatchObject({
      status: "cancelled",
      cancelReason: "Tool Listing withdrawn",
    });
  });

  it("rejects a third-party Member cancelling the Loan", async () => {
    const { asCarol, asBob, asAlice } = await seededTest();
    const drill = await createTool(asAlice);
    const loanId = await requestLoan(
      asBob,
      drill,
      isoDateWithOffset(2),
      isoDateWithOffset(4),
    );

    await expect(
      asCarol.mutation(api.loans.cancel, { loanId }),
    ).rejects.toThrow("Only the Borrower, Lender, or Admin can cancel this Loan");
  });

  it("rejects cancelling a returned Loan", async () => {
    const { asAlice, asBob } = await seededTest();
    const drill = await createTool(asAlice);
    const loanId = await requestLoan(
      asBob,
      drill,
      isoDateWithOffset(2),
      isoDateWithOffset(4),
    );
    await asAlice.mutation(api.loans.approve, { loanId });
    await asAlice.mutation(api.loans.markReturned, { loanId });

    await expect(
      asBob.mutation(api.loans.cancel, { loanId }),
    ).rejects.toThrow("Cannot cancel a Loan with status 'returned'");
  });
});

describe("convex/loans listMyRequests and listIncoming", () => {
  it("rejects unauthenticated callers", async () => {
    const { t } = await seededTest();
    await expect(t.query(api.loans.listMyRequests, {})).rejects.toThrow(
      "Authentication required",
    );
    await expect(t.query(api.loans.listIncoming, {})).rejects.toThrow(
      "Authentication required",
    );
  });

  it("restricts visibility to the Borrower and the Lender", async () => {
    const { asAlice, asBob, asCarol } = await seededTest();
    const drill = await createTool(asAlice);
    const loanId = await requestLoan(
      asBob,
      drill,
      isoDateWithOffset(2),
      isoDateWithOffset(4),
    );

    expect(
      (await asBob.query(api.loans.listMyRequests, {})).map(
        (loan: { _id: string }) => loan._id,
      ),
    ).toEqual([loanId]);
    expect(
      (await asAlice.query(api.loans.listIncoming, {})).map(
        (loan: { _id: string }) => loan._id,
      ),
    ).toEqual([loanId]);

    expect(await asCarol.query(api.loans.listMyRequests, {})).toEqual([]);
    expect(await asCarol.query(api.loans.listIncoming, {})).toEqual([]);
    expect(await asAlice.query(api.loans.listMyRequests, {})).toEqual([]);
    expect(await asBob.query(api.loans.listIncoming, {})).toEqual([]);
  });
});
