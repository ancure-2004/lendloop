# LendLoop

A community tool-lending platform where neighbors list tools, request date-range Loans, and manage borrowing with role-based access control.

## Stack

- **App:** Next.js App Router, TypeScript, Tailwind CSS v4
- **Auth:** Clerk (`@clerk/nextjs`)
- **Database & Backend:** Convex (`convex`)
- **Testing:** Vitest + `convex-test` (100% offline)

## Local Setup

1. Install dependencies:
   ```bash
   ./setup
   ```
2. Copy `.env.example` to `.env.local` and fill in your Clerk and Convex keys:
   ```bash
   cp .env.example .env.local
   ```
   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
   - `CLERK_SECRET_KEY`
   - `NEXT_PUBLIC_CONVEX_URL`
   - `CONVEX_DEPLOYMENT`
   - `ADMIN_EMAILS` (optional, comma-separated emails for Admin bootstrap)
3. Start the dev server:
   ```bash
   npm run dev
   ```

## Scripts

- `npm run dev` - start Next.js development server
- `npm run build` - build production bundle (works offline without env vars)
- `npm run start` - start production server
- `npm run typecheck` - run `tsc --noEmit`
- `npm run lint` - run `eslint .`
- `npm test` - run `vitest run`
- `./verify` - run typecheck, lint, test, and build

## Docs

- [Domain Glossary](GLOSSARY.md)
- [Phase 1 Specification](docs/specs/phase-1-core-app.md)
