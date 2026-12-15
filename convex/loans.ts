import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx } from "./_generated/server";
import { requireUser } from "./users";

type LoanStatus = "pending" | "approved" | "declined" | "returned" | "cancelled";

type LoanAction = "approve" | "decline" | "markReturned" | "cancel";

type LoanLifecycleAction = LoanAction | "request";

type NotificationTarget = {
  recipientRole: "borrower" | "lender";
};

type LoanDoc = {
  _id: string;
  _creationTime: number;
  toolId: string;
  lenderId: string;
  borrowerId: string;
  startDate: string;
  endDate: string;
  status: LoanStatus;
  cancelReason?: string;
};

type ToolDoc = {
  _id: string;
  ownerId: string;
};

type LoanPatch = {
  status: LoanStatus;
  cancelReason?: string;
};

type LoanRangeBuilder = {
  eq: (
    field: "toolId" | "status" | "borrowerId" | "lenderId",
    value: string,
  ) => LoanRangeBuilder;
};

type LoansDb = {
  get: (id: string) => Promise<unknown>;
  insert: (
    table: "loans",
    value: Omit<LoanDoc, "_id" | "_creationTime">,
  ) => Promise<Id<"loans">>;
  patch: (id: Id<"loans">, value: LoanPatch) => Promise<void>;
  query: (table: "loans") => {
    withIndex: (
      index: "by_tool_status" | "by_borrower" | "by_lender",
      range: (q: LoanRangeBuilder) => LoanRangeBuilder,
    ) => {
      collect: () => Promise<LoanDoc[]>;
    };
  };
};

type RequireUserContext = Parameters<typeof requireUser>[0];
type Member = Awaited<ReturnType<typeof requireUser>>;

type Transition = {
  from: readonly LoanStatus[];
  to: LoanStatus;
  canAct: (loan: LoanDoc, member: Member) => boolean;
  denied: string;
  label: string;
};

const loanTransitions: Record<LoanAction, Transition> = {
  approve: {
    from: ["pending"],
    to: "approved",
    canAct: (loan, member) => member._id === loan.lenderId,
    denied: "Only the Lender can approve this Loan",
    label: "approve",
  },
  decline: {
    from: ["pending"],
    to: "declined",
    canAct: (loan, member) => member._id === loan.lenderId,
    denied: "Only the Lender can decline this Loan",
    label: "decline",
  },
  markReturned: {
    from: ["approved"],
    to: "returned",
    canAct: (loan, member) => member._id === loan.lenderId,
    denied: "Only the Lender can mark this Loan returned",
    label: "mark returned",
  },
  cancel: {
    from: ["pending", "approved"],
    to: "cancelled",
    canAct: (loan, member) =>
      member.role === "admin" ||
      member._id === loan.borrowerId ||
      member._id === loan.lenderId,
    denied: "Only the Borrower, Lender, or Admin can cancel this Loan",
    label: "cancel",
  },
};

const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Who hears about each Loan lifecycle change. A request notifies the Lender
 * that there is something to review; every decision or status change after
 * that notifies the Borrower.
 */
const notificationTargets: Record<LoanLifecycleAction, NotificationTarget> = {
  request: { recipientRole: "lender" },
  approve: { recipientRole: "borrower" },
  decline: { recipientRole: "borrower" },
  markReturned: { recipientRole: "borrower" },
  cancel: { recipientRole: "borrower" },
};

function loansDb(ctx: unknown): LoansDb {
  return (ctx as { db: LoansDb }).db;
}

async function requireMember(ctx: unknown): Promise<Member> {
  return await requireUser(ctx as RequireUserContext);
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function requireIsoDate(
  value: string,
  field: "startDate" | "endDate",
): string {
  if (!isoDatePattern.test(value)) {
    throw new Error(`${field} must be YYYY-MM-DD`);
  }
  return value;
}

function toLoanView(loan: LoanDoc) {
  return {
    _id: loan._id,
    toolId: loan.toolId,
    lenderId: loan.lenderId,
    borrowerId: loan.borrowerId,
    startDate: loan.startDate,
    endDate: loan.endDate,
    status: loan.status,
    cancelReason: loan.cancelReason,
  };
}

/**
 * Guards a Loan state transition: the caller must be allowed to act on the
 * Loan and the Loan must be in one of the action's source statuses.
 */
async function requireTransition(
  ctx: unknown,
  db: LoansDb,
  loanId: string,
  action: LoanAction,
): Promise<LoanDoc> {
  const member = await requireMember(ctx);
  const loan = (await db.get(loanId)) as LoanDoc | null;
  if (!loan) {
    throw new Error("Loan not found");
  }

  const rule = loanTransitions[action];
  if (!rule.canAct(loan, member)) {
    throw new Error(rule.denied);
  }
  if (!rule.from.includes(loan.status)) {
    throw new Error(`Cannot ${rule.label} a Loan with status '${loan.status}'`);
  }
  return loan;
}

async function applyTransition(
  db: LoansDb,
  loanId: Id<"loans">,
  action: LoanAction,
  cancelReason?: string,
): Promise<Id<"loans">> {
  const patch: LoanPatch = { status: loanTransitions[action].to };
  if (cancelReason !== undefined) {
    patch.cancelReason = cancelReason;
  }
  await db.patch(loanId, patch);
  return loanId;
}

/**
 * Hands the change to the n8n dispatch action on a fresh transaction. The
 * action records a skipped/failed event instead of throwing, so scheduling
 * this never blocks or rolls back the Loan mutation.
 */
async function scheduleLoanEvent(
  ctx: MutationCtx,
  loanId: Id<"loans">,
  action: LoanLifecycleAction,
): Promise<void> {
  await ctx.scheduler.runAfter(0, internal.automation.dispatchLoanEvent, {
    loanId,
    eventType: "request_notification",
    recipientRole: notificationTargets[action].recipientRole,
  });
}

export const request = mutation({
  args: {
    toolId: v.id("tools"),
    startDate: v.string(),
    endDate: v.string(),
  },
  handler: async (ctx, args) => {
    const db = loansDb(ctx);
    const borrower = await requireMember(ctx);

    const tool = (await db.get(args.toolId)) as ToolDoc | null;
    if (!tool) {
      throw new Error("Tool Listing not found");
    }
    if (tool.ownerId === borrower._id) {
      throw new Error("You cannot borrow your own Tool Listing");
    }

    const startDate = requireIsoDate(args.startDate, "startDate");
    const endDate = requireIsoDate(args.endDate, "endDate");
    if (startDate < todayIsoDate()) {
      throw new Error("startDate cannot be in the past");
    }
    if (endDate < startDate) {
      throw new Error("endDate must be on or after startDate");
    }

    const loanId = await db.insert("loans", {
      toolId: args.toolId,
      lenderId: tool.ownerId,
      borrowerId: borrower._id,
      startDate,
      endDate,
      status: "pending",
    });
    await scheduleLoanEvent(ctx, loanId, "request");
    return loanId;
  },
});

export const approve = mutation({
  args: {
    loanId: v.id("loans"),
  },
  handler: async (ctx, args) => {
    const db = loansDb(ctx);
    const loan = await requireTransition(ctx, db, args.loanId, "approve");

    // Mutations run transactionally, so this read and the status write below
    // form a serializable Overlap Check: two approvals cannot both commit.
    const approved = await db
      .query("loans")
      .withIndex("by_tool_status", (q) =>
        q.eq("toolId", loan.toolId).eq("status", "approved"),
      )
      .collect();
    const overlaps = approved.some(
      (existing) =>
        existing.startDate <= loan.endDate &&
        existing.endDate >= loan.startDate,
    );
    if (overlaps) {
      throw new Error("This Tool Listing is already booked for those dates");
    }

    const loanId = await applyTransition(db, args.loanId, "approve");
    await scheduleLoanEvent(ctx, loanId, "approve");
    return loanId;
  },
});

export const decline = mutation({
  args: {
    loanId: v.id("loans"),
  },
  handler: async (ctx, args) => {
    const db = loansDb(ctx);
    await requireTransition(ctx, db, args.loanId, "decline");
    const loanId = await applyTransition(db, args.loanId, "decline");
    await scheduleLoanEvent(ctx, loanId, "decline");
    return loanId;
  },
});

export const markReturned = mutation({
  args: {
    loanId: v.id("loans"),
  },
  handler: async (ctx, args) => {
    const db = loansDb(ctx);
    await requireTransition(ctx, db, args.loanId, "markReturned");
    const loanId = await applyTransition(db, args.loanId, "markReturned");
    await scheduleLoanEvent(ctx, loanId, "markReturned");
    return loanId;
  },
});

export const cancel = mutation({
  args: {
    loanId: v.id("loans"),
    cancelReason: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const db = loansDb(ctx);
    await requireTransition(ctx, db, args.loanId, "cancel");
    const cancelReason = args.cancelReason?.trim() || undefined;
    const loanId = await applyTransition(db, args.loanId, "cancel", cancelReason);
    await scheduleLoanEvent(ctx, loanId, "cancel");
    return loanId;
  },
});

export const listMyRequests = query({
  args: {},
  handler: async (ctx) => {
    const db = loansDb(ctx);
    const borrower = await requireMember(ctx);
    const loans = await db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", borrower._id))
      .collect();
    return loans.map(toLoanView);
  },
});

export const listIncoming = query({
  args: {},
  handler: async (ctx) => {
    const db = loansDb(ctx);
    const lender = await requireMember(ctx);
    const loans = await db
      .query("loans")
      .withIndex("by_lender", (q) => q.eq("lenderId", lender._id))
      .collect();
    return loans.map(toLoanView);
  },
});
