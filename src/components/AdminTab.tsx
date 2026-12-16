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
  _id: Id<"loans">;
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
  email?: string;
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

type AdminSection = "overview" | "users" | "listings" | "loans" | "my_space";

export function AdminTab({
  mySpaceContent,
}: {
  mySpaceContent?: React.ReactNode;
} = {}) {
  const loans = useQuery(api.admin.listAllLoans) as AdminLoan[] | undefined;
  const members = useQuery(api.users.listMembers) as AdminMember[] | undefined;
  const tools = useQuery(api.tools.listBrowse, {}) as AdminTool[] | undefined;
  const latestByLoan = useLatestAutomationByLoan();
  const failedEvents = useQuery(api.automation.listFailedEvents) as
    | { _id: string; workflowName?: string; eventType: string; errorMessage?: string }[]
    | undefined;

  const toggleTrustedLender = useMutation(api.admin.toggleTrustedLender);
  const updateUser = useMutation(api.admin.updateUser);
  const deleteUser = useMutation(api.admin.deleteUser);
  const removeTool = useMutation(api.admin.removeTool);
  const cancelLoan = useMutation(api.admin.cancelLoan);

  const [section, setSection] = useState<AdminSection>("overview");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmRemoveToolId, setConfirmRemoveToolId] = useState<string | null>(null);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);
  const [editingUserId, setEditingUserId] = useState<Id<"users"> | null>(null);
  const [editName, setEditName] = useState("");
  const [editRole, setEditRole] = useState<"admin" | "user">("user");
  const [error, setError] = useState<string | null>(null);

  const activeLoansCount = (loans ?? []).filter((l) => l.status === "approved").length;
  const pendingLoansCount = (loans ?? []).filter((l) => l.status === "pending").length;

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

  async function handleSaveUser(userId: Id<"users">) {
    setError(null);
    setBusyId(userId);
    try {
      await updateUser({ userId, displayName: editName, role: editRole });
      setEditingUserId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update user.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteUser(userId: Id<"users">) {
    setError(null);
    setBusyId(userId);
    try {
      await deleteUser({ userId });
      setConfirmDeleteUserId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete user.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemoveTool(toolId: Id<"tools">) {
    setError(null);
    setBusyId(toolId);
    try {
      await removeTool({ toolId });
      setConfirmRemoveToolId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove Tool Listing.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleCancelLoan(loanId: Id<"loans">) {
    setError(null);
    setBusyId(loanId);
    try {
      await cancelLoan({ loanId });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cancel loan.");
    } finally {
      setBusyId(null);
    }
  }

  const navItems: { id: AdminSection; label: string; icon: React.ReactNode }[] = [
    {
      id: "overview",
      label: "Overview",
      icon: (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      ),
    },
    {
      id: "users",
      label: "Users",
      icon: (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      ),
    },
    {
      id: "listings",
      label: "Listings",
      icon: (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m7.5 4.27 9 5.15" />
          <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
          <path d="m3.3 7 8.7 5 8.7-5" />
          <path d="M12 22V12" />
        </svg>
      ),
    },
    {
      id: "loans",
      label: "Loans",
      icon: (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m17 2 4 4-4 4" />
          <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
          <path d="m7 22-4-4 4-4" />
          <path d="M21 13v1a4 4 0 0 1-4 4H3" />
        </svg>
      ),
    },
    ...(mySpaceContent
      ? [
          {
            id: "my_space" as const,
            label: "My Space",
            icon: (
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                <polyline points="9 22 9 12 15 12 15 22" />
              </svg>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 text-[#0f172a] lg:flex-row">
      {/* Sleek Compact Dark Forest Sidebar */}
      <aside className="flex shrink-0 items-center justify-between gap-2 rounded-2xl bg-[#08241b] px-3.5 py-3 text-white lg:w-52 lg:flex-col lg:items-stretch lg:justify-start lg:py-5">
        <div className="flex items-center gap-2.5 px-2 lg:mb-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#f6f3ec] text-[#08241b]">
            <svg width="20" height="13" viewBox="0 0 36 22" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" aria-hidden="true">
              <path d="M4 17C4 9.5 11 5 18 11C25 17 32 12.5 32 5" />
            </svg>
          </div>
          <span className="font-serif text-sm font-medium tracking-tight text-[#f6f3ec]">
            Admin Console
          </span>
        </div>

        <nav className="flex gap-1 overflow-x-auto lg:flex-col">
          {navItems.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex min-h-[40px] items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2 text-left text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#143d2f] text-[#f6f3ec]"
                    : "text-[#94a3b8] hover:bg-[#103529] hover:text-white"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Clean Rounded Main Canvas */}
      <div className="no-scrollbar flex-1 overflow-y-auto rounded-2xl border border-[#e5e0d5] bg-[#fcfbf7] p-5 lg:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl font-normal tracking-tight text-[#0f172a]">
              {navItems.find((n) => n.id === section)?.label}
            </h2>
            <p className="text-xs text-[#64748b]">
              Neighborhood moderation, members, listings, and active loans.
            </p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-800"
          >
            {error}
          </div>
        )}

        {/* OVERVIEW */}
        {section === "overview" && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
              <div className="rounded-2xl bg-[#ede9fe] p-4">
                <div className="text-xs font-medium text-[#475569]">Members</div>
                <div className="mt-1 font-serif text-2xl font-medium text-[#0f172a]">
                  {members?.length ?? 0}
                </div>
              </div>
              <div className="rounded-2xl bg-[#dcfce7] p-4">
                <div className="text-xs font-medium text-[#475569]">Tool Listings</div>
                <div className="mt-1 font-serif text-2xl font-medium text-[#0f172a]">
                  {tools?.length ?? 0}
                </div>
              </div>
              <div className="rounded-2xl bg-[#fef3c7] p-4">
                <div className="text-xs font-medium text-[#475569]">Active Loans</div>
                <div className="mt-1 font-serif text-2xl font-medium text-[#0f172a]">
                  {activeLoansCount}
                </div>
              </div>
              <div className="rounded-2xl bg-[#e0f2fe] p-4">
                <div className="text-xs font-medium text-[#475569]">Pending Requests</div>
                <div className="mt-1 font-serif text-2xl font-medium text-[#0f172a]">
                  {pendingLoansCount}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#e5e0d5] bg-white p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-serif text-lg text-[#0f172a]">Recent Loans</h3>
                <button
                  type="button"
                  onClick={() => setSection("loans")}
                  className="text-xs font-medium text-[#047857] hover:underline"
                >
                  View all
                </button>
              </div>
              <div className="divide-y divide-[#e5e0d5]">
                {(loans ?? []).slice(0, 5).map((loan) => (
                  <div
                    key={loan._id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                  >
                    <div>
                      <span className="font-medium text-[#0f172a]">
                        {loan.toolName ?? "Removed tool"}
                      </span>
                      <span className="ml-2 text-xs text-[#64748b]">
                        <span>{loan.borrowerDisplayName ?? "Member"}</span> →{" "}
                        <span>{loan.lenderDisplayName ?? "Lender"}</span>
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <AutomationActivityBadge event={latestByLoan.get(loan._id)} />
                      {loan.cancelReason && (
                        <span className="text-xs text-rose-700">{loan.cancelReason}</span>
                      )}
                      <span className="font-mono text-xs text-[#64748b]">
                        {loan.startDate} – {loan.endDate}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-xs font-medium ${
                          LOAN_STATUS_BADGE_CLASSES[loan.status as LoanStatus] ??
                          "border-stone-200 bg-stone-50 text-slate-600"
                        }`}
                      >
                        {LOAN_STATUS_LABELS[loan.status as LoanStatus] ?? loan.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-[#e5e0d5] bg-white p-4">
              <h3 className="mb-2 font-serif text-lg text-[#0f172a]">
                Failed Workflow Runs
              </h3>
              {!failedEvents || failedEvents.length === 0 ? (
                <p className="text-xs text-[#64748b]">No failed workflow runs.</p>
              ) : (
                <div className="divide-y divide-[#e5e0d5]">
                  {failedEvents.map((ev) => (
                    <div key={ev._id} className="flex flex-wrap items-center gap-2 py-2 text-xs text-rose-700">
                      <span className="font-medium">{ev.workflowName ?? ev.eventType}</span>
                      {ev.errorMessage && <span>{ev.errorMessage}</span>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* USERS */}
        {section === "users" && (
          <div className="divide-y divide-[#e5e0d5] rounded-2xl border border-[#e5e0d5] bg-white">
            {(members ?? []).map((member) => {
              const isEditing = editingUserId === member._id;
              const isConfirmDelete = confirmDeleteUserId === member._id;
              return (
                <div
                  key={member._id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  {isEditing ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="rounded-lg border border-[#d4cdc0] px-2.5 py-1 text-sm"
                      />
                      <select
                        value={editRole}
                        onChange={(e) => setEditRole(e.target.value as "admin" | "user")}
                        className="rounded-lg border border-[#d4cdc0] px-2.5 py-1 text-sm"
                      >
                        <option value="user">Member</option>
                        <option value="admin">Admin</option>
                      </select>
                      <button
                        type="button"
                        disabled={busyId === member._id}
                        onClick={() => handleSaveUser(member._id)}
                        className="rounded-lg bg-[#047857] px-3 py-1 text-xs font-medium text-white"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingUserId(null)}
                        className="rounded-lg border border-[#d4cdc0] px-3 py-1 text-xs font-medium text-[#475569]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#e2ede6] font-serif text-sm font-semibold text-[#08241b]">
                        {(member.displayName || "?").charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-[#0f172a]">
                            {member.displayName}
                          </span>
                          <span className="rounded-full bg-[#f6f3ec] px-2 py-0.5 text-[0.7rem] font-medium text-[#475569]">
                            {member.role}
                          </span>
                        </div>
                        {member.email && (
                          <div className="text-xs text-[#64748b]">{member.email}</div>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === member._id}
                      onClick={() =>
                        handleToggleTrusted(member._id, Boolean(member.isTrustedLender))
                      }
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                        member.isTrustedLender
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                          : "border-[#d4cdc0] bg-white text-[#475569]"
                      }`}
                    >
                      {member.isTrustedLender ? "Trusted Lender ✓" : "Make Trusted Lender"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingUserId(member._id);
                        setEditName(member.displayName);
                        setEditRole(member.role === "admin" ? "admin" : "user");
                      }}
                      className="rounded-full border border-[#d4cdc0] px-3 py-1 text-xs font-medium text-[#0f172a] hover:bg-stone-50"
                    >
                      Edit
                    </button>
                    {isConfirmDelete ? (
                      <button
                        type="button"
                        disabled={busyId === member._id}
                        onClick={() => handleDeleteUser(member._id)}
                        className="rounded-full bg-rose-600 px-3 py-1 text-xs font-medium text-white"
                      >
                        Confirm Delete
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteUserId(member._id)}
                        className="rounded-full border border-rose-200 px-3 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* LISTINGS */}
        {section === "listings" && (
          <div className="divide-y divide-[#e5e0d5] rounded-2xl border border-[#e5e0d5] bg-white">
            {(tools ?? []).map((tool) => {
              const isConfirm = confirmRemoveToolId === tool._id;
              return (
                <div
                  key={tool._id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div>
                    <div className="font-medium text-[#0f172a]">{tool.name}</div>
                    <div className="text-xs text-[#64748b]">
                      {CATEGORY_LABELS[tool.category as Category] ?? tool.category} ·{" "}
                      {CONDITION_LABELS[tool.condition as Condition] ?? tool.condition} · Listed by{" "}
                      {tool.lenderDisplayName ?? "Member"}
                    </div>
                  </div>
                  {isConfirm ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === tool._id}
                        onClick={() => handleRemoveTool(tool._id)}
                        className="rounded-full bg-rose-600 px-3 py-1 text-xs font-medium text-white"
                      >
                        Confirm remove
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveToolId(null)}
                        className="rounded-full border border-[#d4cdc0] px-3 py-1 text-xs font-medium text-[#475569]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmRemoveToolId(tool._id)}
                      className="rounded-full border border-rose-200 px-3 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                    >
                      Remove listing
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* LOANS */}
        {section === "loans" && (
          <div className="divide-y divide-[#e5e0d5] rounded-2xl border border-[#e5e0d5] bg-white">
            {(loans ?? []).map((loan) => {
              const canCancel = loan.status === "pending" || loan.status === "approved";
              return (
                <div
                  key={loan._id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div>
                    <div className="font-medium text-[#0f172a]">
                      {loan.toolName ?? "Removed tool"}
                    </div>
                    <div className="text-xs text-[#64748b]">
                      Borrower: {loan.borrowerDisplayName ?? "Member"} · Lender:{" "}
                      {loan.lenderDisplayName ?? "Lender"} · Return by {loan.endDate}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <AutomationActivityBadge event={latestByLoan.get(loan._id)} />
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                        LOAN_STATUS_BADGE_CLASSES[loan.status as LoanStatus] ??
                        "border-stone-200 bg-stone-50 text-slate-600"
                      }`}
                    >
                      {LOAN_STATUS_LABELS[loan.status as LoanStatus] ?? loan.status}
                    </span>
                    {canCancel && (
                      <button
                        type="button"
                        disabled={busyId === loan._id}
                        onClick={() => handleCancelLoan(loan._id)}
                        className="rounded-full border border-rose-200 px-3 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                      >
                        Cancel Request
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {/* MY SPACE */}
        {section === "my_space" && mySpaceContent && (
          <div className="space-y-4">{mySpaceContent}</div>
        )}
      </div>
    </div>
  );
}
