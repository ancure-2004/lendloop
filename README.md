# LendLoop

A community tool-lending platform where neighbors list **Tool Listing**s, request date-range **Loan**s, and manage borrowing with role-based access control and n8n workflow automation.

## Architecture

- **Frontend**: Next.js (App Router), React, Tailwind CSS (`src/`).
- **Backend & Database**: Convex (`convex/`), with real-time queries, atomic **Overlap Check** mutations, and HTTP actions (`convex/http.ts`).
- **Authentication**: Convex Auth (`@convex-dev/auth`) with role-based access control (**Member**, **Lender**, **Borrower**, **Admin**, **Trusted Lender**).
- **Workflow Automation**: Self-hosted n8n (via Docker) handling:
  - Outbound Loan request notifications (`request_notification`).
  - Daily overdue Loan reminders (`overdue_reminder`) with idempotent per-day write-back.
  - Workflow error reporting (`workflow_error`) surfaced in the **Admin** dashboard.

## Local Setup (Including Docker n8n)

1. **Install dependencies and bootstrap**:
   ```bash
   ./setup
   ```
2. **Start Convex dev server**:
   ```bash
   npx convex dev
   ```
3. **Start Next.js dev server**:
   ```bash
   npm run dev
   ```
4. **Start n8n with Docker**:
   ```bash
   docker run -it --rm \
     --name lendloop-n8n \
     -p 5678:5678 \
     -v ~/.n8n:/home/node/.n8n \
     n8nio/n8n
   ```
   Import the workflow JSON definitions from `n8n/` into the n8n UI at `http://localhost:5678`.

## Environment Variables

Configure these in `.env.local` (for Next.js) and in your Convex deployment (`npx convex env set ...`):

| Variable | Where | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_CONVEX_URL` | `.env.local` | Convex deployment URL for the frontend client |
| `N8N_WEBHOOK_URL` | Convex env | Outbound n8n webhook URL for Loan request notifications |
| `N8N_HMAC_SECRET` | Convex env & n8n | Shared secret used to sign and verify `X-LendLoop-Signature` HMAC-SHA256 headers |

## Security & Data-Minimization Allowlist

- **HMAC-SHA256 Verification**: Every inbound request to `/api/n8n/*` (`GET /api/n8n/overdue-loans`, `POST /api/n8n/reminder-sent`, `POST /api/n8n/workflow-error`) requires a valid `X-LendLoop-Signature` header computed over `timestamp + "." + method + "." + path + "." + rawBody` with replay-window enforcement.
- **Data-Minimization Allowlist**: Outbound webhook payloads and `/api/n8n/overdue-loans` responses only include the minimal fields needed for notifications (`loanId`, `toolName`, `startDate`, `endDate`, `status`, and recipient display name/email). Sensitive **Member** records, **Admin** flags, and unrelated **Tool Listing**s are never exposed to n8n.
- **Idempotency**: `recordReminderSent` enforces at most one `overdue_reminder` event per **Loan** per calendar day.

## What I Would Change for Production

- **Managed Secrets & Key Rotation**: Store `N8N_HMAC_SECRET` in a secrets manager with dual-key rotation support so n8n and Convex can rotate keys without downtime.
- **Dead-Letter Queue & Retries**: Route failed outbound webhook dispatches to a dedicated retry queue with exponential backoff and alerting beyond the **Admin** dashboard.
- **Rate Limiting & IP Allowlisting**: Add edge rate limiting and private networking (or IP allowlisting) in front of `/api/n8n/*` endpoints.
- **Observability**: Ship structured logs and metrics (webhook latency, failure rates, overdue reminder counts) to a centralized monitoring stack.
