import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import {
  internalAction,
  internalMutation,
  internalQuery,
  query,
  type ActionCtx,
  type QueryCtx,
} from "./_generated/server";
import { signRequest } from "./hmac";
import { requireAdmin, requireUser } from "./users";

const automationEventType = v.union(
  v.literal("request_notification"),
  v.literal("overdue_reminder"),
  v.literal("workflow_error"),
);

const recipientRole = v.union(v.literal("borrower"), v.literal("lender"));

const finalEventStatus = v.union(
  v.literal("sent"),
  v.literal("failed"),
  v.literal("skipped_unconfigured"),
);

type EventType = "request_notification" | "overdue_reminder" | "workflow_error";
type RecipientRole = "borrower" | "lender";
type EventStatus = "pending" | "sent" | "failed" | "skipped_unconfigured";
type Member = Doc<"users">;
type AutomationEvent = Doc<"automationEvents">;

const OVERDUE_REMINDER: EventType = "overdue_reminder";
const WORKFLOW_ERROR: EventType = "workflow_error";
const DAY_MS = 86_400_000;
const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/;

// Backoff between outbound attempts. The next attempt is scheduled on the
// Convex scheduler, so a failing webhook never blocks a Loan mutation.
const RETRY_DELAY_MS = [500, 2000];
const MAX_ATTEMPTS = RETRY_DELAY_MS.length + 1;

type OutboundPayload = {
  eventId: Id<"automationEvents">;
  eventType: string;
  loanId: Id<"loans">;
  toolName: string;
  startDate: string;
  endDate: string;
  status: string;
  recipientRole: RecipientRole;
  recipientDisplayName: string;
  recipientEmail: string;
};

type DispatchResult = {
  eventId: Id<"automationEvents">;
  status: EventStatus;
};

type WebhookOutcome = { ok: true } | { ok: false; error: string };

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function daysBetween(fromIsoDate: string, toIsoDate: string): number {
  const from = Date.parse(`${fromIsoDate}T00:00:00Z`);
  const to = Date.parse(`${toIsoDate}T00:00:00Z`);
  return Math.round((to - from) / DAY_MS);
}

function requireIsoDate(value: string, field: string): string {
  if (!isoDatePattern.test(value)) {
    throw new Error(`${field} must be YYYY-MM-DD`);
  }
  return value;
}

function toEventSummary(event: AutomationEvent) {
  return {
    loanId: event.loanId,
    eventType: event.eventType,
    status: event.status,
    createdAt: event.createdAt,
    reminderDate: event.reminderDate,
    errorMessage: event.errorMessage,
  };
}

async function requireLoan(
  ctx: QueryCtx,
  loanId: Id<"loans">,
): Promise<Doc<"loans">> {
  const loan = await ctx.db.get(loanId);
  if (!loan) {
    throw new Error("Loan not found");
  }
  return loan;
}

async function findReminder(
  ctx: QueryCtx,
  loanId: Id<"loans">,
  reminderDate: string,
): Promise<AutomationEvent | undefined> {
  const events = await ctx.db
    .query("automationEvents")
    .withIndex("by_loan", (q) => q.eq("loanId", loanId))
    .collect();
  return events.find(
    (event) =>
      event.eventType === OVERDUE_REMINDER &&
      event.reminderDate === reminderDate,
  );
}

async function visibleLoanIds(
  ctx: QueryCtx,
  member: Member,
): Promise<Id<"loans">[]> {
  if (member.role === "admin") {
    const loans = await ctx.db.query("loans").collect();
    return loans.map((loan) => loan._id);
  }
  const [borrowed, lent] = await Promise.all([
    ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", member._id))
      .collect(),
    ctx.db
      .query("loans")
      .withIndex("by_lender", (q) => q.eq("lenderId", member._id))
      .collect(),
  ]);
  return [...borrowed, ...lent].map((loan) => loan._id);
}

/**
 * The overdue work queue for the daily n8n workflow: approved Loans past their
 * endDate that have not been reminded today. Only the allowlisted fields are
 * returned, so the signed endpoint cannot leak Member or Tool Listing data.
 */
export const getOverdueLoans = internalQuery({
  args: {},
  handler: async (ctx) => {
    const today = todayIsoDate();
    const loans = await ctx.db.query("loans").collect();
    const overdue = [];

    for (const loan of loans) {
      if (loan.status !== "approved" || loan.endDate >= today) {
        continue;
      }

      const [tool, borrower] = await Promise.all([
        ctx.db.get(loan.toolId),
        ctx.db.get(loan.borrowerId),
      ]);
      if (!tool || !borrower) {
        continue;
      }
      if (await findReminder(ctx, loan._id, today)) {
        continue;
      }

      overdue.push({
        loanId: loan._id,
        toolName: tool.name,
        endDate: loan.endDate,
        daysOverdue: daysBetween(loan.endDate, today),
        borrowerDisplayName: borrower.displayName,
        borrowerEmail: borrower.email,
      });
    }

    return overdue;
  },
});

/**
 * Idempotent write-back for the daily reminder workflow: at most one
 * overdue_reminder event can exist per Loan per calendar day. Convex mutations
 * are serializable, so the read-and-insert below cannot race itself.
 */
export const recordReminderSent = internalMutation({
  args: {
    loanId: v.id("loans"),
    reminderDate: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const loan = await requireLoan(ctx, args.loanId);
    if (loan.status !== "approved") {
      throw new Error(`Cannot remind a Loan with status '${loan.status}'`);
    }

    const reminderDate = requireIsoDate(
      args.reminderDate ?? todayIsoDate(),
      "reminderDate",
    );
    if (loan.endDate >= reminderDate) {
      throw new Error("Loan is not overdue");
    }

    const existing = await findReminder(ctx, args.loanId, reminderDate);
    if (existing) {
      return { eventId: existing._id, recorded: false };
    }

    const eventId = await ctx.db.insert("automationEvents", {
      loanId: args.loanId,
      eventType: OVERDUE_REMINDER,
      direction: "inbound",
      status: "sent",
      reminderDate,
      createdAt: Date.now(),
    });
    return { eventId, recorded: true };
  },
});

/**
 * Write-back for the n8n error handler: stores the failure so an Admin can see
 * which workflow broke and why.
 */
export const recordWorkflowError = internalMutation({
  args: {
    loanId: v.id("loans"),
    errorMessage: v.string(),
    workflowName: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const loan = await requireLoan(ctx, args.loanId);
    const errorMessage = args.errorMessage.trim();
    if (!errorMessage) {
      throw new Error("errorMessage is required");
    }
    const workflowName = args.workflowName?.trim() || undefined;

    return await ctx.db.insert("automationEvents", {
      loanId: loan._id,
      eventType: WORKFLOW_ERROR,
      direction: "inbound",
      status: "failed",
      workflowName,
      errorMessage,
      createdAt: Date.now(),
    });
  },
});

/**
 * Latest automation event per visible Loan, for the activity badge on Loan
 * cards. A Member only sees events for Loans they borrow or lend; an Admin
 * sees every Loan.
 */
export const listLatestByLoan = query({
  args: {},
  handler: async (ctx) => {
    const member = await requireUser(ctx);
    const loanIds = await visibleLoanIds(ctx, member);
    const latest = [];

    for (const loanId of loanIds) {
      const event = await ctx.db
        .query("automationEvents")
        .withIndex("by_loan", (q) => q.eq("loanId", loanId))
        .order("desc")
        .first();
      if (event) {
        latest.push(toEventSummary(event));
      }
    }

    return latest;
  },
});

/**
 * Admin failure visibility: every automation event that ended in failure,
 * newest first.
 */
export const listFailedEvents = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const events = await ctx.db.query("automationEvents").collect();
    return events
      .filter((event) => event.status === "failed")
      .sort((left, right) => right.createdAt - left.createdAt)
      .map((event) => ({
        _id: event._id,
        loanId: event.loanId,
        eventType: event.eventType,
        direction: event.direction,
        status: event.status,
        workflowName: event.workflowName,
        errorMessage: event.errorMessage,
        createdAt: event.createdAt,
      }));
  },
});

/** Inserts an outbound event in `pending` so the payload can reference it. */
export const queueOutboundEvent = internalMutation({
  args: {
    loanId: v.id("loans"),
    eventType: automationEventType,
  },
  handler: async (ctx, args): Promise<Id<"automationEvents">> => {
    await requireLoan(ctx, args.loanId);
    return await ctx.db.insert("automationEvents", {
      loanId: args.loanId,
      eventType: args.eventType,
      direction: "outbound",
      status: "pending",
      createdAt: Date.now(),
    });
  },
});

/**
 * Builds the one outbound shape Convex is allowed to send. Kept in a single
 * place so the allowlist cannot drift from the payload that is posted.
 */
export const loadOutboundPayload = internalQuery({
  args: {
    eventId: v.id("automationEvents"),
    recipientRole,
  },
  handler: async (ctx, args): Promise<OutboundPayload | null> => {
    const event = await ctx.db.get(args.eventId);
    if (!event) {
      return null;
    }
    const loan = await ctx.db.get(event.loanId);
    if (!loan) {
      return null;
    }

    const recipientId =
      args.recipientRole === "borrower" ? loan.borrowerId : loan.lenderId;
    const [tool, recipient] = await Promise.all([
      ctx.db.get(loan.toolId),
      ctx.db.get(recipientId),
    ]);
    if (!tool || !recipient) {
      return null;
    }

    return {
      eventId: event._id,
      eventType: event.eventType,
      loanId: loan._id,
      toolName: tool.name,
      startDate: loan.startDate,
      endDate: loan.endDate,
      status: loan.status,
      recipientRole: args.recipientRole,
      recipientDisplayName: recipient.displayName,
      recipientEmail: recipient.email,
    };
  },
});

/** Stores the terminal status of an outbound event. */
export const finalizeEvent = internalMutation({
  args: {
    eventId: v.id("automationEvents"),
    status: finalEventStatus,
    errorMessage: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const patch =
      args.errorMessage === undefined
        ? { status: args.status }
        : { status: args.status, errorMessage: args.errorMessage };
    await ctx.db.patch(args.eventId, patch);
    return args.eventId;
  },
});

async function postSignedWebhook(
  url: string,
  secret: string,
  payload: OutboundPayload,
): Promise<WebhookOutcome> {
  try {
    const rawBody = JSON.stringify(payload);
    const signature = await signRequest({
      method: "POST",
      path: new URL(url).pathname,
      rawBody,
      secret,
    });
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...signature },
      body: rawBody,
    });
    if (!response.ok) {
      return { ok: false, error: `Webhook responded with ${response.status}` };
    }
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Webhook request failed",
    };
  }
}

async function finalize(
  ctx: ActionCtx,
  eventId: Id<"automationEvents">,
  status: Exclude<EventStatus, "pending">,
  errorMessage?: string,
): Promise<DispatchResult> {
  await ctx.runMutation(internal.automation.finalizeEvent, {
    eventId,
    status,
    errorMessage,
  });
  return { eventId, status };
}

/**
 * Sends one signed notification for a Loan. Never throws on a missing or
 * broken webhook: the outcome is recorded on the event instead, so a Loan
 * mutation that scheduled it is never blocked. Failed attempts are retried
 * with backoff on the scheduler; `eventId` and `attempt` are only set when a
 * retry resumes an event that was already queued.
 */
export const dispatchLoanEvent = internalAction({
  args: {
    loanId: v.id("loans"),
    eventType: automationEventType,
    recipientRole,
    eventId: v.optional(v.id("automationEvents")),
    attempt: v.optional(v.number()),
  },
  handler: async (ctx, args): Promise<DispatchResult> => {
    const attempt = args.attempt ?? 0;
    const eventId =
      args.eventId ??
      (await ctx.runMutation(internal.automation.queueOutboundEvent, {
        loanId: args.loanId,
        eventType: args.eventType,
      }));

    const url = process.env.N8N_WEBHOOK_URL;
    if (!url) {
      return await finalize(ctx, eventId, "skipped_unconfigured");
    }

    const payload = await ctx.runQuery(internal.automation.loadOutboundPayload, {
      eventId,
      recipientRole: args.recipientRole,
    });
    if (!payload) {
      return await finalize(
        ctx,
        eventId,
        "failed",
        "Loan or recipient no longer exists",
      );
    }

    const secret = process.env.N8N_SHARED_SECRET;
    if (!secret) {
      return await finalize(
        ctx,
        eventId,
        "failed",
        "N8N_SHARED_SECRET is not configured",
      );
    }

    const outcome = await postSignedWebhook(url, secret, payload);
    if (outcome.ok) {
      return await finalize(ctx, eventId, "sent");
    }

    if (attempt + 1 < MAX_ATTEMPTS) {
      await ctx.scheduler.runAfter(
        RETRY_DELAY_MS[attempt],
        internal.automation.dispatchLoanEvent,
        {
          loanId: args.loanId,
          eventType: args.eventType,
          recipientRole: args.recipientRole,
          eventId,
          attempt: attempt + 1,
        },
      );
      return { eventId, status: "pending" };
    }

    return await finalize(ctx, eventId, "failed", outcome.error);
  },
});
