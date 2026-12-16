"use client";

import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import {
  LOAN_STATUS_BADGE_CLASSES,
  LOAN_STATUS_LABELS,
  type LoanStatus,
} from "../lib/labels";

interface LoanView {
  _id: Id<"loans">;
  toolId: Id<"tools">;
  borrowerId: string;
  lenderId: string;
  startDate: string;
  endDate: string;
  status: LoanStatus;
  cancelReason?: string;
}

export interface LatestAutomationEvent {
  loanId: string;
  eventType: "request_notification" | "overdue_reminder" | "workflow_error" | string;
  status: "pending" | "sent" | "failed" | string;
  createdAt: number;
  reminderDate?: string;
  errorMessage?: string;
}

function formatReminderDaysAgo(reminderDate: string | undefined, createdAt: number): string {
  const todayUtc = new Date().toISOString().slice(0, 10);
  const eventDate = reminderDate ?? new Date(createdAt).toISOString().slice(0, 10);
  const todayMs = Date.parse(`${todayUtc}T00:00:00Z`);
  const eventMs = Date.parse(`${eventDate}T00:00:00Z`);
  const diffDays = Math.max(0, Math.round((todayMs - eventMs) / 86_400_000));
  if (diffDays === 0) return "Reminder sent today";
  if (diffDays === 1) return "Reminder sent 1 day ago";
  return `Reminder sent ${diffDays} days ago`;
}

function getAutomationBadgeLabel(event: LatestAutomationEvent): string | null {
  if (event.status === "failed" || event.eventType === "workflow_error") {
    return "Automation failed";
  }
  if (event.eventType === "overdue_reminder") {
    return formatReminderDaysAgo(event.reminderDate, event.createdAt);
  }
  if (event.eventType === "request_notification" && event.status === "sent") {
    return "Notification sent";
  }
  return null;
}

export function useLatestAutomationByLoan(): Map<string, LatestAutomationEvent> {
  const events = useQuery(api.automation.listLatestByLoan) as
    | LatestAutomationEvent[]
    | undefined;
  const map = new Map<string, LatestAutomationEvent>();
  if (events) {
    for (const event of events) {
      map.set(event.loanId, event);
    }
  }
  return map;
}

export function AutomationActivityBadge({
  event,
}: {
  event: LatestAutomationEvent | undefined;
}) {
  if (!event) return null;
  const label = getAutomationBadgeLabel(event);
  if (!label) return null;
  const isFailure = event.status === "failed" || event.eventType === "workflow_error";
  const badgeClasses = isFailure
    ? "border-rose-200 bg-rose-50 text-rose-800"
    : "border-sky-200 bg-sky-50 text-sky-800";
  return (
    <span
      data-testid="automation-activity-badge"
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${badgeClasses}`}
    >
      {label}
    </span>
  );
}

function extractErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

function LoanStatusBadge({ status }: { status: LoanStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${LOAN_STATUS_BADGE_CLASSES[status]}`}
    >
      {LOAN_STATUS_LABELS[status]}
    </span>
  );
}

function isActionableStatus(status: LoanStatus): boolean {
  return status === "pending" || status === "approved";
}

export function MyRequestsTab() {
  const loans = useQuery(api.loans.listMyRequests) as LoanView[] | undefined;
  const latestByLoan = useLatestAutomationByLoan();
  const cancelLoan = useMutation(api.loans.cancel);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleCancel(loanId: Id<"loans">) {
    setError(null);
    setBusyId(loanId);
    try {
      await cancelLoan({ loanId });
    } catch (err) {
      setError(extractErrorMessage(err, "Could not cancel Loan."));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section aria-label="My Requests" className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            My Requests
          </h2>
          <p className="text-sm text-slate-600">
            Track your outgoing Loan requests and cancel if plans change.
          </p>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </div>
      )}

      {loans === undefined ? (
        <div className="rounded-xl border border-stone-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading your Loan requests...
        </div>
      ) : loans.length === 0 ? (
        <div className="rounded-xl border border-stone-200 bg-white p-8 text-center">
          <p className="text-sm text-slate-600">
            No outgoing Loan requests yet.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {loans.map((loan) => (
            <li
              key={loan._id}
              className="flex flex-col gap-3 rounded-xl border border-stone-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-sm font-medium tabular-nums text-slate-900">
                    {loan.startDate} - {loan.endDate}
                  </span>
                  <LoanStatusBadge status={loan.status} />
                  <AutomationActivityBadge event={latestByLoan.get(loan._id)} />
                </div>
                {loan.cancelReason && (
                  <p className="text-xs text-slate-600">
                    Reason: {loan.cancelReason}
                  </p>
                )}
              </div>

              {isActionableStatus(loan.status) && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busyId === loan._id}
                    onClick={() => handleCancel(loan._id)}
                    className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-stone-50 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function IncomingRequestsTab() {
  const loans = useQuery(api.loans.listIncoming) as LoanView[] | undefined;
  const latestByLoan = useLatestAutomationByLoan();
  const approveLoan = useMutation(api.loans.approve);
  const declineLoan = useMutation(api.loans.decline);
  const markReturnedLoan = useMutation(api.loans.markReturned);
  const cancelLoan = useMutation(api.loans.cancel);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cancelReasons, setCancelReasons] = useState<Record<string, string>>(
    {},
  );

  async function runAction(
    loanId: Id<"loans">,
    action: () => Promise<unknown>,
    fallbackMessage: string,
  ) {
    setError(null);
    setBusyId(loanId);
    try {
      await action();
    } catch (err) {
      setError(extractErrorMessage(err, fallbackMessage));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section aria-label="Incoming Requests" className="space-y-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900">
          Incoming Requests
        </h2>
        <p className="text-sm text-slate-600">
          Review Loan requests for your Tool Listings.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </div>
      )}

      {loans === undefined ? (
        <div className="rounded-xl border border-stone-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading incoming Loan requests...
        </div>
      ) : loans.length === 0 ? (
        <div className="rounded-xl border border-stone-200 bg-white p-8 text-center">
          <p className="text-sm text-slate-600">
            No incoming Loan requests yet.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {loans.map((loan) => {
            const isBusy = busyId === loan._id;
            const reasonValue = cancelReasons[loan._id] ?? "";
            return (
              <li
                key={loan._id}
                className="flex flex-col gap-3 rounded-xl border border-stone-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-sm font-medium tabular-nums text-slate-900">
                      {loan.startDate} - {loan.endDate}
                    </span>
                    <LoanStatusBadge status={loan.status} />
                    <AutomationActivityBadge event={latestByLoan.get(loan._id)} />
                  </div>
                  {loan.cancelReason && (
                    <p className="text-xs text-slate-600">
                      Reason: {loan.cancelReason}
                    </p>
                  )}
                </div>

                {isActionableStatus(loan.status) && (
                  <div className="flex flex-wrap items-center gap-2">
                    {loan.status === "pending" && (
                      <>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            runAction(
                              loan._id,
                              () => approveLoan({ loanId: loan._id }),
                              "Could not approve Loan.",
                            )
                          }
                          className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-800 disabled:opacity-50"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            runAction(
                              loan._id,
                              () => declineLoan({ loanId: loan._id }),
                              "Could not decline Loan.",
                            )
                          }
                          className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-stone-50 disabled:opacity-50"
                        >
                          Decline
                        </button>
                      </>
                    )}

                    {loan.status === "approved" && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          runAction(
                            loan._id,
                            () => markReturnedLoan({ loanId: loan._id }),
                            "Could not mark Loan as returned.",
                          )
                        }
                        className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-800 disabled:opacity-50"
                      >
                        Mark Returned
                      </button>
                    )}

                    <input
                      type="text"
                      value={reasonValue}
                      onChange={(e) =>
                        setCancelReasons((prev) => ({
                          ...prev,
                          [loan._id]: e.target.value,
                        }))
                      }
                      placeholder="Emergency cancel reason (optional)"
                      aria-label="Emergency cancel reason"
                      className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        runAction(
                          loan._id,
                          () =>
                            cancelLoan({
                              loanId: loan._id,
                              cancelReason: reasonValue.trim() || undefined,
                            }),
                          "Could not cancel Loan.",
                        )
                      }
                      className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-800 transition-colors hover:bg-rose-100 disabled:opacity-50"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
