"use client";

import { SignInButton, useAuth } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import Link from "next/link";
import { api } from "../../convex/_generated/api";
import { CATEGORY_LABELS, type Category } from "../lib/labels";

interface PublicToolRow {
  _id: string;
  name: string;
  category: Category;
}

interface PublicBoardViewProps {
  tools: PublicToolRow[] | undefined;
  isSignedIn: boolean;
  isConfigured: boolean;
}

function PublicBoardView({
  tools,
  isSignedIn,
  isConfigured,
}: PublicBoardViewProps) {
  return (
    <div className="min-h-screen bg-stone-50 text-slate-900">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-4xl flex-col gap-4 px-6 py-8 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-slate-900">
              LendLoop
            </h1>
            <p className="mt-1 text-base text-slate-600">
              Borrow what you need. Lend what you don&apos;t.
            </p>
          </div>

          <div className="shrink-0">
            {isSignedIn ? (
              <Link
                href="/dashboard"
                className="inline-flex items-center justify-center rounded-md bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              >
                Go to Dashboard
              </Link>
            ) : isConfigured ? (
              <SignInButton mode="modal">
                <button
                  type="button"
                  className="inline-flex items-center justify-center rounded-md bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                >
                  Sign in to lend or borrow
                </button>
              </SignInButton>
            ) : (
              <button
                type="button"
                disabled
                className="inline-flex cursor-not-allowed items-center justify-center rounded-md bg-emerald-700/60 px-4 py-2.5 text-sm font-medium text-white"
              >
                Sign in to lend or borrow
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-8">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="text-sm font-medium tracking-wide text-slate-500 uppercase">
            Available Tools
          </h2>
          {tools !== undefined && (
            <span className="text-sm text-slate-500 tabular-nums">
              {tools.length} {tools.length === 1 ? "tool" : "tools"}
            </span>
          )}
        </div>

        {tools === undefined ? (
          <div className="rounded-lg border border-stone-200 bg-white px-6 py-10 text-center text-sm text-slate-500">
            Loading available tools...
          </div>
        ) : tools.length === 0 ? (
          <div className="rounded-lg border border-stone-200 bg-white px-6 py-10 text-center">
            <p className="text-sm font-medium text-slate-900">
              No tools are available right now.
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Check back soon or sign in to list a tool for your neighbors.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-stone-200 overflow-hidden rounded-lg border border-stone-200 bg-white">
            {tools.map((tool) => (
              <li
                key={tool._id}
                className="flex items-center justify-between gap-4 px-5 py-4"
              >
                <span className="font-medium text-slate-900">{tool.name}</span>
                <span className="shrink-0 rounded-md border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-medium text-slate-600">
                  {CATEGORY_LABELS[tool.category] ?? CATEGORY_LABELS.other}
                </span>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}

function ConnectedPublicBoard() {
  const { isSignedIn } = useAuth();
  const tools = useQuery(api.tools.listPublic);

  return (
    <PublicBoardView
      tools={tools}
      isSignedIn={Boolean(isSignedIn)}
      isConfigured={true}
    />
  );
}

export function PublicBoard() {
  const hasProviders = Boolean(
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY &&
      process.env.NEXT_PUBLIC_CONVEX_URL
  );

  if (!hasProviders) {
    return (
      <PublicBoardView tools={[]} isSignedIn={false} isConfigured={false} />
    );
  }

  return <ConnectedPublicBoard />;
}
