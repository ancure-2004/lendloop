"use client";

import { UserButton } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { motion } from "motion/react";
import Link from "next/link";
import { type KeyboardEvent, useRef, useState } from "react";
import { api } from "../../../convex/_generated/api";
import { AdminTab } from "../../components/AdminTab";
import { BrowseToolsTab } from "../../components/BrowseToolsTab";
import { IncomingRequestsTab, MyRequestsTab } from "../../components/LoansTabs";
import { MyListingsTab } from "../../components/MyListingsTab";

type DashboardTab =
  | "browse"
  | "my_listings"
  | "my_requests"
  | "incoming_requests"
  | "admin";

const BASE_TABS: { id: DashboardTab; label: string }[] = [
  { id: "browse", label: "Browse Tools" },
  { id: "my_listings", label: "My Listings" },
  { id: "my_requests", label: "My Requests" },
  { id: "incoming_requests", label: "Incoming Requests" },
];

const isConfigured = Boolean(
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY &&
    process.env.NEXT_PUBLIC_CONVEX_URL
);

function ConfiguredDashboard() {
  const currentUser = useQuery(api.users.currentUser);
  const incomingLoans = useQuery(api.loans?.listIncoming);
  const pendingIncomingCount = incomingLoans
    ? incomingLoans.filter((loan) => loan.status === "pending").length
    : 0;
  return (
    <DashboardShell
      isAdmin={currentUser?.role === "admin"}
      pendingIncomingCount={pendingIncomingCount}
    />
  );
}

export default function DashboardPage() {
  if (isConfigured) {
    return <ConfiguredDashboard />;
  }
  return <DashboardShell isAdmin={false} pendingIncomingCount={0} />;
}

function DashboardShell({
  isAdmin,
  pendingIncomingCount,
}: {
  isAdmin: boolean;
  pendingIncomingCount: number;
}) {
  const [activeTab, setActiveTab] = useState<DashboardTab>("browse");
  const tabRefs = useRef<Partial<Record<DashboardTab, HTMLButtonElement | null>>>({});
  const tabs = isAdmin
    ? [...BASE_TABS, { id: "admin" as const, label: "Admin" }]
    : BASE_TABS;

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number
  ) {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % tabs.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + tabs.length) % tabs.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = tabs.length - 1;
    }

    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = tabs[nextIndex];
    setActiveTab(nextTab.id);
    tabRefs.current[nextTab.id]?.focus();
  }

  return (
    <div className="min-h-screen bg-[#f6f3ec] text-slate-900">
      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-[#f6f3ec]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-2.5">
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center gap-2.5 font-serif text-lg font-medium tracking-tight text-slate-900 hover:text-emerald-800"
            >
              <svg
                width="26"
                height="17"
                viewBox="0 0 36 22"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M4 17C4 9.5 11 5 18 11C25 17 32 12.5 32 5" />
              </svg>
              <span>LendLoop</span>
            </Link>
            <Link
              href="/board"
              className="hidden min-h-[44px] items-center text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 sm:inline-flex"
            >
              Public Board
            </Link>
          </div>

          <div className="flex items-center gap-3">
            {isConfigured ? (
              <UserButton />
            ) : (
              <span className="rounded-full border border-stone-300 bg-[#fcfbf7] px-3 py-1 text-xs font-medium text-slate-600">
                Member
              </span>
            )}
          </div>
        </div>

        <div className="mx-auto max-w-6xl px-6">
          <nav
            role="tablist"
            aria-label="Dashboard tabs"
            className="no-scrollbar -mb-px flex gap-6 overflow-x-auto"
          >
            {tabs.map((tab, index) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[tab.id] = el;
                  }}
                  id={`dashboard-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`dashboard-panel-${tab.id}`}
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(event) => handleTabKeyDown(event, index)}
                  className={`relative inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap px-1 py-3 text-sm font-medium transition-colors ${
                    isActive
                      ? "text-emerald-800"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.id === "incoming_requests" && pendingIncomingCount > 0 && (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium tabular-nums text-emerald-800">
                      {pendingIncomingCount}
                    </span>
                  )}
                  {isActive && (
                    <motion.span
                      layoutId="dashboard-active-tab"
                      className="absolute inset-x-0 bottom-0 h-0.5 bg-emerald-700"
                      transition={{ type: "spring", stiffness: 500, damping: 38 }}
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-6">
        <div
          role="tabpanel"
          id={`dashboard-panel-${activeTab}`}
          aria-labelledby={`dashboard-tab-${activeTab}`}
          className="no-scrollbar rounded-3xl bg-[#dde1dc] p-5 sm:p-6"
        >
        {activeTab === "browse" &&
          (isConfigured ? (
            <BrowseToolsTab />
          ) : (
            <div className="rounded-xl border border-stone-200 bg-white p-8 text-center">
              <h2 className="text-base font-semibold text-slate-900">
                Browse Tools
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Connect Convex and Clerk to browse available Tool Listings.
              </p>
            </div>
          ))}
        {activeTab === "my_listings" &&
          (isConfigured ? (
            <MyListingsTab />
          ) : (
            <div className="rounded-xl border border-stone-200 bg-white p-8 text-center">
              <h2 className="text-base font-semibold text-slate-900">
                My Listings
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Manage your published Tool Listings here.
              </p>
            </div>
          ))}
        {activeTab === "my_requests" &&
          (isConfigured ? (
            <MyRequestsTab />
          ) : (
            <div className="rounded-xl border border-stone-200 bg-white p-8 text-center">
              <h2 className="text-base font-semibold text-slate-900">
                My Requests
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Track your outgoing Loan requests here.
              </p>
            </div>
          ))}
        {activeTab === "incoming_requests" &&
          (isConfigured ? (
            <IncomingRequestsTab />
          ) : (
            <div className="rounded-xl border border-stone-200 bg-white p-8 text-center">
              <h2 className="text-base font-semibold text-slate-900">
                Incoming Requests
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Review and approve incoming Loan requests for your Tool Listings.
              </p>
            </div>
          ))}
        {activeTab === "admin" && isAdmin && isConfigured && <AdminTab />}
        </div>
      </main>
    </div>
  );
}
