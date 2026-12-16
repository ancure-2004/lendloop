"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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

const HERO_TILES: { cat: Category; x: number; y: number; rot: number }[] = [
  { cat: "power_tools", x: -34, y: -26, rot: -8 },
  { cat: "garden", x: 34, y: -24, rot: 7 },
  { cat: "kitchen", x: -38, y: 6, rot: 5 },
  { cat: "camping", x: 38, y: 8, rot: -6 },
  { cat: "automotive", x: -26, y: 31, rot: -4 },
  { cat: "electronics", x: 26, y: 31, rot: 6 },
];

const WALKTHROUGH_STEPS = [
  {
    num: "01 / SPOT IT",
    title: "Browse",
    description:
      "See real tools available on your block without creating an account first. No endless feeds, just what is ready to borrow.",
    bg: "#fcfbf7",
    penColor: "#047857",
  },
  {
    num: "02 / LOCK DATES",
    title: "Request exact dates",
    description:
      "Pick your dates. Never double-booked—already-approved dates are automatically locked out.",
    bg: "#e7f1eb",
    penColor: "#d95d39",
  },
  {
    num: "03 / PICK IT UP",
    title: "Follow the pin down the street",
    description:
      "Once approved, get the exact pickup pin and walking route to your neighbor's door with a handover code.",
    bg: "#f6efe0",
    penColor: "#d97706",
  },
  {
    num: "04 / RETURN",
    title: "Borrow & return",
    description:
      "Once your project is done, mark the loan returned so the next neighbor can book it right away.",
    bg: "#f7ebe6",
    penColor: "#0284c7",
  },
];

const GUITAR_NOTES = [164.81, 196.0, 220.0, 246.94, 293.66, 329.63, 392.0];

function LandingPageContent({
  isSignedIn,
  hasClerk,
  tools,
}: {
  isSignedIn: boolean;
  hasClerk: boolean;
  tools: PublicToolItem[] | undefined;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const [activeStep, setActiveStep] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [hoverImg, setHoverImg] = useState<string | null>(null);
  const [hoverPos, setHoverPos] = useState({ x: 0, y: 0 });

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const cat of FEATURED_CATEGORIES) counts[cat] = 0;
    if (tools) {
      for (const tool of tools) {
        if (tool.category in counts) counts[tool.category] += 1;
      }
    }
    return counts;
  }, [tools]);

  const playPluck = (freq: number) => {
    if (!soundEnabled || typeof window === "undefined") return;
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtxRef.current) audioCtxRef.current = new Ctx();
    const ctx = audioCtxRef.current;
    if (ctx.state === "suspended") void ctx.resume();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.85);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.88);
  };

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();
    if (mm && typeof mm.add === "function") {
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const tileEls = document.querySelectorAll(".hero-tool-tile");
        tileEls.forEach((tile, i) => {
          const s = HERO_TILES[i];
          if (s) {
            gsap.to(tile, {
              x: (s.x / 100) * vw,
              y: (s.y / 100) * vh,
              rotation: s.rot,
              duration: 0.6,
              ease: "power2.out",
            });
          }
        });

        gsap.fromTo(
          ".hero-stagger",
          { y: 20, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.7, stagger: 0.08, ease: "power2.out" }
        );
      });
    }
    return () => {
      if (mm && typeof mm.revert === "function") mm.revert();
    };
  }, []);

  const handleRippleMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--rx", `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty("--ry", `${e.clientY - rect.top}px`);
  };

  const primaryCta = isSignedIn ? (
    <Link
      href="/dashboard"
      onMouseMove={handleRippleMove}
      className="btn-ripple inline-flex min-h-[44px] items-center justify-center rounded-full bg-emerald-700 px-7 py-3 text-sm font-medium text-white transition-colors"
      style={{ "--ripple-bg": "#08241b" } as React.CSSProperties}
    >
      Go to Dashboard
    </Link>
  ) : hasClerk ? (
    <SignInButton mode="modal">
      <button
        type="button"
        onMouseMove={handleRippleMove}
        className="btn-ripple inline-flex min-h-[44px] items-center justify-center rounded-full bg-emerald-700 px-7 py-3 text-sm font-medium text-white transition-colors"
        style={{ "--ripple-bg": "#08241b" } as React.CSSProperties}
      >
        Sign in to lend or borrow
      </button>
    </SignInButton>
  ) : (
    <Link
      href="/dashboard"
      onMouseMove={handleRippleMove}
      className="btn-ripple inline-flex min-h-[44px] items-center justify-center rounded-full bg-emerald-700 px-7 py-3 text-sm font-medium text-white transition-colors"
      style={{ "--ripple-bg": "#08241b" } as React.CSSProperties}
    >
      Sign in to lend or borrow
    </Link>
  );

  return (
    <div ref={rootRef} className="bg-paper-dots min-h-screen text-slate-900">
      <SiteNavbar />

      <button
        type="button"
        onClick={() => {
          const next = !soundEnabled;
          setSoundEnabled(next);
          if (next) playPluck(329.63);
        }}
        className="fixed bottom-5 right-6 z-40 inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-[#fcfbf7]/90 px-3.5 py-2 font-mono text-xs text-slate-900 shadow-lg backdrop-blur-md"
      >
        <span>{soundEnabled ? "🔊" : "🔇"}</span>
        <span>{soundEnabled ? "Sound: On" : "Sound: Off"}</span>
      </button>

      {/* ACT 1: LIVING LOOP HERO WITH 6 FLOATING TOOL TILES */}
      <section className="relative flex min-h-[90vh] items-center justify-center overflow-hidden px-6 py-20">
        <svg
          className="pointer-events-none absolute w-[min(520px,78vw)] opacity-10"
          viewBox="0 0 36 22"
          fill="none"
          stroke="#08241b"
          strokeWidth="5.5"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M4 17C4 9.5 11 5 18 11C25 17 32 12.5 32 5" />
        </svg>

        {HERO_TILES.map((t) => (
          <div
            key={t.cat}
            aria-hidden="true"
            className="hero-tool-tile pointer-events-none absolute hidden h-28 w-28 overflow-hidden rounded-2xl border border-stone-200 bg-[#fcfbf7] p-2 shadow-xl md:block"
          >
            <div className="relative h-full w-full overflow-hidden rounded-xl">
              <Image
                src={categoryImage(t.cat)}
                alt=""
                fill
                className="object-cover"
              />
            </div>
          </div>
        ))}

        <div className="relative z-10 mx-auto max-w-3xl text-center">
          <h1 className="hero-stagger font-serif text-5xl leading-[0.98] tracking-tight text-slate-900 sm:text-7xl">
            Your block already <em className="italic text-[#d95d39]">owns</em>{" "}
            the drill.
          </h1>
          <p className="hero-stagger mx-auto mt-6 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
            Borrow quality tools from neighbors down the street with
            date-certain bookings and zero public personal details.
          </p>
          <div className="hero-stagger mt-8 flex flex-wrap items-center justify-center gap-3">
            {primaryCta}
            <Link
              href="/board"
              className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-stone-300 bg-[#fcfbf7] px-7 py-3 text-sm font-medium text-slate-900 transition-colors hover:bg-[#08241b] hover:text-white"
            >
              Browse Public Board
            </Link>
          </div>
        </div>
      </section>

      {/* ACT 2: STICKY IPHONE WALKTHROUGH + DYNAMIC BG */}
      <section
        data-testid="section-lifecycle"
        className="border-t border-stone-200 py-20 transition-colors duration-500"
        style={{ backgroundColor: WALKTHROUGH_STEPS[activeStep].bg }}
      >
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="max-w-xl font-serif text-3xl leading-tight tracking-tight text-slate-900 sm:text-5xl">
            Four quiet steps from shelf to project and back.
          </h2>

          <div className="mt-14 grid items-start gap-12 lg:grid-cols-2">
            <div className="space-y-12">
              {WALKTHROUGH_STEPS.map((s, idx) => (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => setActiveStep(idx)}
                  onMouseEnter={() => setActiveStep(idx)}
                  className={`block w-full border-l-2 pl-6 text-left transition-opacity ${
                    activeStep === idx
                      ? "border-[#d95d39] opacity-100"
                      : "border-stone-200 opacity-50 hover:opacity-80"
                  }`}
                >
                  <span className="font-mono text-xs text-[#d95d39]">
                    {s.num}
                  </span>
                  <h3 className="mt-2 font-serif text-2xl text-slate-900 underline decoration-2 underline-offset-4" style={{ textDecorationColor: activeStep === idx ? s.penColor : "transparent" }}>
                    {s.title}
                  </h3>
                  <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-600">
                    {s.description}
                  </p>
                </button>
              ))}
            </div>

            <div className="sticky top-28 flex justify-center">
              <div className="relative h-[510px] w-[262px] rounded-[40px] bg-[#161514] p-2.5 shadow-2xl">
                <div className="mx-auto mb-2 h-5 w-20 rounded-full bg-black" />
                <div className="flex h-[460px] flex-col justify-between rounded-[32px] bg-[#f6f3ec] p-4">
                  <div>
                    <span className="font-mono text-[10px] text-slate-500">
                      {WALKTHROUGH_STEPS[activeStep].num}
                    </span>
                    <div className="mt-1 font-serif text-lg text-slate-900">
                      {activeStep === 0 && "On your block"}
                      {activeStep === 1 && "Lock your dates"}
                      {activeStep === 2 && "Oak St · 3 min walk"}
                      {activeStep === 3 && "Back on the shelf"}
                    </div>
                  </div>
                  <div className="relative h-56 overflow-hidden rounded-2xl bg-white">
                    <Image
                      src="/assets/hero-workshop.png"
                      alt="Neighborhood workshop tool"
                      fill
                      className="object-cover"
                    />
                  </div>
                  <div className="rounded-xl bg-emerald-700 py-2.5 text-center text-xs font-medium text-white">
                    {activeStep === 2
                      ? "Handover #LL-492"
                      : "54 Tools Available"}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ACT 3: ARCORD-STYLE CATEGORY INDEX + MUSICAL GUITAR STRINGS */}
      <section
        data-testid="section-categories"
        className="border-t border-stone-200 bg-[#f6f3ec] py-20"
      >
        <div className="mx-auto max-w-6xl px-6">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <h2 className="max-w-lg font-serif text-3xl leading-tight tracking-tight text-slate-900 sm:text-5xl">
              Everything on the neighborhood shelf.
            </h2>
            <Link
              href="/board"
              className="text-sm font-medium text-emerald-800 underline-offset-4 hover:underline"
            >
              Open full Public Board →
            </Link>
          </div>

          <div className="divide-y divide-stone-300 border-y border-stone-300">
            {FEATURED_CATEGORIES.map((cat, idx) => (
              <Link
                key={cat}
                href={`/board?category=${cat}`}
                onMouseEnter={() => {
                  setHoverImg(categoryImage(cat));
                  playPluck(GUITAR_NOTES[idx % GUITAR_NOTES.length]);
                }}
                onMouseMove={(e) =>
                  setHoverPos({ x: e.clientX + 24, y: e.clientY - 24 })
                }
                onMouseLeave={() => setHoverImg(null)}
                className="flex items-center justify-between py-6 transition-all hover:pl-4 hover:text-[#d95d39]"
              >
                <div className="flex items-baseline gap-6">
                  <span className="font-mono text-xs text-slate-500">
                    0{idx + 1}
                  </span>
                  <span className="font-serif text-2xl sm:text-4xl">
                    {CATEGORY_LABELS[cat]}
                  </span>
                </div>
                <span className="font-mono text-xs text-slate-500">
                  {categoryCounts[cat]} available
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {hoverImg && (
        <div
          className="pointer-events-none fixed z-40 hidden h-56 w-48 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl border-2 border-white shadow-2xl lg:block"
          style={{ left: hoverPos.x, top: hoverPos.y }}
        >
          <Image
            src={hoverImg}
            alt="Category preview"
            fill
            className="object-cover"
          />
        </div>
      )}

      {/* ACT 4: TERRACOTTA + DEEP FOREST PRIVACY */}
      <section
        data-testid="section-stats"
        className="bg-[#d95d39] py-16 text-[#fcfbf7]"
      >
        <div className="mx-auto grid max-w-6xl gap-8 px-6 sm:grid-cols-3">
          <div>
            <div className="font-serif text-5xl text-[#e8a838]">13 min</div>
            <p className="mt-2 text-sm text-[#fcfbf7]/90">
              Average lifetime use of a household power drill.
            </p>
          </div>
          <div>
            <div className="font-serif text-5xl text-[#e8a838]">0 PII</div>
            <p className="mt-2 text-sm text-[#fcfbf7]/90">
              Neighbor names or contacts shown on the Public Board.
            </p>
          </div>
          <div>
            <div className="font-serif text-5xl text-[#e8a838]">100%</div>
            <p className="mt-2 text-sm text-[#fcfbf7]/90">
              Date-certain bookings so two neighbors never double-book.
            </p>
          </div>
        </div>
      </section>

      <section
        data-testid="section-trust"
        className="bg-emerald-950 py-20 text-[#f6f3ec]"
      >
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 lg:grid-cols-2">
          <h2 className="font-serif text-4xl leading-tight sm:text-5xl">
            Share the tool.
            <br />
            <em className="italic text-emerald-300">Keep your privacy.</em>
          </h2>
          <div className="space-y-4 text-base text-slate-300">
            <p>
              The Public Board shows tools and categories—never your name,
              email, or street address.
            </p>
            <p>
              Only approved neighbors in an active loan ever coordinate pickup
              details.
            </p>
          </div>
        </div>
      </section>

      {/* ACT 5: MONUMENTAL LENDLOOP FOOTER */}
      <footer className="bg-[#f6f3ec] px-6 pb-8 pt-20 text-center">
        <h2 className="font-serif text-3xl text-slate-900 sm:text-5xl">
          Ready to share a shelf with your block?
        </h2>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {primaryCta}
          <Link
            href="/board"
            className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-stone-300 bg-[#fcfbf7] px-7 py-3 text-sm font-medium text-slate-900 hover:bg-[#08241b] hover:text-white"
          >
            Browse Public Board
          </Link>
        </div>
        <div className="mt-14 select-none overflow-hidden font-serif text-[clamp(3.8rem,15vw,14rem)] font-semibold leading-[0.85] tracking-tighter text-slate-900">
          LENDLOOP
        </div>
      </footer>
    </div>
  );
}

function LiveLandingPage() {
  const { isSignedIn } = useAuth();
  const tools = useQuery(api.tools.listPublic, {}) as
    | PublicToolItem[]
    | undefined;
  return (
    <LandingPageContent
      isSignedIn={Boolean(isSignedIn)}
      hasClerk={true}
      tools={tools}
    />
  );
}

export function LandingPage() {
  const hasClerk = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
  const hasConvex = Boolean(process.env.NEXT_PUBLIC_CONVEX_URL);

  if (!hasClerk || !hasConvex) {
    return (
      <LandingPageContent isSignedIn={false} hasClerk={false} tools={[]} />
    );
  }

  return <LiveLandingPage />;
}
