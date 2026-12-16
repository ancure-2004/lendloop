"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { SignInButton, SignUpButton, UserButton, useAuth } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { CATEGORY_LABELS, categoryImage, type Category } from "@/lib/labels";

interface PublicToolItem {
  _id: string;
  name: string;
  category: Category;
}

const CATEGORY_OPTIONS = Object.entries(CATEGORY_LABELS) as [Category, string][];
const PIN_HEIGHTS = [175, 320, 225, 365, 190, 280, 340, 165, 255];
const PICKUP_DAYS = [13, 14, 15, 16, 17, 18, 19];

function PublicBoardContent({
  tools,
  isSignedIn,
  isOffline,
  hasClerk,
}: {
  tools: PublicToolItem[] | undefined;
  isSignedIn: boolean;
  isOffline: boolean;
  hasClerk: boolean;
}) {
  const [selectedCategory, setSelectedCategory] = useState<Category | "all">(
    "all"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [availOnly, setAvailOnly] = useState(false);
  const [selectedTool, setSelectedTool] = useState<PublicToolItem | null>(null);
  const [showMap, setShowMap] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedDays, setSelectedDays] = useState<number[]>([15]);

  const filteredTools = useMemo(() => {
    if (!tools) return undefined;
    const normalizedQuery = searchQuery.trim().toLowerCase();
    return tools.filter((tool) => {
      const matchesCategory =
        selectedCategory === "all" || tool.category === selectedCategory;
      const matchesQuery =
        normalizedQuery === "" ||
        tool.name.toLowerCase().includes(normalizedQuery) ||
        CATEGORY_LABELS[tool.category].toLowerCase().includes(normalizedQuery);
      return matchesCategory && matchesQuery;
    });
  }, [tools, selectedCategory, searchQuery]);

  const authCta = isSignedIn ? (
    hasClerk ? (
      <div className="flex shrink-0 items-center">
        <UserButton />
      </div>
    ) : (
      <span className="inline-flex shrink-0 items-center rounded-full border border-[#e5e0d5] bg-[#fcfbf7] px-3 py-1.5 text-xs font-medium text-[#475569]">
        Member
      </span>
    )
  ) : hasClerk ? (
    <SignInButton
      mode="modal"
      forceRedirectUrl="/dashboard"
      fallbackRedirectUrl="/dashboard"
    >
      <button
        type="button"
        className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#047857] px-4 py-2 text-[0.84rem] font-medium text-white transition-colors hover:bg-[#065f46]"
      >
        Sign in to lend or borrow
      </button>
    </SignInButton>
  ) : (
    <Link
      href="/dashboard"
      className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#047857] px-4 py-2 text-[0.84rem] font-medium text-white transition-colors hover:bg-[#065f46]"
    >
      Sign in to lend or borrow
    </Link>
  );

  const toggleDay = (day: number) => {
    if (day === 13 || day === 14) return;
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  return (
    <div className="min-h-screen bg-[#f6f3ec] text-[#0f172a]">
      {/* Unified Sticky Top Navbar matching board.html */}
      <header className="sticky top-0 z-[60] flex items-center justify-between gap-4 border-b border-[#e5e0d5] bg-[#f6f3ec]/90 px-6 py-3 backdrop-blur-md">
        <div className="flex shrink-0 items-center gap-4">
          {!isSignedIn && (
            <Link
              href="/"
              className="inline-flex items-center gap-2 font-serif text-[1.15rem] font-medium text-[#0f172a]"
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
          )}

          <nav className="hidden items-center gap-5 sm:inline-flex" aria-label="Primary">
            <button
              type="button"
              onClick={() => {
                setShowMap(false);
                setSelectedTool(null);
              }}
              className="relative py-1 text-[0.88rem] font-medium text-[#0f172a] after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[1.5px] after:bg-current"
            >
              Public Board
            </button>
            <Link
              href="/dashboard"
              className="relative py-1 text-[0.88rem] font-medium text-[#475569] transition-colors hover:text-[#0f172a]"
            >
              Dashboard
            </Link>
          </nav>
        </div>

        {/* Compact Search + Filter Popover */}
        <div className="relative flex h-[40px] w-full max-w-md min-w-0 items-center gap-2 rounded-full border border-[#d4cdc0] bg-[#fcfbf7] pl-4 pr-1.5 focus-within:border-[#047857]">
          <svg
            width="16"
            height="16"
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
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setShowMap(false);
              setSelectedTool(null);
            }}
            placeholder="Search tools by name..."
            aria-label="Search tools"
            className="w-full border-none bg-transparent text-[0.92rem] text-[#0f172a] placeholder:text-[#64748b] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setFilterOpen((o) => !o)}
            className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[0.8rem] font-medium transition-colors ${
              selectedCategory !== "all" || availOnly
                ? "border border-[#0f172a] bg-[#0f172a] text-white"
                : "border border-[#e5e0d5] bg-[#f6f3ec] text-[#0f172a] hover:bg-[#e9e4d9]"
            }`}
          >
            Filter ▾
          </button>

          {filterOpen && (
            <div
              role="group"
              aria-label="Category filter"
              className="absolute right-0 top-[50px] z-[70] flex w-[280px] flex-col gap-3 rounded-[18px] border border-[#d4cdc0] bg-[#fcfbf7] p-4 shadow-[0_20px_44px_rgba(15,23,42,0.14)]"
            >
              <div className="font-mono text-[0.7rem] text-[#64748b]">
                CATEGORY
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory("all");
                    setFilterOpen(false);
                    setShowMap(false);
                    setSelectedTool(null);
                  }}
                  className={`rounded-full border px-3 py-1.5 text-[0.78rem] ${
                    selectedCategory === "all"
                      ? "border-[#0f172a] bg-[#0f172a] text-white"
                      : "border-[#e5e0d5] bg-white text-[#0f172a]"
                  }`}
                >
                  All
                </button>
                {CATEGORY_OPTIONS.map(([cat, label]) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat);
                      setFilterOpen(false);
                      setShowMap(false);
                      setSelectedTool(null);
                    }}
                    className={`rounded-full border px-3 py-1.5 text-[0.78rem] ${
                      selectedCategory === cat
                        ? "border-[#0f172a] bg-[#0f172a] text-white"
                        : "border-[#e5e0d5] bg-white text-[#0f172a]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <label className="flex cursor-pointer items-center gap-2 border-t border-[#e5e0d5] pt-2 text-[0.84rem] text-[#0f172a]">
                <input
                  type="checkbox"
                  checked={availOnly}
                  onChange={(e) => setAvailOnly(e.target.checked)}
                />
                <span>Available today only</span>
              </label>
            </div>
          )}

          <select
            aria-label="Category"
            value={selectedCategory}
            onChange={(e) => {
              setSelectedCategory(e.target.value as Category | "all");
              setShowMap(false);
              setSelectedTool(null);
            }}
            className="sr-only"
          >
            <option value="all">All</option>
            {CATEGORY_OPTIONS.map(([cat, label]) => (
              <option key={cat} value={cat}>
                {label}
              </option>
            ))}
          </select>
        </div>

        {authCta}
      </header>

      <h1 className="sr-only">Public Board</h1>

      {isOffline && (
        <div className="mx-auto mt-4 max-w-[1480px] px-6">
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            Offline preview: Convex is not configured, so live Public Board
            listings cannot load.
          </div>
        </div>
      )}

      {/* VIEW 3: FULL-PAGE UBER-STYLE PICKUP MAP */}
      {selectedTool && showMap ? (
        <section className="relative flex min-h-[calc(100vh-67px)] w-full items-start overflow-hidden bg-[#efece4] md:items-center">
          <div className="absolute inset-0 h-full w-full bg-[#efece4]">
            <svg
              viewBox="0 0 1200 700"
              width="100%"
              height="100%"
              preserveAspectRatio="xMidYMid slice"
              fill="none"
              aria-hidden="true"
            >
              <rect width="1200" height="700" fill="#efece4" />
              <path
                d="M0 140 H1200 M0 310 H1200 M0 490 H1200 M0 620 H1200"
                stroke="#ffffff"
                strokeWidth="18"
              />
              <path
                d="M220 0 V700 M520 0 V700 M780 0 V700 M1020 0 V700"
                stroke="#ffffff"
                strokeWidth="18"
              />
              <path
                d="M0 225 H1200 M0 400 H1200 M370 0 V700 M650 0 V700 M900 0 V700"
                stroke="#f7f5ef"
                strokeWidth="8"
              />
              <text
                x="660"
                y="135"
                fill="#94a3b8"
                fontFamily="monospace"
                fontSize="13"
              >
                OAK ST
              </text>
              <text
                x="800"
                y="305"
                fill="#94a3b8"
                fontFamily="monospace"
                fontSize="13"
              >
                MAPLE AVE
              </text>
              <text
                x="530"
                y="485"
                fill="#94a3b8"
                fontFamily="monospace"
                fontSize="13"
              >
                CEDAR BLVD
              </text>
              <path
                d="M650 530 L650 490 L780 490 L780 310 L960 310 L960 190"
                stroke="#047857"
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle
                cx="650"
                cy="530"
                r="14"
                fill="#047857"
                fillOpacity="0.22"
              />
              <circle
                cx="650"
                cy="530"
                r="8"
                fill="#0f172a"
                stroke="#fff"
                strokeWidth="3"
              />
              <text
                x="636"
                y="562"
                fill="#0f172a"
                fontFamily="monospace"
                fontSize="12"
                fontWeight="600"
              >
                YOU
              </text>
              <path
                d="M960 142 C947 142 936 153 936 166 C936 184 960 202 960 202 C960 202 984 184 984 166 C984 153 973 142 960 142 Z"
                fill="#047857"
              />
              <circle cx="960" cy="166" r="7" fill="#fff" />
              <rect
                x="908"
                y="108"
                width="104"
                height="24"
                rx="6"
                fill="#08241b"
              />
              <text
                x="920"
                y="124"
                fill="#fff"
                fontFamily="monospace"
                fontSize="11"
              >
                PICKUP · OAK ST
              </text>
            </svg>
          </div>
          <div className="pointer-events-none absolute inset-0 z-[2] bg-gradient-to-b from-[#f6f3ec] via-[#f6f3ec]/90 to-[#f6f3ec]/10 md:bg-gradient-to-r md:from-[#f6f3ec] md:via-[#f6f3ec]/90 md:to-transparent" />
          <div className="relative z-[3] flex max-w-[520px] flex-col gap-5 px-5 py-6 md:px-12 md:py-10">
            <div className="font-mono text-[0.76rem] text-[#047857]">
              CONFIRMED · HANDOVER #LL-492
            </div>
            <h2 className="font-serif text-[clamp(2.4rem,4.5vw,3.6rem)] leading-[1.02] text-[#0f172a]">
              Pickup ready on Oak St.
            </h2>
            <p className="text-[1rem] text-[#475569]">
              Matched for your <strong>{selectedTool.name}</strong> (
              {CATEGORY_LABELS[selectedTool.category]}). Follow the route to the
              pin.
            </p>
            <div className="flex flex-wrap items-center gap-5 rounded-[18px] border border-[#d4cdc0] bg-[#fcfbf7] px-5 py-4 shadow-[0_12px_30px_rgba(15,23,42,0.06)]">
              <div>
                <span className="block font-mono text-[0.68rem] text-[#64748b]">
                  DISTANCE
                </span>
                <strong className="text-[1.05rem]">220 m</strong>
              </div>
              <div>
                <span className="block font-mono text-[0.68rem] text-[#64748b]">
                  WALK TIME
                </span>
                <strong className="text-[1.05rem]">4 min</strong>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowMap(false);
                  setSelectedTool(null);
                }}
                className="rounded-[14px] bg-[#047857] px-5 py-2.5 text-[0.92rem] font-semibold text-white transition-colors hover:bg-[#065f46]"
              >
                Back to Board
              </button>
            </div>
          </div>
        </section>
      ) : selectedTool ? (
        /* VIEW 2: FULL-PAGE PRODUCT DETAIL (60% / 40% + Similar Grid Below) */
        <main className="mx-auto max-w-[1380px] px-6 pb-16 pt-5">
          <section className="mb-10 grid grid-cols-1 gap-7 rounded-[26px] border border-[#e5e0d5] bg-[#fcfbf7] p-5 lg:grid-cols-[60fr_40fr]">
            <div className="relative min-h-[260px] overflow-hidden rounded-[18px] bg-[#e9e4d9] lg:max-h-[560px] lg:min-h-[440px]">
              <button
                type="button"
                onClick={() => setSelectedTool(null)}
                aria-label="Back to Public Board"
                title="Back to Public Board"
                className="absolute left-3.5 top-3.5 z-[5] flex h-10 w-10 items-center justify-center rounded-full border border-white/50 bg-[#fcfbf7]/90 text-[#0f172a] shadow-[0_6px_18px_rgba(15,23,42,0.14)] backdrop-blur-md transition-transform hover:scale-105 hover:bg-white"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M19 12H5M12 19l-7-7 7-7" />
                </svg>
              </button>
              <Image
                src={categoryImage(selectedTool.category)}
                alt={selectedTool.name}
                fill
                className="object-cover"
              />
            </div>

            <div className="flex flex-col justify-between gap-4 px-1.5 py-2">
              <div>
                <div className="mb-2 font-mono text-[0.74rem] text-[#64748b]">
                  {CATEGORY_LABELS[selectedTool.category].toUpperCase()} · 2
                  BLOCKS AWAY
                </div>
                <h2 className="mb-2.5 font-serif text-[clamp(1.8rem,3vw,2.4rem)] text-[#0f172a]">
                  {selectedTool.name}
                </h2>
                <p className="mb-4 text-[0.95rem] text-[#475569]">
                  Neighbor identity stays private until your booking is
                  confirmed.
                </p>
                <div className="font-mono text-[0.72rem] text-[#64748b]">
                  SELECT PICKUP DATES (OCTOBER)
                </div>
                <div className="my-3 grid grid-cols-7 gap-1.5">
                  {PICKUP_DAYS.map((day) => {
                    const isBusy = day === 13 || day === 14;
                    const isSel = selectedDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        disabled={isBusy}
                        onClick={() => toggleDay(day)}
                        className={`flex aspect-square items-center justify-center rounded-[10px] border font-mono text-[0.8rem] ${
                          isBusy
                            ? "cursor-not-allowed border-[#e5e0d5] bg-[#f1f5f9] text-[#94a3b8] line-through"
                            : isSel
                            ? "border-[#047857] bg-[#047857] font-semibold text-white"
                            : "border-[#e5e0d5] bg-[#f6f3ec] text-[#0f172a]"
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </div>

              {isSignedIn ? (
                <button
                  type="button"
                  onClick={() => setShowMap(true)}
                  className="w-full rounded-[14px] bg-[#047857] py-3.5 text-[0.96rem] font-semibold text-white transition-colors hover:bg-[#065f46]"
                >
                  Book This Tool
                </button>
              ) : hasClerk ? (
                <SignUpButton
                  mode="modal"
                  forceRedirectUrl="/dashboard"
                  fallbackRedirectUrl="/dashboard"
                >
                  <button
                    type="button"
                    className="w-full rounded-[14px] bg-[#047857] py-3.5 text-[0.96rem] font-semibold text-white transition-colors hover:bg-[#065f46]"
                  >
                    Sign up to book
                  </button>
                </SignUpButton>
              ) : (
                <Link
                  href="/dashboard"
                  className="block w-full rounded-[14px] bg-[#047857] py-3.5 text-center text-[0.96rem] font-semibold text-white transition-colors hover:bg-[#065f46]"
                >
                  Sign up to book
                </Link>
              )}
            </div>
          </section>

          {tools &&
            tools.some(
              (t) =>
                t.category === selectedTool.category &&
                t._id !== selectedTool._id
            ) && (
              <section>
                <h3 className="mb-4 font-serif text-[1.5rem] text-[#0f172a]">
                  Similar in {CATEGORY_LABELS[selectedTool.category]}
                </h3>
                <div className="columns-2 gap-3 sm:columns-3 sm:gap-4 lg:columns-4 xl:columns-5">
                  {tools
                    .filter(
                      (t) =>
                        t.category === selectedTool.category &&
                        t._id !== selectedTool._id
                    )
                    .map((item, idx) => (
                      <article
                        key={item._id}
                        onClick={() => setSelectedTool(item)}
                        className="group mb-[18px] cursor-pointer break-inside-avoid"
                      >
                        <div
                          className="relative w-full overflow-hidden rounded-[16px] bg-[#e9e4d9]"
                          style={{
                            height: PIN_HEIGHTS[idx % PIN_HEIGHTS.length],
                          }}
                        >
                          <Image
                            src={categoryImage(item.category)}
                            alt={item.name}
                            fill
                            className="object-cover transition-all duration-300 group-hover:scale-[1.03] group-hover:brightness-90"
                          />
                          <span className="absolute right-2.5 top-2.5 -translate-y-1 rounded-full bg-[#047857] px-3.5 py-1.5 text-[0.78rem] font-semibold text-white opacity-0 transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100">
                            Borrow
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 px-1 pt-2">
                          <span className="truncate text-[0.86rem] font-medium text-[#0f172a]">
                            {item.name}
                          </span>
                          <span
                            className="h-[7px] w-[7px] shrink-0 rounded-full bg-[#047857]"
                            title="Available"
                          />
                        </div>
                      </article>
                    ))}
                </div>
              </section>
            )}
        </main>
      ) : (
        /* VIEW 1: TRUE PINTEREST MASONRY */
        <main className="mx-auto max-w-[1480px] px-6 pb-16 pt-5">
          {filteredTools === undefined ? (
            <div className="columns-2 gap-4 sm:columns-3 lg:columns-4 xl:columns-5">
              {[1, 2, 3, 4, 5].map((n) => (
                <div
                  key={n}
                  className="mb-4 h-56 animate-pulse break-inside-avoid rounded-[16px] bg-[#e9e4d9]"
                />
              ))}
            </div>
          ) : filteredTools.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-[#e5e0d5] bg-[#fcfbf7] p-10 text-center">
              <p className="text-sm font-medium text-[#0f172a]">
                {tools && tools.length === 0
                  ? "No tools are available right now."
                  : "No tools match your search or category filter."}
              </p>
              <p className="mt-1 text-sm text-[#475569]">
                Try clearing your search or choosing another Category.
              </p>
            </div>
          ) : (
            <section
              role="list"
              className="columns-2 gap-3 sm:columns-3 sm:gap-4 lg:columns-4 xl:columns-5"
            >
              {filteredTools.map((tool, idx) => (
                <article
                  key={tool._id}
                  role="listitem"
                  onClick={() => setSelectedTool(tool)}
                  className="group mb-[18px] cursor-pointer break-inside-avoid"
                >
                  <div
                    className="relative w-full overflow-hidden rounded-[16px] bg-[#e9e4d9]"
                    style={{ height: PIN_HEIGHTS[idx % PIN_HEIGHTS.length] }}
                  >
                    <Image
                      src={categoryImage(tool.category)}
                      alt={tool.name}
                      fill
                      className="object-cover transition-all duration-300 group-hover:scale-[1.03] group-hover:brightness-90"
                    />
                    <span className="absolute right-2.5 top-2.5 -translate-y-1 rounded-full bg-[#047857] px-3.5 py-1.5 text-[0.78rem] font-semibold text-white opacity-0 transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100">
                      Borrow
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 px-1 pt-2">
                    <span className="truncate text-[0.86rem] font-medium text-[#0f172a]">
                      {tool.name}
                    </span>
                    <span className="sr-only">
                      {CATEGORY_LABELS[tool.category]}
                    </span>
                    <span
                      className="h-[7px] w-[7px] shrink-0 rounded-full bg-[#047857]"
                      title="Available"
                    />
                  </div>
                </article>
              ))}
            </section>
          )}
        </main>
      )}
    </div>
  );
}

function LivePublicBoard() {
  const { isSignedIn } = useAuth();
  const tools = useQuery(api.tools.listPublic, {}) as
    | PublicToolItem[]
    | undefined;

  return (
    <PublicBoardContent
      tools={tools}
      isSignedIn={Boolean(isSignedIn)}
      isOffline={false}
      hasClerk={true}
    />
  );
}

export function PublicBoard() {
  const hasClerk = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
  const hasConvex = Boolean(process.env.NEXT_PUBLIC_CONVEX_URL);

  if (!hasClerk || !hasConvex) {
    return (
      <PublicBoardContent
        tools={[]}
        isSignedIn={false}
        isOffline={true}
        hasClerk={hasClerk}
      />
    );
  }

  return <LivePublicBoard />;
}
