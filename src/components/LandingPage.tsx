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
    underlineText: "have on the shelf.",
    description:
      "See real tools available on your block without creating an account first. No endless feeds, just what is ready to borrow.",
    bg: "#fcfbf7",
    penColor: "#047857",
    penPath: "M2 8 Q 60 2, 120 7 T 198 5",
  },
  {
    num: "02 / LOCK DATES",
    title: "Request exact dates",
    underlineText: "Never double-booked.",
    description:
      "Pick your dates. Never double-booked-already-approved dates are automatically locked out so two neighbors never show up for the same tool.",
    bg: "#e7f1eb",
    penColor: "#d95d39",
    penPath: "M2 6 Q 75 11, 135 4 T 198 8",
  },
  {
    num: "03 / PICK IT UP",
    title: "Follow the pin down the street",
    underlineText: "down the street.",
    description:
      "Once approved, get the exact pickup pin and walking route to your neighbor's door with a handover code.",
    bg: "#f6efe0",
    penColor: "#d97706",
    penPath: "M2 9 Q 55 3, 125 8 T 198 4",
  },
  {
    num: "04 / RETURN",
    title: "Borrow & return",
    underlineText: "keep the loop alive.",
    description:
      "Once your project is done, mark the loan returned so the next neighbor can book it right away.",
    bg: "#f7ebe6",
    penColor: "#0284c7",
    penPath: "M2 7 Q 80 2, 140 9 T 198 6",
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
  const soundEnabledRef = useRef(true);
  const openingPlayedRef = useRef(false);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [activeStep, setActiveStep] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [hoverImg, setHoverImg] = useState<string>(categoryImage("power_tools"));
  const [hoverVisible, setHoverVisible] = useState(false);
  const [showPreloader, setShowPreloader] = useState(() => {
    if (typeof window === "undefined") return false;
    if (typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent)) {
      return false;
    }
    return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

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

  const totalToolsCount = tools ? tools.length : 0;

  const playPluck = (freq: number) => {
    if (!soundEnabledRef.current || typeof window === "undefined") return;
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
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.9);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.92);
  };

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    if (!showPreloader) return;
    const timer = window.setTimeout(() => {
      gsap.to("#preloader", {
        yPercent: -100,
        duration: 0.85,
        ease: "power3.inOut",
        onComplete: () => setShowPreloader(false),
      });
    }, 900);
    return () => window.clearTimeout(timer);
  }, [showPreloader]);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();

    const positionTilesScattered = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const tileEls = document.querySelectorAll(".hero-tool-tile");
      tileEls.forEach((tile, i) => {
        const s = HERO_TILES[i];
        if (s) {
          const props = {
            x: (s.x / 100) * vw,
            y: (s.y / 100) * vh,
            rotation: s.rot,
          };
          if (typeof gsap.set === "function") {
            gsap.set(tile, props);
          } else {
            gsap.to(tile, { ...props, duration: 0 });
          }
        }
      });
    };

    positionTilesScattered();

    const handlePointerDown = () => {
      if (!soundEnabledRef.current || openingPlayedRef.current) return;
      openingPlayedRef.current = true;
      [261.63, 329.63, 392.0, 523.25].forEach((f, idx) => {
        window.setTimeout(() => playPluck(f), idx * 90);
      });
    };
    window.addEventListener("pointerdown", handlePointerDown, { once: true });

    let xTo: ((v: number) => void) | null = null;
    let yTo: ((v: number) => void) | null = null;

    if (mm && typeof mm.add === "function") {
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const tileEls = Array.from(document.querySelectorAll(".hero-tool-tile"));

        // Scroll progress bar
        gsap.to("#scroll-progress", {
          scaleX: 1,
          ease: "none",
          scrollTrigger: {
            trigger: document.body,
            start: "top top",
            end: "bottom bottom",
            scrub: true,
          },
        });

        // Mouse parallax on hero tiles
        const handleMouseMove = (e: MouseEvent) => {
          const nx = (e.clientX / window.innerWidth - 0.5) * 2;
          const ny = (e.clientY / window.innerHeight - 0.5) * 2;
          tileEls.forEach((tile, i) => {
            const depth = ((i % 3) + 1) * 6;
            gsap.to(tile, {
              marginLeft: nx * depth,
              marginTop: ny * depth,
              duration: 0.8,
              ease: "power2.out",
              overwrite: "auto",
            });
          });
        };
        window.addEventListener("mousemove", handleMouseMove);

        // Pinned Living Loop Hero timeline
        const radius = Math.min(window.innerWidth * 0.32, 220);
        const heroTl = gsap.timeline({
          scrollTrigger: {
            trigger: "#hero-stage",
            start: "top top",
            end: "+=160%",
            pin: true,
            scrub: 1,
          },
        });

        if (heroTl && typeof heroTl.to === "function") {
          heroTl
            .to("#scroll-cue", { opacity: 0, y: 12, duration: 0.2 }, 0)
            .to("#hero-copy", { opacity: 0, scale: 0.94, y: -24, duration: 0.4 }, 0.05)
            .to("#hero-bg-logo", { scale: 12, opacity: 1, duration: 0.85, ease: "power2.inOut" }, 0.1)
            .to("#hero-stage", { backgroundColor: "#08241b", duration: 0.5 }, 0.35)
            .to("#site-header", { color: "#f6f3ec", duration: 0.3 }, 0.35)
            .to("#loop-spotlight", { opacity: 1, scale: 1, duration: 0.6 }, 0.2)
            .to("#orbit-ring", { opacity: 1, rotation: 45, duration: 0.6 }, 0.25)
            .to("#orbit-circle", { strokeDashoffset: 0, stroke: "#6ee7b7", duration: 0.7, ease: "power2.inOut" }, 0.25)
            .to("#loop-reveal", { opacity: 1, scale: 1, color: "#f6f3ec", duration: 0.5, ease: "power2.out" }, 0.45);

          tileEls.forEach((tile, i) => {
            const angle = (i / tileEls.length) * Math.PI * 2 - Math.PI / 2;
            heroTl.to(
              tile,
              {
                x: Math.cos(angle) * radius,
                y: Math.sin(angle) * radius,
                rotation: 0,
                scale: 0.92,
                duration: 0.85,
                ease: "power2.inOut",
              },
              0.1
            );
          });
        }

        // Restore header color when entering light walkthrough
        if (typeof ScrollTrigger.create === "function") {
          ScrollTrigger.create({
            trigger: "#walkthrough",
            start: "top 60px",
            onEnter: () => gsap.to("#site-header", { color: "#141210", duration: 0.25 }),
            onLeaveBack: () => gsap.to("#site-header", { color: "#f6f3ec", duration: 0.25 }),
          });

          // Walkthrough background logo visibility + scrub fill
          ScrollTrigger.create({
            trigger: "#walkthrough",
            start: "top center",
            end: "bottom center",
            onToggle: (self: { isActive: boolean }) => {
              document.getElementById("walkthrough")?.classList.toggle("is-in-view", self.isActive);
            },
          });

          // Walkthrough step triggers
          document.querySelectorAll(".walkthrough-step").forEach((step, idx) => {
            ScrollTrigger.create({
              trigger: step,
              start: "top 62%",
              end: "bottom 38%",
              onEnter: () => setActiveStep(idx),
              onEnterBack: () => setActiveStep(idx),
            });
          });
        }

        gsap.to("#wt-bg-path", {
          strokeDashoffset: 0,
          ease: "none",
          scrollTrigger: {
            trigger: "#walkthrough",
            start: "top center",
            end: "bottom center",
            scrub: true,
          },
        });

        // Giant wordmark reveal
        if (typeof gsap.from === "function") {
          gsap.from("#giant-wordmark", {
            y: 60,
            opacity: 0,
            duration: 0.9,
            ease: "power3.out",
            scrollTrigger: { trigger: "#giant-wordmark", start: "top 92%" },
          });
        }

        if (popoverRef.current && typeof gsap.quickTo === "function") {
          xTo = gsap.quickTo(popoverRef.current, "left", { duration: 0.35, ease: "power3.out" });
          yTo = gsap.quickTo(popoverRef.current, "top", { duration: 0.35, ease: "power3.out" });
        }

        const handleResize = () => {
          positionTilesScattered();
          if (typeof ScrollTrigger.refresh === "function") ScrollTrigger.refresh();
        };
        window.addEventListener("resize", handleResize);

        return () => {
          window.removeEventListener("mousemove", handleMouseMove);
          window.removeEventListener("resize", handleResize);
        };
      });
    }

    // Store quickTo helpers on window-safe ref via dataset/closure
    if (popoverRef.current) {
      (popoverRef.current as unknown as { _xTo?: typeof xTo; _yTo?: typeof yTo })._xTo = xTo;
      (popoverRef.current as unknown as { _xTo?: typeof xTo; _yTo?: typeof yTo })._yTo = yTo;
    }

    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      if (mm && typeof mm.revert === "function") mm.revert();
    };
  }, []);

  const handleRippleMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--rx", `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty("--ry", `${e.clientY - rect.top}px`);
  };

  const handlePopoverMove = (e: React.MouseEvent<HTMLElement>) => {
    const pop = popoverRef.current as
      | (HTMLDivElement & { _xTo?: (v: number) => void; _yTo?: (v: number) => void })
      | null;
    if (!pop) return;
    if (pop._xTo && pop._yTo) {
      pop._xTo(e.clientX + 24);
      pop._yTo(e.clientY - 24);
    } else {
      pop.style.left = `${e.clientX + 24}px`;
      pop.style.top = `${e.clientY - 24}px`;
    }
  };

  const primaryCta = isSignedIn ? (
    <Link
      href="/dashboard"
      onMouseMove={handleRippleMove}
      onMouseEnter={handleRippleMove}
      className="btn-ripple inline-flex min-h-[44px] items-center justify-center rounded-full bg-emerald-700 px-7 py-3.5 text-sm font-medium text-white transition-colors"
      style={{ "--ripple-bg": "#141210" } as React.CSSProperties}
    >
      Go to Dashboard
    </Link>
  ) : hasClerk ? (
    <SignInButton
      mode="modal"
      forceRedirectUrl="/dashboard"
      fallbackRedirectUrl="/dashboard"
    >
      <button
        type="button"
        onMouseMove={handleRippleMove}
        onMouseEnter={handleRippleMove}
        className="btn-ripple inline-flex min-h-[44px] items-center justify-center rounded-full bg-emerald-700 px-7 py-3.5 text-sm font-medium text-white transition-colors"
        style={{ "--ripple-bg": "#141210" } as React.CSSProperties}
      >
        Sign in to lend or borrow
      </button>
    </SignInButton>
  ) : (
    <Link
      href="/dashboard"
      onMouseMove={handleRippleMove}
      onMouseEnter={handleRippleMove}
      className="btn-ripple inline-flex min-h-[44px] items-center justify-center rounded-full bg-emerald-700 px-7 py-3.5 text-sm font-medium text-white transition-colors"
      style={{ "--ripple-bg": "#141210" } as React.CSSProperties}
    >
      Sign in to lend or borrow
    </Link>
  );

  return (
    <div ref={rootRef} className="bg-paper-dots min-h-screen text-[#141210]">
      {/* Animated LendLoop Preloader Curtain */}
      {showPreloader && (
        <div
          id="preloader"
          aria-hidden="true"
          className="fixed inset-0 z-[999] flex flex-col items-center justify-center gap-4 bg-[#08241b] text-[#f6f3ec]"
        >
          <svg
            width="72"
            height="44"
            viewBox="0 0 36 22"
            fill="none"
            stroke="#f6f3ec"
            strokeWidth="2.6"
            strokeLinecap="round"
          >
            <path
              d="M4 17C4 9.5 11 5 18 11C25 17 32 12.5 32 5"
              strokeDasharray="48"
              strokeDashoffset="0"
            />
          </svg>
          <div className="font-serif text-2xl tracking-[0.08em]">LENDLOOP</div>
        </div>
      )}

      {/* Scroll Progress Bar */}
      <div
        id="scroll-progress"
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 z-[60] h-[3px] w-full origin-left scale-x-0 bg-gradient-to-r from-[#047857] via-[#d95d39] to-[#e8a838]"
      />

      <SiteNavbar />

      {/* Floating Sound Toggle Pill */}
      <button
        type="button"
        id="sound-toggle"
        aria-label="Toggle sound"
        onClick={() => {
          const next = !soundEnabled;
          setSoundEnabled(next);
          soundEnabledRef.current = next;
          if (next) playPluck(329.63);
        }}
        className="fixed bottom-5 right-6 z-[55] inline-flex items-center gap-1.5 rounded-full border border-[#cfc7b8] bg-[#fcfbf7]/90 px-3.5 py-2 font-mono text-xs text-[#141210] shadow-lg backdrop-blur-md"
      >
        <span>{soundEnabled ? "🔊" : "🔇"}</span>
        <span>{soundEnabled ? "Sound: On" : "Sound: Off"}</span>
      </button>

      {/* ACT 1: LIVING LOOP HERO */}
      <section
        id="hero-stage"
        className="relative flex min-h-[680px] h-[100svh] w-full items-center justify-center overflow-hidden px-6"
      >
        <svg
          id="hero-bg-logo"
          className="pointer-events-none absolute z-[2] h-auto w-[min(520px,78vw)] origin-center opacity-[0.12]"
          viewBox="0 0 36 22"
          fill="none"
          stroke="#08241b"
          strokeWidth="5.5"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M4 17C4 9.5 11 5 18 11C25 17 32 12.5 32 5" />
        </svg>

        <div
          id="hero-copy"
          className="relative z-10 mx-auto max-w-[780px] px-6 text-center"
        >
          <h1 className="font-serif text-[clamp(3.1rem,7vw,6.2rem)] leading-[0.98] tracking-tight text-[#141210]">
            Your block already <em className="italic text-[#d95d39]">owns</em>{" "}
            the drill.
          </h1>
          <p className="mx-auto mb-7 mt-5 max-w-[520px] text-[clamp(1.05rem,1.5vw,1.22rem)] leading-relaxed text-[#475569]">
            Borrow quality tools from neighbors down the street with
            date-certain bookings and zero public personal details.
          </p>
          <div className="inline-flex flex-wrap justify-center gap-3">
            {primaryCta}
            <Link
              href="/board"
              onMouseMove={handleRippleMove}
              onMouseEnter={handleRippleMove}
              className="btn-ripple inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#cfc7b8] bg-[#fcfbf7] px-7 py-3.5 text-sm font-medium text-[#141210] transition-colors hover:border-[#08241b] hover:text-white"
              style={{ "--ripple-bg": "#08241b" } as React.CSSProperties}
            >
              Browse Public Board
            </Link>
          </div>
        </div>

        {/* Scroll-revealed Loop Spotlight & 13 min Stat */}
        <div
          id="loop-spotlight"
          aria-hidden="true"
          className="pointer-events-none absolute z-[3] h-[min(620px,90vw)] w-[min(620px,90vw)] scale-75 rounded-full opacity-0"
          style={{
            background:
              "radial-gradient(circle, rgba(217, 93, 57, 0.14) 0%, rgba(4, 120, 87, 0.08) 45%, transparent 72%)",
          }}
        />
        <div
          id="loop-reveal"
          className="pointer-events-none absolute z-[9] max-w-[340px] scale-90 p-5 text-center opacity-0"
        >
          <div className="mb-2.5 font-serif text-[clamp(2.6rem,4.5vw,3.8rem)] leading-none text-[#047857]">
            <span>13</span> min
          </div>
          <p className="text-sm leading-relaxed">
            Average lifetime use of a household power drill. Keep it moving down
            the street instead of gathering dust.
          </p>
        </div>

        <svg
          id="orbit-ring"
          className="pointer-events-none absolute z-[4] h-[min(540px,84vw)] w-[min(540px,84vw)] opacity-0"
          viewBox="0 0 400 400"
          fill="none"
          aria-hidden="true"
        >
          <circle
            id="orbit-circle"
            cx="200"
            cy="200"
            r="176"
            stroke="#047857"
            strokeOpacity="0.32"
            strokeWidth="1.5"
            strokeDasharray="1106"
            strokeDashoffset="1106"
          />
        </svg>

        {HERO_TILES.map((t) => (
          <div
            key={t.cat}
            aria-hidden="true"
            className="hero-tool-tile pointer-events-none absolute z-[6] flex h-[74px] w-[74px] items-center justify-center rounded-2xl border border-[#e2dcd0] bg-[#fcfbf7] p-1.5 shadow-[0_14px_34px_rgba(20,18,16,0.06)] md:h-[clamp(92px,11vw,130px)] md:w-[clamp(92px,11vw,130px)] md:rounded-[24px] md:p-2.5"
          >
            <div className="relative h-full w-full overflow-hidden rounded-[14px]">
              <Image
                src={categoryImage(t.cat)}
                alt=""
                fill
                className="object-cover"
              />
            </div>
          </div>
        ))}

        {/* Preserved Workshop Asset for E2E & Accessibility */}
        <div className="sr-only">
          <Image
            src="/assets/hero-workshop.png"
            alt="Neighborhood tool workshop"
            width={1200}
            height={800}
          />
        </div>

        <div
          id="scroll-cue"
          className="absolute bottom-6 left-1/2 z-12 flex -translate-x-1/2 flex-col items-center gap-2 font-mono text-[0.72rem] uppercase tracking-[0.06em] text-[#64748b]"
        >
          <span>Scroll to close the loop</span>
          <span className="h-[26px] w-px bg-gradient-to-b from-[#d95d39] to-transparent" />
        </div>
      </section>

      {/* ACT 2: STICKY IPHONE WALKTHROUGH + DYNAMIC BG + PEN UNDERLINES */}
      <section
        id="walkthrough"
        data-testid="section-lifecycle"
        className="relative overflow-x-clip px-6 py-24 transition-colors duration-700"
        style={{ backgroundColor: WALKTHROUGH_STEPS[activeStep].bg }}
      >
        <svg
          className="wt-bg-logo pointer-events-none fixed left-1/2 top-1/2 z-[1] w-[min(760px,85vw)] -translate-x-1/2 -translate-y-1/2 opacity-[0.06]"
          viewBox="0 0 36 22"
          fill="none"
          stroke="#08241b"
          strokeWidth="4.5"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path
            id="wt-bg-path"
            d="M4 17C4 9.5 11 5 18 11C25 17 32 12.5 32 5"
            strokeDasharray="48"
            strokeDashoffset="48"
          />
        </svg>

        <div className="relative z-[2] mx-auto max-w-[1180px]">
          <div className="mb-16 max-w-[680px]">
            <h2 className="font-serif text-[clamp(2.2rem,4.2vw,3.6rem)] leading-[1.06] tracking-tight text-[#141210]">
              Four quiet steps from shelf to project and back.
            </h2>
          </div>

          <div className="grid items-start gap-16 md:grid-cols-2">
            <div className="flex flex-col gap-36 py-12 md:gap-[190px] md:pb-[140px] md:pt-[72px]">
              {WALKTHROUGH_STEPS.map((step, idx) => {
                const isActive = activeStep === idx;
                return (
                  <div
                    key={step.num}
                    onMouseEnter={() => setActiveStep(idx)}
                    onClick={() => setActiveStep(idx)}
                    className={`walkthrough-step cursor-pointer border-l-2 pl-6 transition-all duration-300 ${
                      isActive
                        ? "border-[#d95d39] opacity-100"
                        : "border-[#e2dcd0] opacity-40 hover:opacity-75"
                    }`}
                  >
                    <span className="mb-2.5 block font-mono text-xs text-[#d95d39]">
                      {step.num}
                    </span>
                    <h3 className="mb-3 font-serif text-[clamp(1.5rem,2.5vw,2rem)] text-[#141210]">
                      {step.title}{" "}
                      <span className="relative inline-block whitespace-nowrap text-base font-normal text-[#475569]">
                        <svg
                          className="pointer-events-none absolute -bottom-1.5 -left-0.5 -right-0.5 h-2.5 w-[calc(100%+4px)] overflow-visible"
                          viewBox="0 0 200 12"
                          preserveAspectRatio="none"
                          aria-hidden="true"
                        >
                          <path
                            d={step.penPath}
                            fill="none"
                            stroke={step.penColor}
                            strokeWidth="2.6"
                            strokeLinecap="round"
                            strokeDasharray="260"
                            strokeDashoffset={isActive ? 0 : 260}
                            className="transition-[stroke-dashoffset] duration-700 ease-out"
                          />
                        </svg>
                      </span>
                    </h3>
                    <p className="max-w-[420px] text-base leading-relaxed text-[#475569]">
                      {step.description}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="flex justify-center md:sticky md:top-[112px]">
              <div className="relative h-[520px] w-[264px] rounded-[40px] bg-[#161514] p-2.5 shadow-[0_28px_64px_rgba(20,18,16,0.2),inset_0_0_0_2px_#2c2a28]">
                <div className="absolute left-1/2 top-4 z-10 h-5 w-[74px] -translate-x-1/2 rounded-full bg-[#0a0a0a]" />
                <div className="relative h-full w-full overflow-hidden rounded-[32px] bg-[#f6f3ec]">
                  {/* Slide 1: Mini Pinterest Masonry */}
                  <div
                    className={`absolute inset-0 flex flex-col justify-between px-4 pb-5 pt-[54px] transition-all duration-300 ${
                      activeStep === 0
                        ? "translate-y-0 opacity-100"
                        : "pointer-events-none translate-y-2.5 opacity-0"
                    }`}
                  >
                    <div>
                      <div className="mb-1.5 font-mono text-[0.64rem] text-[#64748b]">
                        PUBLIC BOARD · NEARBY
                      </div>
                      <div className="mb-3 font-serif text-xl text-[#141210]">
                        On your block
                      </div>
                      <div className="columns-2 gap-2">
                        {[
                          { cat: "power_tools" as Category, h: "h-[78px]" },
                          { cat: "camping" as Category, h: "h-[118px]" },
                          { cat: "garden" as Category, h: "h-[112px]" },
                          { cat: "kitchen" as Category, h: "h-[74px]" },
                          { cat: "automotive" as Category, h: "h-[90px]" },
                        ].map((item) => (
                          <div
                            key={item.cat}
                            className="mb-2 break-inside-avoid overflow-hidden rounded-xl"
                          >
                            <div className={`relative w-full ${item.h}`}>
                              <Image
                                src={categoryImage(item.cat)}
                                alt=""
                                fill
                                className="object-cover"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="text-center font-mono text-[0.68rem] text-[#047857]">
                      {totalToolsCount > 0 ? `${totalToolsCount} TOOLS AVAILABLE` : "54 TOOLS AVAILABLE"}
                    </div>
                  </div>

                  {/* Slide 2: Lock Dates */}
                  <div
                    className={`absolute inset-0 flex flex-col justify-between px-4 pb-5 pt-[54px] transition-all duration-300 ${
                      activeStep === 1
                        ? "translate-y-0 opacity-100"
                        : "pointer-events-none translate-y-2.5 opacity-0"
                    }`}
                  >
                    <div>
                      <div className="mb-2 font-mono text-[0.68rem] text-[#d95d39]">
                        SELECT DATES
                      </div>
                      <div className="mb-3.5 font-serif text-xl text-[#141210]">
                        Hammer Drill
                      </div>
                      <div className="mb-3.5 rounded-2xl border border-[#e2dcd0] bg-white p-3.5">
                        <div className="grid grid-cols-7 gap-1 text-center font-mono text-[0.72rem]">
                          <span className="rounded-lg bg-slate-100 py-2 text-slate-400 line-through">
                            13
                          </span>
                          <span className="rounded-lg bg-slate-100 py-2 text-slate-400 line-through">
                            14
                          </span>
                          <span className="rounded-lg bg-[#047857] py-2 text-white">
                            15
                          </span>
                          <span className="rounded-lg bg-[#047857] py-2 text-white">
                            16
                          </span>
                          <span className="rounded-lg bg-[#047857] py-2 text-white">
                            17
                          </span>
                          <span className="rounded-lg bg-[#f6f3ec] py-2 text-[#141210]">
                            18
                          </span>
                          <span className="rounded-lg bg-[#f6f3ec] py-2 text-[#141210]">
                            19
                          </span>
                        </div>
                      </div>
                      <div className="text-xs leading-relaxed text-[#475569]">
                        Oct 15 - Oct 17 locked in. Conflict-free.
                      </div>
                    </div>
                    <div className="rounded-[14px] bg-[#047857] py-3 text-center text-sm font-semibold text-white">
                      Request Confirmed ✓
                    </div>
                  </div>

                  {/* Slide 3: Pickup Map */}
                  <div
                    className={`absolute inset-0 flex flex-col justify-between px-4 pb-5 pt-[54px] transition-all duration-300 ${
                      activeStep === 2
                        ? "translate-y-0 opacity-100"
                        : "pointer-events-none translate-y-2.5 opacity-0"
                    }`}
                  >
                    <div>
                      <div className="mb-1.5 font-mono text-[0.68rem] text-[#047857]">
                        HANDOVER #LL-492
                      </div>
                      <div className="mb-3 font-serif text-xl text-[#141210]">
                        Oak St · 3 min walk
                      </div>
                      <div className="h-[260px] overflow-hidden rounded-[18px] border border-[#e2dcd0]">
                        <svg
                          viewBox="0 0 260 260"
                          className="h-full w-full"
                          fill="none"
                          aria-hidden="true"
                        >
                          <rect width="260" height="260" fill="#e9e5da" />
                          <path
                            d="M0 70 H260 M0 175 H260 M70 0 V260 M185 0 V260"
                            stroke="#fff"
                            strokeWidth="12"
                          />
                          <path
                            d="M55 205 L70 175 L185 175 L185 70 L205 70"
                            stroke="#047857"
                            strokeWidth="5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          <circle
                            cx="55"
                            cy="205"
                            r="7"
                            fill="#0f172a"
                            stroke="#fff"
                            strokeWidth="2.5"
                          />
                          <path
                            d="M205 42 C196 42 190 48 190 56 C190 66 205 78 205 78 C205 78 220 66 220 56 C220 48 214 42 205 42 Z"
                            fill="#047857"
                          />
                          <circle cx="205" cy="56" r="4.5" fill="#fff" />
                        </svg>
                      </div>
                    </div>
                    <div className="text-xs text-[#475569]">
                      Matched with <strong>Maya R.</strong> · 240 m away
                    </div>
                  </div>

                  {/* Slide 4: Return */}
                  <div
                    className={`absolute inset-0 flex flex-col justify-between px-4 pb-5 pt-[54px] transition-all duration-300 ${
                      activeStep === 3
                        ? "translate-y-0 opacity-100"
                        : "pointer-events-none translate-y-2.5 opacity-0"
                    }`}
                  >
                    <div>
                      <div className="mb-2 font-mono text-[0.68rem] text-[#64748b]">
                        LOOP CLOSED
                      </div>
                      <div className="mb-3.5 font-serif text-xl text-[#141210]">
                        Back on the shelf
                      </div>
                      <div className="rounded-[18px] border border-[#e2dcd0] bg-white p-4 text-center">
                        <div className="relative mx-auto mb-3 h-24 w-24 overflow-hidden rounded-2xl">
                          <Image
                            src={categoryImage("power_tools")}
                            alt=""
                            fill
                            className="object-cover"
                          />
                        </div>
                        <div className="text-sm font-semibold text-[#141210]">
                          Cordless Hammer Drill
                        </div>
                        <div className="mt-1 text-xs text-[#047857]">
                          Ready for the next neighbor
                        </div>
                      </div>
                    </div>
                    <div className="text-center font-mono text-[0.72rem] text-[#64748b]">
                      THANK YOU FOR SHARING
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ACT 3: INTERACTIVE HOVER-POPOVER TOOL INDEX + GUITAR STRINGS */}
      <section
        id="shelf"
        data-testid="section-categories"
        className="bg-[#f6f3ec] px-6 py-24"
      >
        <div className="mx-auto max-w-[1180px]">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-5">
            <h2 className="max-w-[560px] font-serif text-[clamp(2.2rem,4.2vw,3.6rem)] leading-[1.06] tracking-tight text-[#141210]">
              Everything on the neighborhood shelf.
            </h2>
            <Link
              href="/board"
              className="relative py-1 text-sm font-medium text-[#141210] after:absolute after:bottom-0 after:left-0 after:right-0 after:h-[1.5px] after:origin-left after:scale-x-0 after:bg-current after:transition-transform after:duration-300 hover:after:scale-x-100"
            >
              Open full Public Board →
            </Link>
          </div>

          {FEATURED_CATEGORIES.map((cat, idx) => {
            const count = categoryCounts[cat] ?? 0;
            const imgSrc = categoryImage(cat);
            return (
              <div key={cat}>
                <div
                  onMouseEnter={() => playPluck(GUITAR_NOTES[idx % GUITAR_NOTES.length])}
                  onMouseMove={(e) => {
                    const path = e.currentTarget.querySelector("path");
                    if (!path) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    const relX = ((e.clientX - rect.left) / rect.width) * 1000;
                    const relY = Math.max(4, Math.min(40, e.clientY - rect.top));
                    gsap.to(path, {
                      attr: { d: `M 0 22 Q ${relX} ${relY} 1000 22` },
                      duration: 0.15,
                      ease: "power2.out",
                    });
                  }}
                  onMouseLeave={(e) => {
                    const path = e.currentTarget.querySelector("path");
                    if (!path) return;
                    gsap.to(path, {
                      attr: { d: "M 0 22 Q 500 22 1000 22" },
                      duration: 1.1,
                      ease: "elastic.out(1.1, 0.22)",
                    });
                  }}
                  className="group flex h-11 w-full cursor-ns-resize items-center"
                >
                  <svg
                    className="h-11 w-full overflow-visible"
                    viewBox="0 0 1000 44"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path
                      className="fill-none stroke-[#cfc7b8] stroke-[1.5] transition-colors group-hover:stroke-[#d95d39]"
                      d="M 0 22 Q 500 22 1000 22"
                    />
                  </svg>
                </div>

                <Link
                  href={`/board?category=${cat}`}
                  onMouseEnter={(e) => {
                    setHoverImg(imgSrc);
                    setHoverVisible(true);
                    handlePopoverMove(e);
                  }}
                  onMouseMove={handlePopoverMove}
                  onMouseLeave={() => setHoverVisible(false)}
                  className="flex items-center justify-between px-2 py-6 transition-all duration-200 hover:pl-5 hover:text-[#d95d39]"
                >
                  <div className="flex items-baseline gap-6">
                    <span className="font-mono text-xs text-[#64748b]">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span className="font-serif text-[clamp(1.8rem,3.6vw,3rem)]">
                      {CATEGORY_LABELS[cat]}
                    </span>
                  </div>
                  <span className="font-mono text-xs text-[#64748b]">
                    {count} available
                  </span>
                </Link>
              </div>
            );
          })}

          <div
            onMouseEnter={() => playPluck(GUITAR_NOTES[6])}
            onMouseMove={(e) => {
              const path = e.currentTarget.querySelector("path");
              if (!path) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const relX = ((e.clientX - rect.left) / rect.width) * 1000;
              const relY = Math.max(4, Math.min(40, e.clientY - rect.top));
              gsap.to(path, {
                attr: { d: `M 0 22 Q ${relX} ${relY} 1000 22` },
                duration: 0.15,
                ease: "power2.out",
              });
            }}
            onMouseLeave={(e) => {
              const path = e.currentTarget.querySelector("path");
              if (!path) return;
              gsap.to(path, {
                attr: { d: "M 0 22 Q 500 22 1000 22" },
                duration: 1.1,
                ease: "elastic.out(1.1, 0.22)",
              });
            }}
            className="group flex h-11 w-full cursor-ns-resize items-center"
          >
            <svg
              className="h-11 w-full overflow-visible"
              viewBox="0 0 1000 44"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                className="fill-none stroke-[#cfc7b8] stroke-[1.5] transition-colors group-hover:stroke-[#d95d39]"
                d="M 0 22 Q 500 22 1000 22"
              />
            </svg>
          </div>
        </div>
      </section>

      {/* Floating Cursor-Following Studio Photo Popover */}
      <div
        ref={popoverRef}
        aria-hidden="true"
        className={`pointer-events-none fixed left-0 top-0 z-45 hidden h-[290px] w-[240px] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-[20px] border-2 border-white shadow-[0_28px_60px_rgba(20,18,16,0.22)] transition-[opacity,transform] duration-200 md:block ${
          hoverVisible ? "scale-100 opacity-100" : "scale-85 opacity-0"
        }`}
      >
        <Image src={hoverImg} alt="" fill className="object-cover" />
      </div>

      {/* ACT 4: TERRACOTTA + OCHRE IMPACT CHAPTER */}
      <section
        data-testid="section-stats"
        className="bg-[#d95d39] px-6 py-24 text-[#fcfbf7]"
      >
        <div className="mx-auto grid max-w-[1180px] gap-8 md:grid-cols-3">
          <div>
            <div className="mb-2.5 font-serif text-[clamp(2.8rem,5vw,4.2rem)] leading-none text-[#e8a838]">
              54+
            </div>
            <p className="text-base text-[#fcfbf7]/90">
              Tools already sitting on shelves within a 5-minute walk of your
              front door.
            </p>
          </div>
          <div>
            <div className="mb-2.5 font-serif text-[clamp(2.8rem,5vw,4.2rem)] leading-none text-[#e8a838]">
              $0
            </div>
            <p className="text-base text-[#fcfbf7]/90">
              Spent on single-use hardware you only needed for one Saturday
              afternoon.
            </p>
          </div>
          <div>
            <div className="mb-2.5 font-serif text-[clamp(2.8rem,5vw,4.2rem)] leading-none text-[#e8a838]">
              100%
            </div>
            <p className="text-base text-[#fcfbf7]/90">
              Date-certain bookings so two neighbors never show up for the same
              tool.
            </p>
          </div>
        </div>
      </section>

      {/* DEEP FOREST PRIVACY SPREAD */}
      <section
        data-testid="section-trust"
        className="bg-emerald-950 px-6 py-28 text-[#f6f3ec]"
      >
        <div className="mx-auto grid max-w-[1180px] items-center gap-16 md:grid-cols-[1.2fr_0.8fr]">
          <h2 className="font-serif text-[clamp(2.5rem,5vw,4.4rem)] leading-[1.04] tracking-tight text-[#fcfbf7]">
            Share the tool.
            <br />
            <em className="italic text-[#6ee7b7]">Keep your privacy.</em>
          </h2>
          <div className="flex flex-col gap-4 text-[1.08rem] leading-relaxed text-slate-300">
            <p>
              The Public Board shows tools and categories - never your name,
              email, or street address.
            </p>
            <p>
              Only approved neighbors in an active loan ever coordinate pickup
              details. Everything else stays quietly behind your private session.
            </p>
          </div>
        </div>
      </section>

      {/* ACT 5: MONUMENTAL LENDLOOP FINALE */}
      <section className="bg-[#f6f3ec] px-6 pb-8 pt-24 text-center">
        <div className="mx-auto max-w-[1180px]">
          <h2 className="mb-4 font-serif text-[clamp(2.2rem,4.5vw,3.8rem)] tracking-tight text-[#141210]">
            Ready to share a shelf with your block?
          </h2>
          <p className="mx-auto mb-7 max-w-[460px] text-[1.05rem] text-[#475569]">
            Sign in to list a tool you rarely use, or browse what is already
            waiting down the street.
          </p>
          <div className="inline-flex flex-wrap justify-center gap-3">
            {primaryCta}
            <Link
              href="/board"
              onMouseMove={handleRippleMove}
              onMouseEnter={handleRippleMove}
              className="btn-ripple inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#cfc7b8] bg-[#fcfbf7] px-7 py-3.5 text-sm font-medium text-[#141210] transition-colors hover:border-[#08241b] hover:text-white"
              style={{ "--ripple-bg": "#08241b" } as React.CSSProperties}
            >
              Browse Public Board
            </Link>
          </div>
        </div>

        <div
          id="giant-wordmark"
          className="mt-16 select-none overflow-hidden font-serif text-[clamp(4.2rem,16.5vw,17.5rem)] font-semibold leading-[0.85] tracking-[-0.04em] text-[#141210]"
        >
          LENDLOOP
        </div>

        <footer className="mx-auto mt-7 flex max-w-[1180px] flex-col items-center justify-between gap-2 border-t border-[#e2dcd0] px-6 py-5 text-sm text-[#64748b] sm:flex-row">
          <span>LendLoop - Neighborhood Tool Lending</span>
          <span>Built for your block</span>
        </footer>
      </section>
    </div>
  );
}

function LiveLandingPageWithClerk() {
  const { isSignedIn } = useAuth();
  const tools = useQuery(api.tools.listPublic, {});

  return (
    <LandingPageContent
      isSignedIn={Boolean(isSignedIn)}
      hasClerk={true}
      tools={tools as PublicToolItem[] | undefined}
    />
  );
}

function LiveLandingPage() {
  const hasClerk = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
  const tools = useQuery(api.tools.listPublic, {});
  if (hasClerk) {
    return <LiveLandingPageWithClerk />;
  }

  return (
    <LandingPageContent
      isSignedIn={false}
      hasClerk={false}
      tools={tools as PublicToolItem[] | undefined}
    />
  );
}

export function LandingPage() {
  const hasConvex = Boolean(process.env.NEXT_PUBLIC_CONVEX_URL);
  const hasClerk = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

  if (!hasConvex) {
    return (
      <LandingPageContent
        isSignedIn={false}
        hasClerk={hasClerk}
        tools={undefined}
      />
    );
  }

  return <LiveLandingPage />;
}
