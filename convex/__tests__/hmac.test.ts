import { describe, expect, it } from "vitest";
import {
  REPLAY_WINDOW_SECONDS,
  SIGNATURE_HEADER,
  TIMESTAMP_HEADER,
  signRequest,
  verifyRequest,
} from "../hmac";

const secret = "n8n-shared-secret";
const now = 1_700_000_000;

const request = {
  method: "POST",
  path: "/api/n8n/reminder-sent",
  rawBody: JSON.stringify({ loanId: "loan_1", reminderDate: "2026-12-15" }),
};

async function signedHeaders(timestamp = now) {
  return signRequest({ ...request, secret, timestamp });
}

describe("convex/hmac", () => {
  it("signs a request with signature and timestamp headers", async () => {
    const headers = await signedHeaders();

    expect(headers[TIMESTAMP_HEADER]).toBe(String(now));
    expect(headers[SIGNATURE_HEADER]).toMatch(/^[0-9a-f]{64}$/);
  });

  it("verifies a signed request inside the replay window", async () => {
    const headers = await signedHeaders();

    await expect(verifyRequest({ ...request, secret, headers, now })).resolves.toBe(
      true,
    );
  });

  it("accepts a timestamp exactly at the replay window boundary", async () => {
    const timestamp = now - REPLAY_WINDOW_SECONDS;
    const headers = await signedHeaders(timestamp);

    await expect(verifyRequest({ ...request, secret, headers, now })).resolves.toBe(
      true,
    );
  });

  it("rejects a tampered body", async () => {
    const headers = await signedHeaders();

    await expect(
      verifyRequest({
        ...request,
        rawBody: JSON.stringify({ loanId: "loan_2", reminderDate: "2026-12-15" }),
        secret,
        headers,
        now,
      }),
    ).resolves.toBe(false);
  });

  it("rejects a tampered method", async () => {
    const headers = await signedHeaders();

    await expect(
      verifyRequest({ ...request, method: "GET", secret, headers, now }),
    ).resolves.toBe(false);
  });

  it("rejects a tampered path", async () => {
    const headers = await signedHeaders();

    await expect(
      verifyRequest({ ...request, path: "/api/n8n/overdue", secret, headers, now }),
    ).resolves.toBe(false);
  });

  it("rejects a tampered signature", async () => {
    const headers = await signedHeaders();
    const flipped = headers[SIGNATURE_HEADER].startsWith("0") ? "1" : "0";

    await expect(
      verifyRequest({
        ...request,
        secret,
        headers: {
          ...headers,
          [SIGNATURE_HEADER]: flipped + headers[SIGNATURE_HEADER].slice(1),
        },
        now,
      }),
    ).resolves.toBe(false);
  });

  it("rejects a signature made with another secret", async () => {
    const headers = await signRequest({ ...request, secret: "other-secret", timestamp: now });

    await expect(verifyRequest({ ...request, secret, headers, now })).resolves.toBe(
      false,
    );
  });

  it("rejects a missing signature header", async () => {
    const headers = await signedHeaders();

    await expect(
      verifyRequest({
        ...request,
        secret,
        headers: { [TIMESTAMP_HEADER]: headers[TIMESTAMP_HEADER] },
        now,
      }),
    ).resolves.toBe(false);
  });

  it("rejects a missing timestamp header", async () => {
    const headers = await signedHeaders();

    await expect(
      verifyRequest({
        ...request,
        secret,
        headers: { [SIGNATURE_HEADER]: headers[SIGNATURE_HEADER] },
        now,
      }),
    ).resolves.toBe(false);
  });

  it("rejects a timestamp older than the replay window", async () => {
    const timestamp = now - REPLAY_WINDOW_SECONDS - 1;
    const headers = await signedHeaders(timestamp);

    await expect(verifyRequest({ ...request, secret, headers, now })).resolves.toBe(
      false,
    );
  });

  it("rejects a timestamp further in the future than the replay window", async () => {
    const timestamp = now + REPLAY_WINDOW_SECONDS + 1;
    const headers = await signedHeaders(timestamp);

    await expect(verifyRequest({ ...request, secret, headers, now })).resolves.toBe(
      false,
    );
  });

  it("rejects a malformed timestamp header", async () => {
    const headers = await signedHeaders();

    await expect(
      verifyRequest({
        ...request,
        secret,
        headers: { ...headers, [TIMESTAMP_HEADER]: "not-a-timestamp" },
        now,
      }),
    ).resolves.toBe(false);
  });

  it("reads header names case-insensitively", async () => {
    const headers = await signedHeaders();

    await expect(
      verifyRequest({
        ...request,
        secret,
        headers: {
          [SIGNATURE_HEADER.toLowerCase()]: headers[SIGNATURE_HEADER],
          [TIMESTAMP_HEADER.toLowerCase()]: headers[TIMESTAMP_HEADER],
        },
        now,
      }),
    ).resolves.toBe(true);
  });
});
