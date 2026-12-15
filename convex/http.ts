import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { httpAction } from "./_generated/server";
import { verifyRequest } from "./hmac";

type VerifiedRequest = { ok: true; rawBody: string } | { ok: false };

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function unauthorized(): Response {
  return jsonResponse({ error: "Unauthorized" }, 401);
}

function badRequest(message: string): Response {
  return jsonResponse({ error: message }, 400);
}

/**
 * Verifies the two-way HMAC headers over the exact method, path, and raw body
 * the caller sent. A missing secret, missing header, tampered signature, or a
 * timestamp outside the replay window all fail closed.
 */
async function verifySignedRequest(
  request: Request,
): Promise<VerifiedRequest> {
  const secret = process.env.N8N_SHARED_SECRET;
  const rawBody = await request.text();
  if (!secret) {
    return { ok: false };
  }

  const verified = await verifyRequest({
    method: request.method,
    path: new URL(request.url).pathname,
    rawBody,
    secret,
    headers: {
      "x-lendloop-signature":
        request.headers.get("x-lendloop-signature") ?? undefined,
      "x-lendloop-timestamp":
        request.headers.get("x-lendloop-timestamp") ?? undefined,
    },
  });
  return verified ? { ok: true, rawBody } : { ok: false };
}

function parseJsonObject(rawBody: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(rawBody);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return null;
    }
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

function readString(
  body: Record<string, unknown>,
  field: string,
): string | null {
  const value = body[field];
  return typeof value === "string" && value.trim().length > 0 ? value : null;
}

const getOverdue = httpAction(async (ctx, request) => {
  const verified = await verifySignedRequest(request);
  if (!verified.ok) {
    return unauthorized();
  }
  const overdue = await ctx.runQuery(internal.automation.getOverdueLoans, {});
  return jsonResponse(overdue);
});

const postReminderSent = httpAction(async (ctx, request) => {
  const verified = await verifySignedRequest(request);
  if (!verified.ok) {
    return unauthorized();
  }

  const body = parseJsonObject(verified.rawBody);
  if (!body) {
    return badRequest("Expected a JSON object body");
  }
  const loanId = readString(body, "loanId");
  if (!loanId) {
    return badRequest("loanId is required");
  }
  const reminderDate = readString(body, "reminderDate") ?? undefined;

  const result = await ctx.runMutation(internal.automation.recordReminderSent, {
    loanId: loanId as Id<"loans">,
    reminderDate,
  });
  return jsonResponse(result);
});

const postError = httpAction(async (ctx, request) => {
  const verified = await verifySignedRequest(request);
  if (!verified.ok) {
    return unauthorized();
  }

  const body = parseJsonObject(verified.rawBody);
  if (!body) {
    return badRequest("Expected a JSON object body");
  }
  const loanId = readString(body, "loanId");
  const errorMessage = readString(body, "errorMessage");
  if (!loanId) {
    return badRequest("loanId is required");
  }
  if (!errorMessage) {
    return badRequest("errorMessage is required");
  }
  const workflowName = readString(body, "workflowName") ?? undefined;

  const eventId = await ctx.runMutation(
    internal.automation.recordWorkflowError,
    {
      loanId: loanId as Id<"loans">,
      errorMessage,
      workflowName,
    },
  );
  return jsonResponse({ eventId });
});

const http = httpRouter();

http.route({ path: "/api/n8n/overdue", method: "GET", handler: getOverdue });
http.route({
  path: "/api/n8n/reminder-sent",
  method: "POST",
  handler: postReminderSent,
});
http.route({ path: "/api/n8n/error", method: "POST", handler: postError });

export default http;
