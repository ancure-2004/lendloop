"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { SignInButton, useAuth } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { CATEGORY_LABELS, categoryImage, type Category } from "@/lib/labels";

interface PublicToolItem {
  _id: string;
  name: string;
  category: Category;
}

const CATEGORY_OPTIONS = Object.entries(CATEGORY_LABELS) as [Category, string][];
const PIN_HEIGHTS = [180, 290, 220, 330, 195, 260];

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
  const [selectedTool, setSelectedTool] = useState<PublicToolItem | null>(null);
  const [showMap, setShowMap] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);

  const filteredTools = useMemo(() => {
    if (!tools) return undefined;
    const normalizedQuery = searchQuery.trim().toLowerCase();
    return tools.filter((tool) => {
      const matchesCategory =
        selectedCategory === "all" || tool.category === selectedCategory;
      const matchesQuery =
        normalizedQuery === "" ||
        tool.name.toLowerCase().includes(normalizedQuery);
      return matchesCategory && matchesQuery;
    });
  }, [tools, selectedCategory, searchQuery]);

  const cta = isSignedIn ? (
    <Link
      href="/dashboard"
      className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-emerald-700 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-800"
    >
      Go to Dashboard
    </Link>
  ) : hasClerk ? (
    <SignInButton mode="modal">
      <button
        type="button"
        className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-emerald-700 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-800"
      >
        Sign in to lend or borrow
      </button>
    </SignInButton>
  ) : (
    <Link
      href="/dashboard"
      className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-emerald-700 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-800"
    >
      Sign in to lend or borrow
    </Link>
  );

  if (selectedTool && showMap) {
    return (
      <main className="relative flex min-h-[calc(100vh-72px)] items-center overflow-hidden bg-[#efece4]">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#f6f3ec] via-[#f6f3ec]/90 to-transparent" />
        <div className="relative z-10 max-w-lg px-8 py-12">
          <span className="font-mono text-xs text-emerald-700">
            PICKUP ROUTE · OVERPASS READY
          </span>
          <h1 className="mt-2 font-serif text-4xl text-slate-900 sm:text-5xl">
            Pickup ready on your block.
          </h1>
          <p className="mt-3 text-sm text-slate-600">
            {selectedTool.name} ({CATEGORY_LABELS[selectedTool.category]}).
            Sign in to confirm exact dates and unlock neighbor handover details.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {cta}
            <button
              type="button"
              onClick={() => {
                setShowMap(false);
                setSelectedTool(null);
              }}
              className="inline-flex min-h-[44px] items-center rounded-full border border-stone-300 bg-white px-5 py-2 text-sm font-medium text-slate-800"
            >
              Back to Board
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (selectedTool) {
    const similar = (tools ?? []).filter(
      (t) => t.category === selectedTool.category && t._id !== selectedTool._id
    );
    return (
      <main className="mx-auto max-w-6xl px-6 py-8">
        <div className="grid gap-8 rounded-3xl border border-stone-200 bg-[#fcfbf7] p-6 lg:grid-cols-[1.4fr_1fr]">
          <div className="relative min-h-[340px] overflow-hidden rounded-2xl bg-stone-100">
            <button
              type="button"
              onClick={() => setSelectedTool(null)}
              aria-label="Back to Public Board"
              className="absolute left-3.5 top-3.5 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow-md backdrop-blur-sm hover:bg-white"
            >
              ←
            </button>
            <Image
              src={categoryImage(selectedTool.category)}
              alt={selectedTool.name}
              fill
              className="object-cover"
            />
          </div>
          <div className="flex flex-col justify-between gap-6">
            <div>
              <span className="font-mono text-xs uppercase text-slate-500">
                {CATEGORY_LABELS[selectedTool.category]}
              </span>
              <h1 className="mt-2 font-serif text-3xl text-slate-900">
                {selectedTool.name}
              </h1>
              <p className="mt-3 text-sm text-slate-600">
                Neighbor identity stays private until your booking is approved.
              </p>
            </div>
            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => setShowMap(true)}
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                Preview Pickup Map
              </button>
              {cta}
            </div>
          </div>
        </div>

        {similar.length > 0 && (
          <section className="mt-10">
            <h2 className="mb-4 font-serif text-2xl text-slate-900">
              Similar in {CATEGORY_LABELS[selectedTool.category]}
            </h2>
            <div className="columns-2 gap-4 sm:columns-3 lg:columns-4">
              {similar.map((item, idx) => (
                <button
                  key={item._id}
                  type="button"
                  onClick={() => setSelectedTool(item)}
                  className="mb-4 block w-full break-inside-avoid text-left"
                >
                  <div
                    className="relative w-full overflow-hidden rounded-2xl bg-stone-100"
                    style={{ height: PIN_HEIGHTS[idx % PIN_HEIGHTS.length] }}
                  >
                    <Image
                      src={categoryImage(item.category)}
                      alt={item.name}
                      fill
                      className="object-cover"
                    />
                  </div>
                  <div className="mt-2 text-sm font-medium text-slate-900">
                    {item.name}
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex flex-col gap-4 border-b border-stone-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-emerald-700">
            Neighborhood Catalog
          </p>
          <h1 className="mt-1 font-serif text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Public Board
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Browse available tools in your neighborhood. No personal details are
            shown here.
          </p>
        </div>
        {cta}
      </div>

      {isOffline && (
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Offline preview: Convex is not configured, so live Public Board
          listings cannot load.
        </div>
      )}

      <div className="relative mt-6 flex items-center gap-3">
        <div className="flex flex-1 items-center gap-2 rounded-full border border-stone-300 bg-[#fcfbf7] px-4 py-1.5">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tools by name..."
            aria-label="Search tools"
            className="min-h-[38px] w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setFilterOpen((o) => !o)}
            className={`min-h-[36px] shrink-0 rounded-full px-4 text-xs font-medium transition-colors ${
              selectedCategory !== "all"
                ? "bg-slate-900 text-white"
                : "border border-stone-200 bg-[#f6f3ec] text-slate-800 hover:bg-stone-200"
            }`}
          >
            Filter ▾
          </button>
        </div>

        {filterOpen && (
          <div
            role="group"
            aria-label="Category filter"
            className="absolute right-0 top-14 z-30 flex w-72 flex-wrap gap-2 rounded-2xl border border-stone-200 bg-[#fcfbf7] p-4 shadow-xl"
          >
            <button
              type="button"
              onClick={() => {
                setSelectedCategory("all");
                setFilterOpen(false);
              }}
              className={`min-h-[36px] rounded-full px-3 text-xs font-medium ${
                selectedCategory === "all"
                  ? "bg-slate-900 text-white"
                  : "border border-stone-200 bg-white text-slate-700"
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
                }}
                className={`min-h-[36px] rounded-full px-3 text-xs font-medium ${
                  selectedCategory === cat
                    ? "bg-slate-900 text-white"
                    : "border border-stone-200 bg-white text-slate-700"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        <select
          aria-label="Category"
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value as Category | "all")}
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

      {filteredTools === undefined ? (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-56 animate-pulse rounded-2xl border border-stone-200 bg-stone-100"
            />
          ))}
        </div>
      ) : filteredTools.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-stone-200 bg-[#fcfbf7] p-10 text-center">
          <p className="text-sm font-medium text-slate-900">
            {tools && tools.length === 0
              ? "No tools are available right now."
              : "No tools match your search or category filter."}
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Try clearing your search or choosing another Category.
          </p>
        </div>
      ) : (
        <div role="list" className="mt-8 columns-2 gap-4 sm:columns-3 lg:columns-4">
          {filteredTools.map((tool, idx) => (
            <article
              key={tool._id}
              role="listitem"
              onClick={() => setSelectedTool(tool)}
              className="group mb-4 cursor-pointer break-inside-avoid"
            >
              <div
                className="relative w-full overflow-hidden rounded-2xl bg-stone-100"
                style={{ height: PIN_HEIGHTS[idx % PIN_HEIGHTS.length] }}
              >
                <Image
                  src={categoryImage(tool.category)}
                  alt={tool.name}
                  fill
                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 px-1">
                <h2 className="truncate text-sm font-medium text-slate-900">
                  {tool.name}
                </h2>
                <span className="shrink-0 font-mono text-[11px] text-emerald-700">
                  {CATEGORY_LABELS[tool.category]}
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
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
