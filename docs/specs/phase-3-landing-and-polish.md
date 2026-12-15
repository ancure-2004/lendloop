# Phase 3: Dedicated Landing Page, Public Board & Dashboard Polish

## Problem Statement

Currently, LendLoop's root route serves both as a minimal introduction and as the unauthenticated **Public Board**, resulting in a flat visual hierarchy that neither tells the neighborhood tool-lending story nor gives visitors a dedicated, filterable way to explore available **Tool Listing**s. Meanwhile, the authenticated **Dashboard** has several usability, accessibility, and consistency gaps identified in the Impeccable audit: destructive **Tool Listing** removals happen without confirmation, the tab bar lacks full ARIA tablist/tabpanel semantics and keyboard navigation, **Loan** date ranges lack `tabular-nums` alignment and past-date prevention, **Incoming Requests** lack a pending-count indicator, **Browse Tools** lacks text search, and **Admin** duplicates **Loan Status** styling maps.

## Solution

Separate the unauthenticated experience into two purposeful surfaces while polishing the authenticated **Dashboard**:

1. **Dedicated Landing Page (`/`)**: An original 5-section editorial **Landing Page** that introduces LendLoop's warm neighborhood-workshop identity, tells the neighborhood case story, walks visitors through the **Loan** lifecycle with scroll-driven storytelling, previews **Category** shelves with live available **Tool Listing** counts, and closes with a deep forest-slate trust & architecture band and clear calls to action to sign in or browse the **Public Board**.
2. **Dedicated Public Board (`/board`)**: A filterable, searchable, zero-PII **Public Board** displaying only **Tool Listing** name and **Category** (zero **Member** details), with a clear sign-in CTA to borrow or lend.
3. **Dashboard & Design System Polish (`/dashboard` & tokens)**: Apply all Impeccable audit fixes—destructive removal confirmations, complete ARIA tab semantics with arrow-key navigation and 44px touch targets, a pending-count badge on Incoming Requests, `tabular-nums` date formatting and `min=today` date-input guards, search in Browse Tools, **Trusted Lender** helper copy in Admin, deduplicated **Loan Status** maps, and semantic CSS tokens with `Fraunces`, `DM Sans`, and `JetBrains Mono` typography.

---

## User Stories

### Landing Page (`/`)
1. As an unauthenticated visitor, I want to land on a warm, clear **Landing Page** that explains LendLoop's neighborhood tool-lending purpose within seconds, so that I understand why it exists before signing up.
2. As an unauthenticated visitor, I want a prominent primary call to action to sign in and a secondary call to action to browse the **Public Board**, so that I can either join immediately or explore available **Tool Listing**s first.
3. As an unauthenticated visitor, I want to see a neighborhood case stat story, so that I grasp the practical value of sharing tools instead of buying rarely used equipment.
4. As an unauthenticated visitor, I want to scroll through a visual walkthrough of the **Loan** lifecycle (browse, request exact dates, borrow and return with atomic **Overlap Check**), so that I know how borrowing works without reading a manual.
5. As an unauthenticated visitor, I want to preview **Category** shelves with live counts of available **Tool Listing**s, so that I can see what neighbors are actively sharing and jump straight to the **Public Board**.
6. As an unauthenticated visitor, I want a clear trust and privacy guarantee section explaining that zero **Member** contact details are exposed publicly, so that I feel safe listing my tools.
7. As a visitor who prefers reduced motion, I want scroll animations and transitions to respect my system's reduced-motion preference, so that the **Landing Page** remains comfortable to read.

### Public Board (`/board`)
8. As an unauthenticated visitor, I want a dedicated **Public Board** where I can filter available **Tool Listing**s by **Category**, so that I can quickly find the type of tool I need.
9. As an unauthenticated visitor, I want to search available **Tool Listing**s by name on the **Public Board**, so that I can check whether a specific tool is available in my neighborhood.
10. As an unauthenticated visitor, I want the **Public Board** to show only **Tool Listing** name and **Category** with zero **Member** details, so that neighbor privacy is strictly preserved.
11. As an unauthenticated visitor, I want a clear sign-in call to action on the **Public Board**, so that I can authenticate and submit a **Loan** request once I find a tool.

### Dashboard Polish (`/dashboard`)
12. As a **Lender**, I want a confirmation step before deleting a **Tool Listing**, so that I do not accidentally remove a listing with a single misclick.
13. As an **Admin**, I want a confirmation step before removing any **Tool Listing**, so that moderation actions are deliberate and safe.
14. As a **Member** using a keyboard or screen reader, I want the **Dashboard** tabs to implement full ARIA tablist/tabpanel semantics with Left/Right arrow-key navigation, so that I can navigate tabs accessibly.
15. As a **Member** on a mobile device, I want **Dashboard** tabs and action buttons to have at least 44px touch targets, so that I can tap controls accurately without misclicks.
16. As a **Lender**, I want to see a pending-count badge on the Incoming Requests tab, so that I immediately know when **Borrower**s are waiting for my response.
17. As a **Borrower**, I want **Loan** date inputs to prevent selecting dates in the past, so that I avoid submitting invalid **Loan** requests.
18. As a **Member**, I want **Loan** date ranges and counts to render with `tabular-nums` alignment, so that schedules are easy to scan.
19. As a **Borrower**, I want to search **Tool Listing**s by name or description in Browse Tools alongside the **Category** filter, so that I can find tools faster.
20. As an **Admin**, I want brief helper copy explaining what **Trusted Lender** status means, so that I can grant or revoke it consistently.

---

## Implementation Decisions

- **Route Split**: The root route becomes the dedicated 5-section **Landing Page**, while the filterable, searchable, zero-PII **Public Board** moves to its own dedicated route. Both routes remain unauthenticated and read-only.
- **5-Section Landing Page Structure**:
  1. Warm editorial hero with subtle parallax, primary Clerk sign-in CTA (or Dashboard CTA when signed in), and secondary link to the **Public Board**.
  2. Neighborhood case stat story highlighting shared-tool economics.
  3. Scroll-driven **Loan** lifecycle walkthrough powered by GSAP ScrollTrigger.
  4. Zero-PII **Category** shelves preview displaying live available **Tool Listing** counts from Convex and linking into the **Public Board**.
  5. Deep forest-slate trust & architecture contrast band, followed by a warm closing CTA and footer.
- **Public Board Enhancements**: Add client-side search by **Tool Listing** name and **Category** filtering over the existing zero-PII public query, preserving the strict rule that no **Member** names, **Condition**, or **Loan** details are exposed.
- **Dashboard Audit Fixes**:
  - Add inline confirmation (confirm/cancel) before executing **Tool Listing** deletion in both **Lender** listings and **Admin** moderation.
  - Implement full ARIA `tablist`, `tab`, `tabpanel`, `aria-controls`, `aria-labelledby`, and Left/Right arrow-key navigation in the **Dashboard** shell, with 44px minimum touch targets.
  - Display a pending-count badge on the Incoming Requests tab when the **Lender** has pending **Loan** requests.
  - Enforce `min` equal to today's date on **Loan** request date inputs and apply `tabular-nums` across all date ranges.
  - Add a text search input alongside the **Category** filter in Browse Tools.
  - Add concise helper copy in **Admin** explaining **Trusted Lender** status, and remove duplicated **Loan Status** label/badge maps in favor of the shared label module.
- **Typography & Design Tokens**: Load `Fraunces` (display), `DM Sans` (UI/body), and `JetBrains Mono` (mono/dates) via `next/font/google`, exposed as CSS custom properties in global styles alongside semantic surface, ink, accent, and status tokens.
- **Motion & Reduced Motion**: Use GSAP ScrollTrigger for scroll storytelling on the **Landing Page** and `motion` (Framer Motion) for UI state transitions (tab panels, inline confirmations, filter updates). Wrap all animations in `prefers-reduced-motion` guards so reduced-motion users see instant, clean state changes.
- **Backend Freeze**: Convex schema, queries, mutations, Clerk authentication, and n8n automation workflows remain strictly frozen—no backend contract changes are permitted.
- **Quality & Verification**: Follow Impeccable playbooks (`polish`, `delight`, `harden`) during implementation and run a final visual verification pass with `impeccable shot` on `/`, `/board`, and `/dashboard`.

---

## Testing Decisions

- **External Behavior Focus**: Tests verify rendered user-visible behavior—headings, CTAs, **Category** filtering, search filtering, zero-PII guarantees, confirmation prompts before deletion, ARIA tab roles and keyboard navigation, pending-count badge visibility, and `min` date constraints—without asserting internal CSS classes or animation library internals.
- **Modules Tested**:
  - **Landing Page**: Verify all 5 sections render, CTAs link to sign-in / **Public Board** (or **Dashboard** when signed in), and zero **Member** PII is rendered.
  - **Public Board**: Verify **Category** filter and name search narrow visible **Tool Listing**s, empty states render cleanly, and zero **Member** PII is exposed.
  - **Dashboard**: Verify ARIA `tablist`/`tabpanel` roles and arrow-key switching, pending-count badge on Incoming Requests, inline delete confirmation in **Lender** listings and **Admin**, `min` date attribute on **Loan** request inputs, and search filtering in Browse Tools.
- **Prior Art**: Follow existing Vitest + React Testing Library component test patterns used across the current **Public Board**, **Browse Tools**, **My Listings**, **Loans Tabs**, and **Admin** test suites.

---

## Out of Scope

- Any changes to Convex schema, queries, mutations, or **Overlap Check** logic.
- Any changes to Clerk authentication configuration or n8n automation workflows.
- Multi-photo uploads, map/geolocation views, or **Member**-to-**Member** messaging.
- Dark mode toggle for the **Dashboard** (only the **Landing Page** includes the intentional deep forest-slate contrast band).

---

## Further Notes

- Design tokens, typography scale, contrast bands, and motion rules are documented in `DESIGN.md` and `.impeccable.md`.
- All domain terms in UI copy must adhere to `GLOSSARY.md`.
