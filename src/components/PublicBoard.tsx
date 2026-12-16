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
      className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-800"
    >
      Go to Dashboard
    </Link>
  ) : hasClerk ? (
    <SignInButton mode="modal">
      <button
        type="button"
        className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-800"
      >
        Sign in to lend or borrow
      </button>
    </SignInButton>
  ) : (
    <Link
      href="/dashboard"
      className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-800"
    >
      Sign in to lend or borrow
    </Link>
  );

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <div className="flex flex-col gap-4 border-b border-stone-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-emerald-700">
            Neighborhood Catalog
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
            Public Board
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Available tools ready to borrow. Zero neighbor contact info shown
            publicly.
          </p>
        </div>
        <div className="shrink-0">{cta}</div>
      </div>

      <section className="pt-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex-1 sm:max-w-xs">
              <label htmlFor="board-search" className="sr-only">
                Search tools by name
              </label>
              <input
                id="board-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tools by name..."
                className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
              />
            </div>
            <div className="sm:w-48">
              <label htmlFor="board-category" className="sr-only">
                Category
              </label>
              <select
                id="board-category"
                aria-label="Category"
                value={selectedCategory}
                onChange={(e) =>
                  setSelectedCategory(e.target.value as Category | "all")
                }
                className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-1 focus:ring-emerald-700"
              >
                <option value="all">All categories</option>
                {CATEGORY_OPTIONS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredTools && (
            <span className="font-mono text-xs tabular-nums text-slate-500">
              {filteredTools.length}{" "}
              {filteredTools.length === 1 ? "tool" : "tools"} ready
            </span>
          )}
        </div>

        {isOffline && (
          <div className="mt-4 rounded-lg border border-stone-200 bg-white p-4 text-sm text-slate-600">
            Offline preview mode: connect Clerk and Convex in{" "}
            <code className="rounded bg-stone-100 px-1.5 py-0.5 text-xs text-slate-800">
              .env.local
            </code>{" "}
            to load live neighborhood listings.
          </div>
        )}

        {filteredTools === undefined ? (
          <p className="mt-6 text-sm text-slate-500">Loading tools...</p>
        ) : tools && tools.length === 0 ? (
          <div className="mt-6 rounded-lg border border-stone-200 bg-white p-8 text-center">
            <p className="text-sm font-medium text-slate-700">
              No tools are available right now.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Sign in to list the first tool in your neighborhood.
            </p>
          </div>
        ) : filteredTools.length === 0 ? (
          <div className="mt-6 rounded-lg border border-stone-200 bg-white p-8 text-center">
            <p className="text-sm font-medium text-slate-700">
              No tools match your search or category filter.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Try clearing your search or selecting another category.
            </p>
          </div>
        ) : (
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredTools.map((tool) => (
              <li
                key={tool._id}
                className="overflow-hidden rounded-lg border border-stone-200 bg-white"
              >
                <div className="relative aspect-[4/3] w-full border-b border-stone-200 bg-stone-100">
                  <Image
                    src={categoryImage(tool.category)}
                    alt={CATEGORY_LABELS[tool.category]}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="object-cover"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 p-4">
                  <span className="font-medium text-slate-900">
                    {tool.name}
                  </span>
                  <span className="shrink-0 rounded-full border border-stone-200 bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                    {CATEGORY_LABELS[tool.category]}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

function LivePublicBoard() {
  const { isSignedIn } = useAuth();
  const tools = useQuery(api.tools.listPublic) as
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
  const isConfigured =
    Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) &&
    Boolean(process.env.NEXT_PUBLIC_CONVEX_URL);

  if (!isConfigured) {
    return (
      <PublicBoardContent
        tools={[]}
        isSignedIn={false}
        isOffline={true}
        hasClerk={false}
      />
    );
  }

  return <LivePublicBoard />;
}
