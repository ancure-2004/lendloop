"use client";

import { UserButton } from "@clerk/nextjs";
import { useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { type FormEvent, type KeyboardEvent, useRef, useState } from "react";
import { api } from "../../../convex/_generated/api";
import { AdminTab } from "../../components/AdminTab";
import { MyListingsTab } from "../../components/MyListingsTab";

type DashboardTab =
  | "browse"
  | "my_listings"
  | "my_requests"
  | "incoming_requests"
  | "admin";

type StageFilter = "all" | "requests" | "borrows";

interface ShelfItem {
  id: string;
  title: string;
  cat: string;
  status: string;
}

interface ActivityItem {
  id: string;
  type: "requests" | "borrows";
  title: string;
  cat: string;
  who: string;
  dates: string;
  status: "Pending" | "Approved" | "Declined" | "In Use" | "Returned";
  days: number[];
}

const CAT_IMG: Record<string, string> = {
  "Power Tools": "/assets/tools/power_tools.png",
  Garden: "/assets/tools/garden.png",
  Kitchen: "/assets/tools/kitchen.png",
  Camping: "/assets/tools/camping.png",
  Automotive: "/assets/tools/automotive.png",
  Electronics: "/assets/tools/electronics.png",
  Other: "/assets/tools/other.png",
};

const INITIAL_SHELF: ShelfItem[] = [
  { id: "s1", title: "Hammer Drill", cat: "Power Tools", status: "Available" },
  { id: "s2", title: "Pruning Shears", cat: "Garden", status: "Available" },
  { id: "s3", title: "Camp Stove Kit", cat: "Camping", status: "On Loan" },
];

const INITIAL_ITEMS: ActivityItem[] = [
  {
    id: "r1",
    type: "requests",
    title: "Cordless Hammer Drill",
    cat: "Power Tools",
    who: "Maya R.",
    dates: "Oct 15 - Oct 17",
    status: "Pending",
    days: [15, 16, 17],
  },
  {
    id: "r2",
    type: "requests",
    title: "Bypass Pruning Shears",
    cat: "Garden",
    who: "Devon K.",
    dates: "Oct 19 - Oct 20",
    status: "Pending",
    days: [19],
  },
  {
    id: "b1",
    type: "borrows",
    title: "Hydraulic Floor Jack",
    cat: "Automotive",
    who: "Carlos M.",
    dates: "Oct 12 - Oct 14",
    status: "In Use",
    days: [13, 14],
  },
  {
    id: "b2",
    type: "borrows",
    title: "Artisan Stand Mixer",
    cat: "Kitchen",
    who: "Priya S.",
    dates: "Oct 18 - Oct 19",
    status: "Approved",
    days: [18, 19],
  },
];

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
  const [stageFilter, setStageFilter] = useState<StageFilter>("all");
  const [shelf, setShelf] = useState<ShelfItem[]>(INITIAL_SHELF);
  const [items, setItems] = useState<ActivityItem[]>(INITIAL_ITEMS);
  const [selectedId, setSelectedId] = useState<string>("r1");
  const [searchQuery, setSearchQuery] = useState("");
  const [listSheetOpen, setListSheetOpen] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [newToolName, setNewToolName] = useState("");
  const [newToolCat, setNewToolCat] = useState("Power Tools");

  // Convex mutations with safe fallback when unconfigured or mocked
  const approveLoan = useMutation(
    (api.loans as Record<string, unknown>)?.approve as Parameters<typeof useMutation>[0]
  );
  const declineLoan = useMutation(
    (api.loans as Record<string, unknown>)?.decline as Parameters<typeof useMutation>[0]
  );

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
    if (nextTab.id === "browse") setStageFilter("all");
    if (nextTab.id === "incoming_requests") setStageFilter("requests");
    if (nextTab.id === "my_requests") setStageFilter("borrows");
    tabRefs.current[nextTab.id]?.focus();
  }

  function handleTabClick(tabId: DashboardTab) {
    setActiveTab(tabId);
    if (tabId === "browse") setStageFilter("all");
    if (tabId === "incoming_requests") setStageFilter("requests");
    if (tabId === "my_requests") setStageFilter("borrows");
  }

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    const q = searchQuery.trim();
    window.location.href = q ? `/board?q=${encodeURIComponent(q)}` : "/board";
  }

  function handleSelectItem(id: string) {
    setSelectedId(id);
    if (typeof window !== "undefined" && window.innerWidth <= 900) {
      setMobileSheetOpen(true);
    }
  }

  async function handleUpdateStatus(
    id: string,
    status: ActivityItem["status"]
  ) {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status } : item))
    );
    setMobileSheetOpen(false);

    if (isConfigured) {
      try {
        if (status === "Approved" && typeof approveLoan === "function") {
          await approveLoan({ loanId: id } as never);
        } else if (status === "Declined" && typeof declineLoan === "function") {
          await declineLoan({ loanId: id } as never);
        }
      } catch {
        // Local state already updated as graceful fallback
      }
    }
  }

  function handleAddTool() {
    const title = newToolName.trim() || "Orbital Sander";
    setShelf((prev) => [
      {
        id: `s-${Date.now()}`,
        title,
        cat: newToolCat,
        status: "Available",
      },
      ...prev,
    ]);
    setNewToolName("");
    setListSheetOpen(false);
  }

  const filteredItems =
    stageFilter === "all"
      ? items
      : items.filter((item) => item.type === stageFilter);

  const selectedItem =
    filteredItems.find((item) => item.id === selectedId) || filteredItems[0];

  return (
    <div className="min-h-screen bg-[#f6f3ec] text-[#0f172a] lg:h-screen lg:overflow-hidden">
      <div className="mx-auto flex h-full w-full max-w-[1440px] flex-col gap-[14px] px-4 py-3.5 pb-12 lg:px-6 lg:pb-[18px]">
        {/* Unified Top Bar */}
        <header className="flex items-center gap-4">
          <div className="flex shrink-0 items-center gap-3.5">
            <Link
              href="/"
              className="inline-flex items-center gap-[9px] font-serif text-[1.15rem] font-medium tracking-tight text-[#0f172a]"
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

            <nav className="inline-flex items-center gap-5" aria-label="Primary">
              <Link
                href="/board"
                className="relative py-1 text-[0.88rem] font-medium text-[#475569] transition-colors hover:text-[#0f172a]"
              >
                Public Board
              </Link>
              <Link
                href="/dashboard"
                className="relative py-1 text-[0.88rem] font-medium text-[#0f172a] after:absolute after:inset-x-0 after:bottom-0 after:h-[1.5px] after:bg-current"
              >
                Dashboard
              </Link>
            </nav>
          </div>

          <form
            onSubmit={handleSearchSubmit}
            className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full border border-[#d4cdc0] bg-[#fcfbf7] px-4"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="shrink-0 text-[#64748b]"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M21 21l-4.35-4.35" />
            </svg>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search neighborhood tools..."
              aria-label="Search tools"
              className="w-full border-none bg-transparent text-[0.9rem] text-[#0f172a] outline-none placeholder:text-[#64748b]"
            />
          </form>

          <div className="flex shrink-0 items-center gap-2.5">
            {isConfigured ? (
              <UserButton />
            ) : (
              <div
                className="inline-flex items-center gap-2 rounded-full border border-[#e5e0d5] bg-[#fcfbf7] py-1 pl-1 pr-3 text-[0.84rem] font-medium"
                title="Clerk Account"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#08241b] text-[0.74rem] font-semibold text-white">
                  A
                </span>
                <span>Aman ▾</span>
              </div>
            )}
          </div>
        </header>

        {/* TOP HALF: Week Schedule + My Shelf */}
        <section className="grid grid-cols-1 gap-[18px] lg:grid-cols-[1fr_1.15fr]">
          {/* Week Schedule Card */}
          <div className="min-w-0 rounded-[22px] border border-[#e5e0d5] bg-[#fcfbf7] px-5 py-4">
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="font-serif text-[1.3rem] font-normal tracking-tight">
                Week Schedule
              </h2>
              <span className="font-mono text-[0.7rem] text-[#64748b]">
                OCT 13 - 19
              </span>
            </div>

            <div className="grid grid-cols-[96px_repeat(7,minmax(0,1fr))] gap-1 border-b border-[#e5e0d5] pb-2 text-center font-mono text-[0.68rem] text-[#64748b]">
              <span className="text-left">TOOL</span>
              <span>13</span>
              <span>14</span>
              <span>15</span>
              <span>16</span>
              <span>17</span>
              <span>18</span>
              <span>19</span>
            </div>

            <div
              onClick={() => handleSelectItem("r1")}
              className="grid cursor-pointer grid-cols-[96px_repeat(7,minmax(0,1fr))] items-center gap-1 border-b border-[#e5e0d5] py-2.5"
            >
              <span className="truncate text-[0.82rem] font-medium">
                Hammer Drill
              </span>
              <div
                className="flex h-[22px] items-center justify-center rounded-[6px] border border-dashed border-[#d4cdc0] bg-[#f6f3ec] font-mono text-[0.64rem]"
                style={{ gridColumn: "span 2" }}
              />
              <div
                className="flex h-[22px] items-center justify-center rounded-[6px] bg-[#fde68a] font-mono text-[0.64rem] text-[#92400e]"
                style={{ gridColumn: "span 3" }}
              >
                Maya
              </div>
              <div
                className="flex h-[22px] items-center justify-center rounded-[6px] border border-dashed border-[#d4cdc0] bg-[#f6f3ec] font-mono text-[0.64rem]"
                style={{ gridColumn: "span 2" }}
              />
            </div>

            <div
              onClick={() => handleSelectItem("b1")}
              className="grid cursor-pointer grid-cols-[96px_repeat(7,minmax(0,1fr))] items-center gap-1 border-b border-[#e5e0d5] py-2.5"
            >
              <span className="truncate text-[0.82rem] font-medium">
                Floor Jack
              </span>
              <div
                className="flex h-[22px] items-center justify-center rounded-[6px] bg-[#047857] font-mono text-[0.64rem] text-white"
                style={{ gridColumn: "span 2" }}
              >
                In Use
              </div>
              <div
                className="flex h-[22px] items-center justify-center rounded-[6px] border border-dashed border-[#d4cdc0] bg-[#f6f3ec] font-mono text-[0.64rem]"
                style={{ gridColumn: "span 5" }}
              />
            </div>

            <div
              onClick={() => handleSelectItem("r2")}
              className="grid cursor-pointer grid-cols-[96px_repeat(7,minmax(0,1fr))] items-center gap-1 py-2.5"
            >
              <span className="truncate text-[0.82rem] font-medium">
                Pruning Shears
              </span>
              <div
                className="flex h-[22px] items-center justify-center rounded-[6px] border border-dashed border-[#d4cdc0] bg-[#f6f3ec] font-mono text-[0.64rem]"
                style={{ gridColumn: "span 6" }}
              />
              <div
                className="flex h-[22px] items-center justify-center rounded-[6px] bg-[#fde68a] font-mono text-[0.64rem] text-[#92400e]"
                style={{ gridColumn: "span 1" }}
              >
                Devon
              </div>
            </div>
          </div>

          {/* My Shelf Card */}
          <div className="min-w-0 rounded-[22px] border border-[#e5e0d5] bg-[#fcfbf7] px-5 py-4">
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="font-serif text-[1.3rem] font-normal tracking-tight">
                My Shelf
              </h2>
              <span className="font-mono text-[0.7rem] text-[#64748b]">
                {shelf.length} LISTED
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {shelf.map((s) => (
                <div
                  key={s.id}
                  className="relative h-[122px] cursor-pointer overflow-hidden rounded-2xl border border-[#e5e0d5] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(8,36,27,0.1)]"
                >
                  <img
                    src={CAT_IMG[s.cat] || CAT_IMG["Power Tools"]}
                    alt={s.title}
                    className="block h-full w-full object-cover"
                  />
                  <div
                    className="absolute inset-0 flex flex-col justify-end p-2.5 text-white"
                    style={{
                      background:
                        "linear-gradient(to top, rgba(8, 36, 27, 0.88) 0%, rgba(8, 36, 27, 0.15) 55%, transparent 100%)",
                    }}
                  >
                    <div className="text-[0.8rem] font-medium leading-tight">
                      {s.title}
                    </div>
                    <div className="mt-0.5 font-mono text-[0.64rem] text-[#34d399]">
                      {s.status}
                    </div>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() => setListSheetOpen(true)}
                className="flex h-[122px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-[1.5px] border-dashed border-[#d4cdc0] bg-[#f6f3ec] text-[0.8rem] font-medium text-[#475569] transition-colors hover:border-[#047857] hover:text-[#047857]"
              >
                <span className="text-[1.3rem] leading-none">+</span>
                <span>Add tool</span>
              </button>
            </div>
          </div>
        </section>

        {/* BOTTOM HALF: Master-Detail Stage */}
        <section className="flex min-h-0 flex-1 flex-col gap-3.5 rounded-[26px] border border-[#cfd5ce] bg-[#dde1dc] px-[22px] py-[18px] text-[#0f172a]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif text-[1.4rem] font-normal tracking-tight text-[#0f172a]">
              Activity &amp; Requests
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              {/* Accessible Dashboard Tabs (Preserves Vitest ARIA & keyboard contracts) */}
              <nav
                role="tablist"
                aria-label="Dashboard tabs"
                className="inline-flex flex-wrap gap-1 rounded-full bg-[#0f172a]/[0.06] p-1"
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
                      onClick={() => handleTabClick(tab.id)}
                      onKeyDown={(event) => handleTabKeyDown(event, index)}
                      className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[0.82rem] transition-all ${
                        isActive
                          ? "bg-white font-semibold text-[#0f172a] shadow-[0_2px_8px_rgba(15,23,42,0.06)]"
                          : "bg-transparent font-medium text-[#475569] hover:text-[#0f172a]"
                      }`}
                    >
                      <span>{tab.label}</span>
                      {tab.id === "incoming_requests" &&
                        pendingIncomingCount > 0 && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium tabular-nums text-emerald-800">
                            {pendingIncomingCount}
                          </span>
                        )}
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>

          <div
            role="tabpanel"
            id={`dashboard-panel-${activeTab}`}
            aria-labelledby={`dashboard-tab-${activeTab}`}
            className="min-h-0 flex-1"
          >
            {activeTab === "admin" && isAdmin && isConfigured ? (
              <div className="h-full overflow-y-auto rounded-[20px] bg-[#e9ece8] p-4">
                <AdminTab />
              </div>
            ) : activeTab === "my_listings" && isConfigured ? (
              <div className="h-full overflow-y-auto rounded-[20px] bg-[#e9ece8] p-4">
                <MyListingsTab />
              </div>
            ) : (
              <div className="grid h-full min-h-0 grid-cols-1 items-stretch gap-[18px] lg:grid-cols-[0.95fr_1.05fr]">
                {/* Left: Hidden-scrollbar list of request cards */}
                <div className="no-scrollbar flex flex-col gap-2 overflow-y-auto pr-1">
                  {filteredItems.map((item) => {
                    const isSelected = selectedItem?.id === item.id;
                    return (
                      <div
                        key={item.id}
                        onClick={() => handleSelectItem(item.id)}
                        className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 transition-colors ${
                          isSelected
                            ? "border-[#047857] bg-white"
                            : "border-[#0f172a]/[0.06] bg-white/55 hover:bg-white/85"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="h-11 w-11 shrink-0 overflow-hidden rounded-[11px]">
                            <img
                              src={CAT_IMG[item.cat] || CAT_IMG["Power Tools"]}
                              alt={item.title}
                              className="block h-full w-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-[0.92rem] font-medium text-[#0f172a]">
                              {item.title}
                            </div>
                            <div className="text-[0.78rem] text-[#475569]">
                              {item.who} · {item.dates}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-1 font-mono text-[0.7rem] ${
                            item.status === "Pending"
                              ? "bg-[#fde68a] text-[#92400e]"
                              : "bg-[#0f172a]/[0.07] text-[#0f172a]"
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Right: Detail card with blurred backdrop & 7-day calendar strip */}
                {selectedItem && (
                  <div className="relative hidden flex-col justify-between gap-3.5 overflow-hidden rounded-[20px] border border-[#cfd5ce] bg-[#e9ece8] p-[22px] lg:flex">
                    <img
                      src={
                        CAT_IMG[selectedItem.cat] || CAT_IMG["Power Tools"]
                      }
                      alt=""
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 h-full w-full scale-[1.14] object-cover opacity-25 blur-[18px] saturate-110 transition-opacity duration-300"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background:
                          "linear-gradient(155deg, rgba(233, 236, 232, 0.72) 0%, rgba(233, 236, 232, 0.92) 100%)",
                      }}
                    />

                    <div className="relative z-10 flex h-full flex-col justify-between gap-3.5">
                      <div>
                        <div className="mb-3.5 flex items-center gap-3.5">
                          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-[14px] border border-white/20">
                            <img
                              src={
                                CAT_IMG[selectedItem.cat] ||
                                CAT_IMG["Power Tools"]
                              }
                              alt={selectedItem.title}
                              className="block h-full w-full object-cover"
                            />
                          </div>
                          <div>
                            <h3 className="mb-1 font-serif text-[1.45rem] font-normal tracking-tight text-[#0f172a]">
                              {selectedItem.title}
                            </h3>
                            <div className="text-[0.84rem] text-[#475569]">
                              {selectedItem.who} · {selectedItem.dates}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-7 gap-[5px]">
                          {[13, 14, 15, 16, 17, 18, 19].map((day) => {
                            const isReq = selectedItem.days.includes(day);
                            return (
                              <div
                                key={day}
                                className={`flex aspect-square items-center justify-center rounded-lg border font-mono text-[0.74rem] ${
                                  isReq
                                    ? "border-[#047857] bg-[#047857] font-semibold text-white"
                                    : "border-[#e5e0d5] bg-white/70 text-[#475569]"
                                }`}
                              >
                                {day}
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="flex gap-2.5">
                        {selectedItem.status === "Pending" ? (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateStatus(selectedItem.id, "Approved")
                              }
                              className="flex-1 cursor-pointer rounded-xl border-none bg-[#047857] px-4 py-[11px] text-[0.88rem] font-semibold text-white"
                            >
                              Approve Request
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateStatus(selectedItem.id, "Declined")
                              }
                              className="cursor-pointer rounded-xl border border-[#d4cdc0] bg-white px-4 py-[11px] text-[0.88rem] text-[#0f172a]"
                            >
                              Decline
                            </button>
                          </>
                        ) : selectedItem.status === "In Use" ? (
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateStatus(selectedItem.id, "Returned")
                            }
                            className="flex-1 cursor-pointer rounded-xl border-none bg-[#047857] px-4 py-[11px] text-[0.88rem] font-semibold text-white"
                          >
                            Mark Returned
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="cursor-default rounded-xl border border-[#d4cdc0] bg-white px-4 py-[11px] text-[0.88rem] text-[#0f172a]"
                          >
                            {selectedItem.status}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Mobile Bottom Sheet */}
      {mobileSheetOpen && selectedItem && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileSheetOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#0f172a]/45 backdrop-blur-xs lg:hidden"
        >
          <div className="w-full max-w-[460px] rounded-t-3xl bg-[#fcfbf7] px-6 pb-7 pt-5">
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-[#d4cdc0]" />
            <div className="mb-3.5 h-40 overflow-hidden rounded-[14px]">
              <img
                src={CAT_IMG[selectedItem.cat] || CAT_IMG["Power Tools"]}
                alt={selectedItem.title}
                className="h-full w-full object-cover"
              />
            </div>
            <h2 className="mb-1 font-serif text-xl font-normal">
              {selectedItem.title}
            </h2>
            <p className="mb-4 text-[0.88rem] text-[#475569]">
              {selectedItem.who} · {selectedItem.dates} · {selectedItem.status}
            </p>
            <div className="flex gap-2.5">
              {selectedItem.status === "Pending" ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      handleUpdateStatus(selectedItem.id, "Approved")
                    }
                    className="flex-1 rounded-full bg-[#047857] py-3 text-[0.84rem] font-medium text-white"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleUpdateStatus(selectedItem.id, "Declined")
                    }
                    className="rounded-full bg-[#e2e8f0] px-4 py-3 text-[0.84rem] font-medium text-[#0f172a]"
                  >
                    Decline
                  </button>
                </>
              ) : selectedItem.status === "In Use" ? (
                <button
                  type="button"
                  onClick={() =>
                    handleUpdateStatus(selectedItem.id, "Returned")
                  }
                  className="flex-1 rounded-full bg-[#047857] py-3 text-[0.84rem] font-medium text-white"
                >
                  Mark Returned
                </button>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* + List a Tool Sheet */}
      {listSheetOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setListSheetOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#0f172a]/45 backdrop-blur-xs"
        >
          <div className="w-full max-w-[460px] rounded-t-3xl bg-[#fcfbf7] px-6 pb-7 pt-5">
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-[#d4cdc0]" />
            <h2 className="mb-3.5 font-serif text-xl font-normal">
              List a Tool
            </h2>
            <div className="mb-3.5 flex flex-col gap-1.5">
              <label
                htmlFor="tool-name-in"
                className="text-[0.82rem] text-[#475569]"
              >
                Tool Name
              </label>
              <input
                id="tool-name-in"
                type="text"
                value={newToolName}
                onChange={(e) => setNewToolName(e.target.value)}
                placeholder="e.g. Orbital Sander"
                className="rounded-[10px] border border-[#d4cdc0] px-3 py-2.5 text-sm outline-none"
              />
            </div>
            <div className="mb-4 flex flex-col gap-1.5">
              <label
                htmlFor="tool-cat-in"
                className="text-[0.82rem] text-[#475569]"
              >
                Category
              </label>
              <select
                id="tool-cat-in"
                value={newToolCat}
                onChange={(e) => setNewToolCat(e.target.value)}
                className="rounded-[10px] border border-[#d4cdc0] bg-white px-3 py-2.5 text-sm outline-none"
              >
                <option value="Power Tools">Power Tools</option>
                <option value="Garden">Garden</option>
                <option value="Kitchen">Kitchen</option>
                <option value="Camping">Camping</option>
                <option value="Automotive">Automotive</option>
                <option value="Electronics">Electronics</option>
              </select>
            </div>
            <button
              type="button"
              onClick={handleAddTool}
              className="w-full cursor-pointer rounded-full bg-[#047857] py-3 text-[0.84rem] font-medium text-white"
            >
              Publish to Shelf
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
