"use client";

import { UserButton } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import Link from "next/link";
import { useState } from "react";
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
  return <DashboardShell isAdmin={currentUser?.role === "admin"} />;
}

export default function DashboardPage() {
  if (isConfigured) {
    return <ConfiguredDashboard />;
  }
  return <DashboardShell isAdmin={false} />;
}

function DashboardShell({ isAdmin }: { isAdmin: boolean }) {
  const [activeTab, setActiveTab] = useState<DashboardTab>("browse");
  const tabs = isAdmin
    ? [...BASE_TABS, { id: "admin" as const, label: "Admin" }]
    : BASE_TABS;

  return (
    <div className="min-h-screen bg-stone-50 text-slate-900">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="text-lg font-semibold tracking-tight text-slate-900 hover:text-emerald-800"
            >
              LendLoop
            </Link>
          </div>

          <div className="flex items-center gap-3">
            {isConfigured ? (
              <UserButton />
            ) : (
              <span className="rounded-md border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-medium text-slate-600">
                Member
              </span>
            )}
          </div>
        </div>

        <div className="mx-auto max-w-5xl px-6">
          <nav
            aria-label="Dashboard tabs"
            className="-mb-px flex gap-6 overflow-x-auto"
          >
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(tab.id)}
                  className={`whitespace-nowrap border-b-2 py-3 text-sm font-medium transition-colors ${
                    isActive
                      ? "border-emerald-700 text-emerald-800"
                      : "border-transparent text-slate-600 hover:border-stone-300 hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-8">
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
      </main>
    </div>
  );
}
