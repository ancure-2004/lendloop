# LendLoop Coding Standards

## Deep Modules

- Prefer narrow Convex query/mutation interfaces that hide internal validation, **Overlap Check**, and RBAC logic behind a clean boundary, rather than shallow wrappers or leaking internal helpers.

## Server-Side RBAC & Data Minimization

- Every Convex query and mutation must call `requireUser` or `requireAdmin`, except the **Public Board** query.
- The **Public Board** query must return ONLY `{ _id, name, category }` for available **Tool Listing**s with zero **Member** PII.
- Never expose `email` or Clerk `subject` to other **Member**s.

## TDD & Seam Tests

- Write failing Seam tests first (`red-on-base`) through real Convex queries and mutations using `convex-test` (never testing internal helpers directly).
- Include at least one negative or unauthorized case per Seam.

## Dates & State Machine

- Store dates as `YYYY-MM-DD` strings.
- Enforce valid **Loan Status** transitions (`pending -> approved | declined | cancelled`, `approved -> returned | cancelled`) atomically in Convex; throw on invalid transitions or double-booking.

## Vocabulary & Hygiene

- Use canonical terms from [GLOSSARY.md](GLOSSARY.md) and avoid `_Avoid_` terms.
- Zero lint suppressions (`eslint-disable`, `@ts-ignore`, `@ts-expect-error`).
- Keep files focused and small.
