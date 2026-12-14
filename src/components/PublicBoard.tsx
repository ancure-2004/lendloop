"use client";

import Link from "next/link";
import { SignInButton, useAuth } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { CATEGORY_LABELS, categoryImage, type Category } from "@/lib/labels";

interface PublicToolItem {
  _id: string;
  name: string;
  category: Category;
}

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
  const navCta = isSignedIn ? (
    <Link
      href="/dashboard"
      className="rounded-md border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-stone-100"
    >
      Dashboard
    </Link>
  ) : hasClerk ? (
    <SignInButton mode="modal">
      <button
        type="button"
        className="rounded-md border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-stone-100"
      >
        Sign in
      </button>
    </SignInButton>
  ) : (
    <Link
      href="/dashboard"
      className="rounded-md border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-stone-100"
    >
      Sign in
    </Link>
  );

  const cta = isSignedIn ? (
    <Link
      href="/dashboard"
      className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-800"
    >
      Go to Dashboard
    </Link>
  ) : hasClerk ? (
    <SignInButton mode="modal">
      <button
        type="button"
        className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-800"
      >
        Sign in to lend or borrow
      </button>
    </SignInButton>
  ) : (
    <Link
      href="/dashboard"
      className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-800"
    >
      Sign in to lend or borrow
    </Link>
  );

  return (
    <div className="min-h-screen bg-stone-50 text-slate-900">
      <header className="sticky top-0 z-10 border-b border-stone-200 bg-stone-50/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link
            href="/"
            className="text-lg font-semibold tracking-tight text-slate-900"
          >
            <h1>LendLoop</h1>
          </Link>
          <div className="flex items-center gap-3">{navCta}</div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-10">
        <section className="grid items-center gap-8 border-b border-stone-200 pb-10 md:grid-cols-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-emerald-700">
              Neighborhood Tool Library
            </p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
              Borrow what you need. Lend what you don&apos;t.
            </h2>
            <p className="mt-3 text-base text-slate-600">
              Share tools with neighbors on exact dates, without buying what
              you only use once a year.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-4">{cta}</div>
            <p className="mt-4 text-xs text-slate-500">
              Privacy-first: zero neighbor contact info shown publicly.
            </p>
          </div>
          <div className="overflow-hidden rounded-lg border border-stone-200 bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/assets/hero-workshop.png"
              alt="Neighborhood workshop tool shelf"
              className="aspect-video w-full object-cover"
            />
          </div>
        </section>

        <section className="grid gap-4 border-b border-stone-200 py-8 sm:grid-cols-3">
          <div className="rounded-lg border border-stone-200 bg-white p-4">
            <p className="text-xs font-medium text-emerald-700">Step 1</p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              Browse available tools
            </p>
            <p className="mt-1 text-xs text-slate-600">
              See what neighbors have ready to lend nearby.
            </p>
          </div>
          <div className="rounded-lg border border-stone-200 bg-white p-4">
            <p className="text-xs font-medium text-emerald-700">Step 2</p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              Request exact dates
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Pick start and end dates that fit your project.
            </p>
          </div>
          <div className="rounded-lg border border-stone-200 bg-white p-4">
            <p className="text-xs font-medium text-emerald-700">Step 3</p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              Borrow and return
            </p>
            <p className="mt-1 text-xs text-slate-600">
              Zero double-booking with atomic schedule checks.
            </p>
          </div>
        </section>

        <section className="pt-8">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-slate-900">
              Available Tools
            </h2>
            {tools && tools.length > 0 && (
              <span className="text-xs text-slate-500">
                {tools.length} {tools.length === 1 ? "tool" : "tools"} ready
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

          {tools === undefined ? (
            <p className="mt-4 text-sm text-slate-500">Loading tools...</p>
          ) : tools.length === 0 ? (
            <div className="mt-4 rounded-lg border border-stone-200 bg-white p-8 text-center">
              <p className="text-sm font-medium text-slate-700">
                No tools are available right now.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Sign in to list the first tool in your neighborhood.
              </p>
            </div>
          ) : (
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {tools.map((tool) => (
                <li
                  key={tool._id}
                  className="overflow-hidden rounded-lg border border-stone-200 bg-white"
                >
                  <div className="aspect-[4/3] w-full border-b border-stone-200 bg-stone-100">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={categoryImage(tool.category)}
                      alt={CATEGORY_LABELS[tool.category]}
                      className="h-full w-full object-cover"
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
    </div>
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
