"use client";

import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import {
  CATEGORY_LABELS,
  CONDITION_LABELS,
  LOAN_STATUS_BADGE_CLASSES,
  LOAN_STATUS_LABELS,
  type Category,
  type Condition,
  type LoanStatus,
} from "../lib/labels";
import { AutomationActivityBadge, useLatestAutomationByLoan } from "./LoansTabs";

interface AdminLoan {
  _id: string;
  toolId: string;
  toolName: string | null;
  lenderId: string;
  lenderDisplayName: string | null;
  borrowerId: string;
  borrowerDisplayName: string | null;
  startDate: string;
  endDate: string;
  status: LoanStatus | string;
  cancelReason?: string;
}

interface AdminMember {
  _id: Id<"users">;
  displayName: string;
  role: "admin" | "user" | string;
  isTrustedLender?: boolean;
}

interface AdminTool {
  _id: Id<"tools">;
  name: string;
  category: Category | string;
  condition: Condition | string;
  lenderDisplayName?: string;
}

interface FailedAutomationEvent {
  _id: string;
  loanId: string;
  eventType: string;
  direction: string;
  status: string;
  workflowName?: string;
  errorMessage?: string;
  createdAt: number;
}

export function AdminTab() {
  const loans = useQuery(api.admin.listAllLoans) as AdminLoan[] | undefined;
  const members = useQuery(api.users.listMembers) as AdminMember[] | undefined;
  const tools = useQuery(api.tools.listBrowse, {}) as AdminTool[] | undefined;
  const latestByLoan = useLatestAutomationByLoan();
  const failedEvents = useQuery(api.automation.listFailedEvents) as
    | FailedAutomationEvent[]
    | undefined;

  const toggleTrustedLender = useMutation(api.admin.toggleTrustedLender);
  const removeTool = useMutation(api.admin.removeTool);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleToggleTrusted(userId: Id<"users">, currentValue: boolean) {
    setError(null);
    setBusyId(userId);
    try {
      await toggleTrustedLender({ userId, isTrustedLender: !currentValue });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update Trusted Lender status.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemoveTool(toolId: Id<"tools">) {
    setError(null);
    setBusyId(toolId);
    try {
      await removeTool({ toolId });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove Tool Listing.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-8">
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </div>
      )}

      <section className="rounded-xl border border-stone-200 bg-white">
        <div className="border-b border-stone-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">All Loans</h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Overview of every Loan across the community.
          </p>
        </div>

        {loans === undefined ? (
          <div className="px-6 py-8 text-sm text-slate-500">Loading Loans...</div>
        ) : loans.length === 0 ? (
          <div className="px-6 py-8 text-sm text-slate-500">No Loans recorded yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 bg-stone-50 text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-6 py-3">Tool Listing</th>
                  <th className="px-6 py-3">Lender</th>
                  <th className="px-6 py-3">Borrower</th>
                  <th className="px-6 py-3">Dates</th>
                  <th className="px-6 py-3">Loan Status</th>
                  <th className="px-6 py-3">Cancel Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {loans.map((loan) => {
                  const badgeStyle =
                    LOAN_STATUS_BADGE_CLASSES[loan.status as LoanStatus] ??
                    "border-stone-200 bg-stone-50 text-slate-700";
                  return (
                    <tr key={loan._id} className="hover:bg-stone-50/60">
                      <td className="px-6 py-3 font-medium text-slate-900">
                        {loan.toolName ?? (
                          <span className="italic text-slate-500">Removed tool</span>
                        )}
                      </td>
                      <td className="px-6 py-3 text-slate-700">
                        {loan.lenderDisplayName ?? "Unknown"}
                      </td>
                      <td className="px-6 py-3 text-slate-700">
                        {loan.borrowerDisplayName ?? "Unknown"}
                      </td>
                      <td className="px-6 py-3 font-mono tabular-nums text-slate-600">
                        {loan.startDate} to {loan.endDate}
                      </td>
                      <td className="px-6 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${badgeStyle}`}
                          >
                            {LOAN_STATUS_LABELS[loan.status as LoanStatus] ?? loan.status}
                          </span>
                          <AutomationActivityBadge event={latestByLoan.get(loan._id)} />
                        </div>
                      </td>
                      <td className="px-6 py-3 text-slate-600">
                        {loan.cancelReason ?? "-"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-stone-200 bg-white">
        <div className="border-b border-stone-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Failed Workflow Runs
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Recent n8n automation errors and failed outbound notifications.
          </p>
        </div>

        {failedEvents === undefined ? (
          <div className="px-6 py-8 text-sm text-slate-500">
            Loading failed workflow runs...
          </div>
        ) : failedEvents.length === 0 ? (
          <div className="px-6 py-8 text-sm text-slate-500">
            No failed workflow runs.
          </div>
        ) : (
          <ul className="divide-y divide-stone-200">
            {failedEvents.map((event) => (
              <li
                key={event._id}
                className="flex flex-col gap-1 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-slate-900">
                      {event.workflowName ?? event.eventType}
                    </span>
                    <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-800">
                      Failed
                    </span>
                  </div>
                  <p className="text-xs text-rose-700">
                    {event.errorMessage ?? "Unknown error"}
                  </p>
                </div>
                <span className="text-xs tabular-nums text-slate-500">
                  {new Date(event.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-stone-200 bg-white">
        <div className="border-b border-stone-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">Members</h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Manage Trusted Lender recognition for community Members. Trusted Lender status
            recognizes a Member for reliable lending history.
          </p>
        </div>

        {members === undefined ? (
          <div className="px-6 py-8 text-sm text-slate-500">Loading Members...</div>
        ) : members.length === 0 ? (
          <div className="px-6 py-8 text-sm text-slate-500">No Members found.</div>
        ) : (
          <ul className="divide-y divide-stone-200">
            {members.map((member) => {
              const isBusy = busyId === member._id;
              return (
                <li
                  key={member._id}
                  className="flex items-center justify-between gap-4 px-6 py-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-slate-900">
                        {member.displayName}
                      </span>
                      {member.role === "admin" && (
                        <span className="rounded-md border border-stone-200 bg-stone-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                          Admin
                        </span>
                      )}
                      {member.isTrustedLender && (
                        <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">
                          Trusted Lender
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      handleToggleTrusted(member._id, Boolean(member.isTrustedLender))
                    }
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-50 ${
                      member.isTrustedLender
                        ? "border-stone-300 bg-white text-slate-700 hover:bg-stone-50"
                        : "border-emerald-700 bg-emerald-700 text-white hover:bg-emerald-800"
                    }`}
                  >
                    {member.isTrustedLender
                      ? "Revoke Trusted Lender"
                      : "Grant Trusted Lender"}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-stone-200 bg-white">
        <div className="border-b border-stone-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">Tool Listings</h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Remove any Tool Listing if needed; active Loans are cancelled automatically.
          </p>
        </div>

        {tools === undefined ? (
          <div className="px-6 py-8 text-sm text-slate-500">Loading Tool Listings...</div>
        ) : tools.length === 0 ? (
          <div className="px-6 py-8 text-sm text-slate-500">
            No Tool Listings available.
          </div>
        ) : (
          <ul className="divide-y divide-stone-200">
            {tools.map((tool) => {
              const isBusy = busyId === tool._id;
              return (
                <li
                  key={tool._id}
                  className="flex items-center justify-between gap-4 px-6 py-4"
                >
                  <div>
                    <div className="text-sm font-medium text-slate-900">{tool.name}</div>
                    <div className="mt-0.5 text-xs text-slate-600">
                      {CATEGORY_LABELS[tool.category as Category] ?? tool.category} ·{" "}
                      {CONDITION_LABELS[tool.condition as Condition] ?? tool.condition}
                      {tool.lenderDisplayName ? ` · Lender: ${tool.lenderDisplayName}` : ""}
                    </div>
                  </div>

                  {confirmRemoveId === tool._id ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setConfirmRemoveId(null);
                          void handleRemoveTool(tool._id);
                        }}
                        className="rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-rose-800 disabled:opacity-50"
                      >
                        Confirm remove
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmRemoveId(null)}
                        className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-stone-50 disabled:opacity-50"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setConfirmRemoveId(tool._id)}
                      className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 transition-colors hover:bg-rose-50 disabled:opacity-50"
                    >
                      Remove listing
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
