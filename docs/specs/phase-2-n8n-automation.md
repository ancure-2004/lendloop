# LendLoop Phase 2: n8n Workflow Automation & Hardening

**Status:** Locked  
**Scope:** Phase 2 (n8n automation, two-way HMAC-SHA256 signing, Convex HTTP endpoints, idempotency, Docker n8n + workflows, CI validation, UI activity badges, and Phase 1 RBAC/hygiene fixes)

---

## 1. Security & Request Signing

- **Two-way HMAC-SHA256 signing** for both outbound Convex -> n8n webhooks and inbound n8n -> Convex HTTP endpoint calls.
- **Headers:**
  - `X-LendLoop-Signature`: hex-encoded HMAC-SHA256 signature.
  - `X-LendLoop-Timestamp`: Unix timestamp (seconds or ms; consistent across sender/verifier).
- **Canonical string:** `"${timestamp}.${method}.${path}.${rawBody}"`
- **Replay protection:** 5-minute replay window (`|now - timestamp| <= 300s`).
- **Verification:** Constant-time comparison (`crypto.timingSafeEqual` or equivalent).

---

## 2. Data Model (`automationEvents`)

Add an `automationEvents` table in Convex (`convex/schema.ts`) to record outbound notifications, overdue reminders, and workflow errors:

- Indexed by `loanId`
- Indexed by `(loanId, eventType, reminderDate)` for idempotency on `(loanId, YYYY-MM-DD)`.

---

## 3. Data-Minimization Allowlist

Strict allowlist for all data leaving Convex:

- **Outbound `request-notification` payload:**
  - `eventId`
  - `eventType`
  - `loanId`
  - `toolName`
  - `startDate`
  - `endDate`
  - `status`
  - `recipientRole`
  - `recipientDisplayName`
  - `recipientEmail`
- **`GET /api/n8n/overdue` response items:**
  - `loanId`
  - `toolName`
  - `endDate`
  - `daysOverdue`
  - `borrowerDisplayName`
  - `borrowerEmail`
  - Filter: `status === "approved"` where `endDate < today` and not already reminded today (`(loanId, "overdue_reminder", YYYY-MM-DD)`).

---

## 4. Convex HTTP Endpoints (`convex/http.ts`)

All `/api/n8n/*` endpoints require valid `X-LendLoop-Signature` and `X-LendLoop-Timestamp` verification:

1. `GET /api/n8n/overdue` - Returns allowlisted overdue loans not yet reminded today.
2. `POST /api/n8n/reminder-sent` - Idempotent write-back recording that an overdue reminder was sent for `(loanId, YYYY-MM-DD)`.
3. `POST /api/n8n/error` - Signed write-back recording n8n workflow execution failures in `automationEvents`.

---

## 5. Outbound Dispatch

- Dispatched via scheduled `internalAction` with retries + backoff.
- Graceful `skipped_unconfigured` status recorded when `N8N_WEBHOOK_URL` is unset (never throws or blocks loan mutations).

---

## 6. Docker n8n & Exported Workflows

- `docker-compose.yml` + `.env.example` for local/self-hosted n8n.
- 3 exported workflow JSONs in `n8n/workflows/`:
  1. `request-notification.json` - Webhook trigger, logged mock default + optional `NOTIFICATION_WEBHOOK_URL` forwarding.
  2. `overdue-reminders.json` - Daily schedule trigger, signed `GET /api/n8n/overdue`, retries, signed `POST /api/n8n/reminder-sent` write-back.
  3. `error-handler.json` - Error trigger, logs failure + signed `POST /api/n8n/error` write-back.

---

## 7. CI & Validation

- Vitest test verifying:
  - All `n8n/workflows/*.json` files are valid JSON.
  - No secrets, tokens, or hardcoded credentials leak into workflow JSONs or `.env.example`.
- Runs automatically via `./verify` and existing `.github/workflows/ci.yml`.

---

## 8. UI & Documentation

- **Automation activity badge** on Loan cards in:
  - My requests
  - Incoming requests
  - Admin all-loans
- **Admin failure visibility** for failed/errored automation events.
- **Comprehensive production `README.md`** covering setup, env vars, n8n Docker usage, HMAC signing, and verification.

---

## 9. Phase 1 RBAC & Hygiene Fixes (Folded In)

- Allow `admin` role in `convex/tools.ts` `remove` mutation.
- Add `tsconfig.tsbuildinfo` to `.gitignore`.
