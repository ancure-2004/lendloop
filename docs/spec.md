# LendLoop - Locked Specification

> See [GLOSSARY.md](../GLOSSARY.md) for canonical domain terms and [docs/specs/phase-1-core-app.md](./specs/phase-1-core-app.md) for the full Phase 1 specification.

## Stack
- **App:** Next.js App Router, TypeScript, Tailwind CSS
- **Auth:** Clerk
- **Database & Backend:** Convex
- **Automation:** n8n (Docker + exported workflow JSONs)
- **Tests:** Vitest + `convex-test`

## Public Page
- Read-only available tools: `name` and `category` only, zero owner PII.
- Clerk Sign in button.

## Authenticated Experience
- Tool listings: `name`, `category`, `condition`, `description`.
- Category filter and availability status.
- Views: My listings, My requests, Incoming requests.
- Actions: borrow date-range requests, approve/decline, mark returned.

## Server-Side RBAC (Convex)
- `users` table keyed by Clerk subject (`subject`).
- `role`: `"user" | "admin"` (default `"user"`).
- `isTrustedLender`: boolean (admin-only toggle).
- `requireUser` and `requireAdmin` guards on all queries and mutations.

## ACID State Machine
- Transitions: `pending -> approved | declined | cancelled` and `approved -> returned | cancelled` (with optional `cancelReason`).
- Serializable Convex mutation checks overlapping approved dates on `approve` to prevent double-booking.
- Invalid transitions throw atomically.

## Phase 2: n8n Automation
- `docker-compose.yml` + 3 exported workflow JSONs:
  - `request-notification`
  - `overdue-reminders`
  - `error-handler`
- Two-way HMAC-SHA256 (`X-LendLoop-Signature` + `X-LendLoop-Timestamp` with 5-minute replay window).
- Idempotent write-backs keyed by `(loanId, YYYY-MM-DD)`.
- Retries + error workflow.
- Bonus automation activity badge (`"Reminder sent X days ago"`).
