# LendLoop Design System

LendLoop's visual system balances **editorial warmth** on the unauthenticated **Landing Page** (`/`) with **calm operational clarity** on the **Public Board** (`/board`) and authenticated **Dashboard** (`/dashboard`).

---

## 1. Color & Contrast Bands

### Light Surface (Default Canvas)
- **Canvas:** `stone-50` (`#fafaf9`)
- **Card / Elevated Surface:** `white` (`#ffffff`)
- **Subtle Band / Recessed Surface:** `stone-100` (`#f5f5f4`) or `stone-100/60`
- **Borders:** `stone-200` (`#e7e5e4`) hairline default, `stone-300` (`#d6d3d1`) interactive/input borders
- **Primary Ink:** `slate-900` (`#0f172a`)
- **Secondary Ink:** `slate-600` (`#475569`)
- **Muted Ink:** `slate-500` (`#64748b`)

### Primary Accent (Forest-Emerald)
- **Primary Action:** `emerald-700` (`#047857`), hover `emerald-800` (`#065f46`)
- **Focus Ring:** `emerald-700` (`2px` ring or `1px` border + ring)
- **Subtle Badge / Tint:** `emerald-50` (`#ecfdf5`) background, `emerald-200` border, `emerald-800` text

### Dark Contrast Band (Trust & Architecture Section on `/`)
- **Surface:** Deep forest-slate (`bg-emerald-950` / `bg-slate-900`)
- **Primary Ink:** `stone-50` (`#fafaf9`)
- **Secondary Ink:** `stone-300` (`#d6d3d1`)
- **Accent:** `emerald-400` (`#34d399`) for subtle eyebrows/icons, `emerald-900/50` for card surfaces

### Semantic Status Tokens
- **Pending:** `amber-50` bg, `amber-200` border, `amber-800` text
- **Approved / Available:** `emerald-50` bg, `emerald-200` border, `emerald-800` text
- **Declined:** `stone-100` bg, `stone-200` border, `slate-600` text
- **Returned:** `slate-100` bg, `slate-200` border, `slate-700` text
- **Cancelled / Error / Destructive:** `rose-50` bg, `rose-200` border, `rose-800` text
- **Automation / Info:** `sky-50` bg, `sky-200` border, `sky-800` text

---

## 2. Typography

Loaded via `next/font/google` and exposed as CSS variables (`--font-display`, `--font-sans`, `--font-mono`):

- **Display (`Fraunces`):** Used for **Landing Page** hero `h1` and major section headings (`h2`). Tight tracking (`tracking-tight`), warm editorial weight (`500`–`600`).
- **UI & Body (`DM Sans`):** Default `font-sans` across all routes. Crisp legibility at `14px` (`text-sm`) and `16px` (`text-base`).
- **Monospace (`JetBrains Mono`):** Used with `tabular-nums` for **Loan** date ranges (`YYYY-MM-DD`), tool counts, and technical/architecture callouts.

---

## 3. Spacing, Layout & Touch Targets

- **Container:** `max-w-5xl mx-auto px-6` (consistent across `/`, `/board`, and `/dashboard`).
- **Section Rhythm:** Generous vertical breathing room on `/` (`py-14` to `py-20`); compact operational rhythm on `/dashboard` (`py-8`, `space-y-6`).
- **Touch Targets:** All interactive controls (buttons, tabs, links-as-buttons) maintain at least `44px` height on mobile (`min-h-[44px]` or `py-2.5` + padding).

---

## 4. Borders & Elevation

- **Hairline-first:** Prefer `border border-stone-200` over drop shadows.
- **Subtle Elevation:** `shadow-sm` reserved for interactive cards on hover or floating confirmation/popover surfaces. Never use heavy drop shadows.

---

## 5. Motion Tokens

- **Scroll Storytelling (`/`):** GSAP ScrollTrigger for hero parallax and the 3-step **Loan** lifecycle walkthrough.
- **UI State Transitions (`/board`, `/dashboard`):** `motion` (Framer Motion) for tab content transitions, inline confirmation reveals, and filter/list updates.
- **Reduced Motion:** All GSAP and `motion` animations MUST respect `prefers-reduced-motion: reduce` (e.g., `gsap.matchMedia()` and `MotionConfig reducedMotion="user"` / `motion-reduce:` utilities), preserving instant state changes without disorienting movement.
