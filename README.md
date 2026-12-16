<div align="center">
  <img src="docs/banner.png" alt="LendLoop - Your block already owns the drill." width="100%" />

  <h1>LendLoop - Neighborhood Tool Lending</h1>
  <p><strong>Borrow quality tools from neighbors down the street with date-certain bookings and zero public PII.</strong></p>

  <p>
    <a href="https://lendloop-six-rosy.vercel.app"><strong>Live App</strong></a> ·
    <a href="#demo"><strong>Demo</strong></a> ·
    <a href="#tech-stack"><strong>Tech Stack</strong></a> ·
    <a href="#n8n-automation-workflows"><strong>n8n Workflows</strong></a> ·
    <a href="#local-setup"><strong>Setup</strong></a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/Next.js-15-black?style=flat-square&logo=next.js" alt="Next.js 15" />
    <img src="https://img.shields.io/badge/Convex-Realtime-orange?style=flat-square" alt="Convex" />
    <img src="https://img.shields.io/badge/Clerk-Auth-6C47FF?style=flat-square" alt="Clerk" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-v4-38B2AC?style=flat-square&logo=tailwind-css" alt="Tailwind CSS" />
    <img src="https://img.shields.io/badge/n8n-Automation-EA4B71?style=flat-square&logo=n8n" alt="n8n" />
    <img src="https://img.shields.io/badge/Docker-Ready-2496ED?style=flat-square&logo=docker" alt="Docker" />
    <img src="https://img.shields.io/badge/License-MIT-047857?style=flat-square&logo=mit" alt="MIT License" />
  </p>
</div>

## DEMO

https://github.com/user-attachments/assets/fae3352f-a392-4a7d-8398-364010691edc

---

## Why LendLoop?

The average household power drill is used for **13 minutes** in its entire lifetime. **LendLoop** turns your block into a shared neighborhood shelf:

- **Zero Public PII:** The Public Board (`/board`) displays tools, categories, and availability—never neighbor names, emails, or street addresses.
- **Date-Certain Bookings:** Approved date ranges are automatically locked out so two neighbors never double-book the same tool.
- **Pinterest-Style Public Board:** Browse 54+ neighborhood tools across 6 categories with instant search, category filtering, 60/40 product detail views, and pickup route mapping.
- **Member & Admin Workspace:** Manage your Week Schedule, My Shelf, incoming/outgoing loan requests, and full neighborhood moderation (Users, Listings, Loans, and My Space) from `/dashboard`.
- **n8n Workflow Automation:** Self-hosted n8n workflows handle loan notifications, overdue reminders, and weekly neighborhood digests with HMAC-signed webhooks.

---

## Screenshots

| Public Board (`/board`) | Dashboard (`/dashboard`) |
| :---: | :---: |
| ![Public Board](docs/screenshots/board.png) | ![Dashboard](docs/screenshots/dashboard.png) |

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4 |
| **Motion & Audio** | GSAP + ScrollTrigger, Motion, Web Audio API |
| **Backend & Realtime DB** | Convex (queries, mutations, HTTP actions, schema validation) |
| **Authentication** | Clerk (modal sign-in/sign-up, JWT verification, role gating) |
| **Automation & Infra** | Self-hosted n8n (Docker Compose), HMAC-SHA256 webhook verification |
| **Testing & Quality** | Vitest, React Testing Library, `convex-test`, ESLint |

---

## n8n Automation Workflows

LendLoop includes 3 production-ready n8n workflows in `n8n/workflows/` secured by `N8N_SHARED_SECRET`:

### 1. Loan Lifecycle Notifications (`loan-notifications`)
Triggered in real time whenever a loan is requested, approved, or returned in Convex. It verifies the HMAC signature and sends the right notification to the lender or borrower without exposing private details early.

```mermaid
flowchart TD
  A[Convex Loan Mutation] -->|Webhook POST + HMAC| B[n8n Webhook Trigger]
  B --> C{Event Type}
  C -->|loan.requested| D[Notify Lender]
  C -->|loan.approved| E[Notify Borrower + Handover]
  C -->|loan.returned| F[Close Loop + Log Activity]
```

### 2. Overdue Loan Reminders (`overdue-reminders`)
Runs on a daily schedule to check active loans against their expected return date. If a tool is overdue, it sends a friendly reminder email to the borrower and logs an automation event back to Convex.

```mermaid
flowchart TD
  A[Daily Cron Trigger] --> B[Query Convex Overdue Loans]
  B --> C{Past Return Date?}
  C -->|Yes| D[Send Reminder Email]
  D --> E[Log Automation Event to Convex]
  C -->|No| F[Skip]
```

### 3. Weekly Neighborhood Digest (`weekly-digest`)
Runs once a week to summarize newly listed tools and active neighborhood sharing stats. It formats a clean digest and dispatches it to opted-in members.

```mermaid
flowchart TD
  A[Weekly Cron Trigger] --> B[Fetch New Tools & Active Loans]
  B --> C[Format Neighborhood Summary]
  C --> D[Dispatch Digest to Members]
```

---

## Project Structure

```text
lendloop/
├── convex/                 # Convex schema, queries, mutations, HTTP actions & tests
│   ├── admin.ts            # Admin moderation (users, tools, loans)
│   ├── loans.ts            # Date-certain booking & loan lifecycle
│   ├── seed.ts             # 8 members, 54 tools, sample loans
│   └── tools.ts            # Public board & member shelf queries
├── n8n/                    # Self-hosted n8n workflows & setup scripts
├── public/assets/          # Studio tool photography & hero assets
├── src/
│   ├── app/
│   │   ├── board/          # Public Board route
│   │   └── dashboard/      # Member & Admin Dashboard route
│   ├── components/
│   │   ├── AdminTab.tsx    # Admin Console (Overview, Users, Listings, Loans, My Space)
│   │   ├── LandingPage.tsx # Interactive GSAP + Web Audio landing experience
│   │   └── PublicBoard.tsx # Masonry board, 60/40 detail, and pickup map
│   └── __tests__/          # 24 Vitest test suites (166 tests)
├── docker-compose.yml      # Local n8n + app container orchestration
├── LICENSE                 # MIT License
└── CODE_OF_CONDUCT.md      # Contributor Covenant v2.1
```

---

## Local Setup

### 1. Clone & Install
```bash
git clone https://github.com/ancure-2004/lendloop.git
cd lendloop
npm install
```

### 2. Configure Environment
Copy `.env.example` to `.env.local` and fill in your Clerk & Convex keys:
```bash
cp .env.example .env.local
```
Set `ADMIN_EMAILS` in Convex to grant admin access:
```bash
npx convex env set ADMIN_EMAILS "you@example.com"
```

### 3. Start Convex, Seed Data & Run Next.js
```bash
npx convex dev --once
npx convex run seed:seedDemoData
npm run dev
```

### 4. Optional: Start n8n with Docker
```bash
docker compose up -d
```

### 5. Run Quality Gates
```bash
npm run typecheck
npm run lint
npm test
```

---

## License & Community

- Licensed under the [MIT License](LICENSE).
- Please read our [Code of Conduct](CODE_OF_CONDUCT.md) before contributing.
