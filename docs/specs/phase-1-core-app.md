# Phase 1: Core App, Clerk Auth & Convex Server-Side RBAC

## Problem Statement

LendLoop needs its core web application, authentication, and server-side authorization foundation before any external automation (Phase 2) can be layered on top. Specifically, unauthenticated visitors must be able to browse available tools without exposing any **Member** PII, while authenticated **Member**s need to list tools, request date-range **Loan**s without double-booking, and manage incoming/outgoing requests under strict server-side RBAC.

## Solution

Build the Next.js App Router + TypeScript + Tailwind CSS application backed by Clerk authentication and Convex for database and server-side business logic. Enforce all authentication, role checks (`user` vs `admin`), data minimization, and atomic **Loan** state transitions on the server in Convex, with 100% offline Vitest + `convex-test` coverage.

## User Stories

1. As an unauthenticated visitor, I want to view the **Public Board** showing only the name and **Category** of available **Tool Listing**s, so that I can see what tools exist without exposing any **Member** PII.
2. As a **Member**, I want to sign in with Clerk and browse all **Tool Listing**s with **Category** filter, **Availability**, and **Trusted Lender** badge, so that I can find tools to borrow.
3. As a **Lender**, I want to create, edit, and delete my **Tool Listing**s (with name, **Category**, **Condition**, and description), so that neighbors can borrow my tools.
4. As a **Borrower**, I want to submit a **Loan** request with a `startDate` and `endDate` (`YYYY-MM-DD`, `startDate >= today`, `endDate >= startDate`) for someone else's **Tool Listing**, so that I can borrow tools for specific dates.
5. As a **Lender**, I want to approve or decline `pending` **Loan**s, mark `approved` **Loan**s as `returned`, or cancel a **Loan** (with optional `cancelReason`), with an atomic **Overlap Check** on approval, so that my tools are never double-booked.
6. As an **Admin**, I want an Admin tab to view all **Loan**s, remove any **Tool Listing** (cancelling active/pending **Loan**s), and toggle **Trusted Lender** status on **Member**s, so that I can moderate the platform.

## Implementation Decisions

- **Stack**: Next.js App Router, TypeScript, Tailwind CSS, Clerk auth, Convex database/backend, Vitest + `convex-test`.
- **Roles & Admin Bootstrap**:
  - `users` table keyed by Clerk `subject`; `role` is `'user' | 'admin'` (default `'user'`); `isTrustedLender` boolean (admin-only toggle).
  - **Admin**s are bootstrapped via a server-side `ADMIN_EMAILS` env var checked on first Clerk sync, plus an internal Convex CLI function (`users:setRole`).
  - Enforced server-side via `requireUser` and `requireAdmin` guards on all Convex queries and mutations.
- **Tool Listings**:
  - Fields: `name` (user-entered text), `category` (fixed enum: `power_tools`, `garden`, `kitchen`, `camping`, `automotive`, `electronics`, `other`), `condition` (fixed enum: `like_new`, `good`, `fair`), `description` (short text), `ownerId`.
- **Loan State Machine & Rules**:
  - Valid **Loan Status** transitions: `pending -> approved | declined | cancelled`, and `approved -> returned | cancelled` (with optional `cancelReason` for emergency cancellations and audit trail). Invalid transitions throw atomically.
  - No self-borrowing (**Borrower** cannot equal **Lender**).
  - Dates stored as `YYYY-MM-DD` strings with `startDate >= today` and `endDate >= startDate`.
  - Serializable **Overlap Check** on `approve` prevents double-booking.
  - **Availability** is `'borrowed'` if an `approved` **Loan** covers today, else `'available'`.
  - Deleting a **Tool Listing** cancels `pending` **Loan**s; a normal user cannot delete while an `approved` **Loan** is active (must cancel first so **Borrower** is notified); an **Admin** can remove any **Tool Listing** (cancelling active/pending **Loan**s).
- **Strict Data Minimization**:
  - **Public Board** query returns ONLY `{ _id, name, category }` for available **Tool Listing**s (zero owner PII).
  - Logged-in Browse returns tool fields + owner `displayName` + `isTrustedLender` only (never email or Clerk subject).
  - **Loan** records are readable only by **Borrower**, **Lender**, or **Admin**.
- **UI Layout (2 routes)**:
  - `/`: **Public Board** with tagline, read-only available tools list, Clerk Sign In button; redirects or links to `/dashboard` when signed in.
  - `/dashboard`: Tabbed workspace with:
    - **Browse Tools**: **Category** filter, **Availability**, **Trusted Lender** badge, borrow date-range form.
    - **My Listings**: **Tool Listing** CRUD.
    - **My Requests**: **Borrower**'s **Loan**s.
    - **Incoming Requests**: **Lender**'s **Loan**s with approve/decline/cancel/mark returned actions.
    - **Admin** (visible only to **Admin**s): view all **Loan**s, remove any **Tool Listing**, toggle **Trusted Lender**.
- **Offline Testing & Local Dev**:
  - All automated tests run 100% offline using Vitest + `convex-test` (no live Clerk/Convex credentials needed).
  - Include `.env.example` and `convex/seed.ts` dev seed script.

## Testing Decisions

- **Seams**: Test `requireUser`, `requireAdmin`, **Public Board** data minimization, **Tool Listing** CRUD/deletion rules, and the **Loan** state machine + **Overlap Check** directly against Convex functions using `convex-test`.
- **External behavior**: Assert returned payload shapes (e.g., zero PII on **Public Board**), authorization errors for unauthorized roles, and atomic state transitions.

## Out of Scope

- Phase 2: Docker n8n workflows (`docker-compose.yml`, `request-notification`, `overdue-reminders`, `error-handler`), two-way HMAC-SHA256 webhooks, idempotent overdue reminders, bonus automation activity badge, and full README/production notes.

## Further Notes

- Canonical domain terms are defined in [GLOSSARY.md](../../GLOSSARY.md).
