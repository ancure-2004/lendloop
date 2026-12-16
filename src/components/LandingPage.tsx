"use client";

import { useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { SignInButton, useAuth } from "@clerk/nextjs";
import { useQuery } from "convex/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { api } from "../../convex/_generated/api";
import { CATEGORY_LABELS, categoryImage, type Category } from "@/lib/labels";
import { SiteNavbar } from "./SiteNavbar";

interface PublicToolItem {
  _id: string;
  name: string;
  category: Category;
}

const FEATURED_CATEGORIES: Category[] = [
  "power_tools",
  "garden",
  "kitchen",
  "camping",
  "automotive",
  "electronics",
];

const LIFECYCLE_STEPS = [
  {
    step: "01",
    title: "Browse",
    description:
      "Explore available Tool Listings on the Public Board by Category with zero neighbor contact details exposed.",
  },
  {
    step: "02",
    title: "Request exact dates",
    description:
      "Sign in as a Member to submit a Loan request for the exact date range you need.",
  },
  {
    step: "03",
    title: "Borrow & return",
    description:
      "Every approval runs an atomic Overlap Check so no two Loans ever double-book the same tool.",
  },
];

const NEIGHBORHOOD_STATS = [
  {
    value: "13 min",
    label: "Average lifetime use of a household power drill",
  },
  {
    value: "0 PII",
    label: "Neighbor names or contacts shown on the Public Board",
  },
  {
    value: "100%",
    label: "Atomic Overlap Check on every approved Loan",
  },
];

function PrimaryCta({
  isSignedIn,
  hasClerk,
  label = "Sign in to lend or borrow",
}: {
  isSignedIn: boolean;
  hasClerk: boolean;
  label?: string;
}) {
  if (isSignedIn) {
    return (
      <Link
        href="/dashboard"
        className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-emerald-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-800"
      >
        Go to Dashboard
      </Link>
    );
  }

  if (hasClerk) {
    return (
      <SignInButton mode="modal">
        <button
          type="button"
          className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-emerald-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-800"
        >
          {label}
        </button>
      </SignInButton>
    );
  }

  return (
    <Link
      href="/dashboard"
      className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-emerald-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-800"
    >
      {label}
    </Link>
  );
}

function LandingPageContent({
  tools,
  isSignedIn,
  hasClerk,
}: {
  tools: PublicToolItem[] | undefined;
  isSignedIn: boolean;
  hasClerk: boolean;
}) {
  const rootRef = useRef<HTMLDivElement>(null);

  const categoryCounts = useMemo(() => {
    const counts: Record<Category, number> = {
      power_tools: 0,
      garden: 0,
      kitchen: 0,
      camping: 0,
      automotive: 0,
      electronics: 0,
      other: 0,
    };
    if (!tools) return counts;
    for (const tool of tools) {
      if (tool.category in counts) {
        counts[tool.category] += 1;
      }
    }
    return counts;
  }, [tools]);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();

    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const heroImage = rootRef.current?.querySelector("[data-hero-parallax]");
      if (heroImage) {
        gsap.to(heroImage, {
          yPercent: 10,
          ease: "none",
          scrollTrigger: {
            trigger: heroImage,
            start: "top bottom",
            end: "bottom top",
            scrub: true,
          },
        });
      }

      const lifecycleCards = rootRef.current?.querySelectorAll(
        "[data-lifecycle-step]"
      );
      if (lifecycleCards && lifecycleCards.length > 0) {
        gsap.fromTo(
          lifecycleCards,
          { opacity: 0, y: 20 },
          {
            opacity: 1,
            y: 0,
            duration: 0.6,
            stagger: 0.15,
            scrollTrigger: {
              trigger: "[data-testid='section-lifecycle']",
              start: "top 80%",
            },
          }
        );
      }
    });

    return () => {
      mm.revert();
    };
  }, []);

  return (
    <div ref={rootRef} className="min-h-screen bg-stone-50 text-slate-900">
      <SiteNavbar />

      <main>
        {/* 1. Warm Editorial Hero */}
        <section className="mx-auto max-w-6xl px-6 py-16 sm:py-24">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="text-xs font-semibold uppercase tracking-widest text-emerald-800">
                Neighborhood Tool Lending
              </p>
              <h1
                className="mt-4 text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl"
                style={{ fontFamily: "var(--font-fraunces), Georgia, serif" }}
              >
                Borrow the right tool from a neighbor, not a warehouse.
              </h1>
              <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                LendLoop connects neighbors to share quality tools with
                date-certain Loans, atomic Overlap Checks, and zero public
                personal details.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <PrimaryCta isSignedIn={isSignedIn} hasClerk={hasClerk} />
                <Link
                  href="/board"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-stone-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-stone-100"
                >
                  Browse Public Board
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-stone-200 bg-stone-100 shadow-sm">
                <Image
                  src="/assets/hero-workshop.png"
                  alt="Warm neighborhood workshop with organized hand and power tools"
                  fill
                  data-hero-parallax
                  className="object-cover"
                  priority
                  sizes="(max-width: 1024px) 100vw, 40vw"
                />
              </div>
            </div>
          </div>
        </section>

        {/* 2. Neighborhood Case Stat Story */}
        <section
          data-testid="section-stats"
          className="border-y border-stone-200 bg-white py-14"
        >
          <div className="mx-auto max-w-6xl px-6">
            <div className="grid gap-8 sm:grid-cols-3">
              {NEIGHBORHOOD_STATS.map((stat) => (
                <div key={stat.label} className="border-l-2 border-emerald-700 pl-5">
                  <p
                    className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl"
                    style={{ fontFamily: "var(--font-fraunces), Georgia, serif" }}
                  >
                    {stat.value}
                  </p>
                  <p className="mt-2 text-sm text-slate-600">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3. GSAP ScrollTrigger Loan Lifecycle Walkthrough */}
        <section
          data-testid="section-lifecycle"
          className="mx-auto max-w-6xl px-6 py-20"
        >
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-800">
              How a Loan Works
            </p>
            <h2
              className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl"
              style={{ fontFamily: "var(--font-fraunces), Georgia, serif" }}
            >
              Three quiet steps from shelf to project and back.
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {LIFECYCLE_STEPS.map((item) => (
              <div
                key={item.step}
                data-lifecycle-step
                className="rounded-xl border border-stone-200 bg-white p-6"
              >
                <span className="font-mono text-xs font-semibold text-emerald-800">
                  STEP {item.step}
                </span>
                <h3 className="mt-3 text-lg font-semibold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 4. Zero-PII Categories on the Shelf */}
        <section
          data-testid="section-categories"
          className="border-t border-stone-200 bg-stone-100/70 py-20"
        >
          <div className="mx-auto max-w-6xl px-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-emerald-800">
                  Categories on the Shelf
                </p>
                <h2
                  className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl"
                  style={{ fontFamily: "var(--font-fraunces), Georgia, serif" }}
                >
                  Live availability, zero Member PII.
                </h2>
              </div>
              <Link
                href="/board"
                className="text-sm font-medium text-emerald-800 underline-offset-4 hover:underline"
              >
                View full Public Board &rarr;
              </Link>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURED_CATEGORIES.map((category) => {
                const count = categoryCounts[category];
                return (
                  <Link
                    key={category}
                    href="/board"
                    className="group overflow-hidden rounded-xl border border-stone-200 bg-white transition-shadow hover:shadow-md"
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-stone-100">
                      <Image
                        src={categoryImage(category)}
                        alt={CATEGORY_LABELS[category]}
                        fill
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      />
                    </div>
                    <div className="flex items-center justify-between p-4">
                      <span className="font-medium text-slate-900">
                        {CATEGORY_LABELS[category]}
                      </span>
                      <span className="font-mono text-xs tabular-nums text-emerald-800">
                        {count} available
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        {/* 5. Deep Forest-Slate Trust & Architecture Contrast Band */}
        <section
          data-testid="section-trust"
          className="bg-emerald-950 py-20 text-stone-100"
        >
          <div className="mx-auto max-w-6xl px-6">
            <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-emerald-300">
                  Trust &amp; Architecture
                </p>
                <h2
                  className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl"
                  style={{ fontFamily: "var(--font-fraunces), Georgia, serif" }}
                >
                  Built for neighbor privacy and conflict-free Loans.
                </h2>
                <p className="mt-4 text-base leading-relaxed text-emerald-100/80">
                  The Public Board exposes only tool names and Categories.
                  Member identities stay behind authenticated sessions, and
                  every Loan approval executes an atomic Overlap Check.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-emerald-800/80 bg-emerald-900/40 p-5">
                  <h3 className="text-sm font-semibold text-white">
                    Zero-PII Public Board
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-emerald-100/80">
                    Unauthenticated visitors never see Lender names, emails, or
                    street addresses.
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-800/80 bg-emerald-900/40 p-5">
                  <h3 className="text-sm font-semibold text-white">
                    Atomic Overlap Check
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-emerald-100/80">
                    Transactional date-range validation prevents double-booking
                    when two Borrowers request the same dates.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Closing CTA */}
        <section className="mx-auto max-w-6xl px-6 py-20 text-center">
          <h2
            className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl"
            style={{ fontFamily: "var(--font-fraunces), Georgia, serif" }}
          >
            Ready to share a shelf with your block?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-slate-600 sm:text-base">
            Sign in to list a tool or request a Loan, or browse what is
            available right now.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <PrimaryCta isSignedIn={isSignedIn} hasClerk={hasClerk} />
            <Link
              href="/board"
              className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-stone-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-stone-100"
            >
              Browse Public Board
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-stone-200 bg-white py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 text-xs text-slate-500 sm:flex-row">
          <span>LendLoop &mdash; Neighborhood Tool Lending</span>
          <div className="flex items-center gap-6">
            <Link href="/board" className="hover:text-slate-900">
              Public Board
            </Link>
            <Link href="/dashboard" className="hover:text-slate-900">
              Dashboard
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

function LiveLandingPage() {
  const { isSignedIn } = useAuth();
  const tools = useQuery(api.tools.listPublic) as
    | PublicToolItem[]
    | undefined;

  return (
    <LandingPageContent
      tools={tools}
      isSignedIn={Boolean(isSignedIn)}
      hasClerk={true}
    />
  );
}

export function LandingPage() {
  const isConfigured =
    Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) &&
    Boolean(process.env.NEXT_PUBLIC_CONVEX_URL);

  if (!isConfigured) {
    return (
      <LandingPageContent tools={[]} isSignedIn={false} hasClerk={false} />
    );
  }

  return <LiveLandingPage />;
}
