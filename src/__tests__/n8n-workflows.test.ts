import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "../..");

const SECRET_PATTERNS: Array<{ name: string; pattern: RegExp }> = [
  { name: "Stripe/Clerk live key", pattern: /\bsk_live_[A-Za-z0-9]{10,}\b/ },
  { name: "Stripe/Clerk test key", pattern: /\bsk_test_[A-Za-z0-9]{10,}\b/ },
  { name: "Webhook secret", pattern: /\bwhsec_[A-Za-z0-9]{10,}\b/ },
  { name: "GitHub token", pattern: /\bghp_[A-Za-z0-9]{10,}\b/ },
  { name: "Slack token", pattern: /\bxoxb-[A-Za-z0-9-]{10,}\b/ },
  { name: "AWS access key", pattern: /\bAKIA[0-9A-Z]{16}\b/ },
  {
    name: "Private key block",
    pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  },
  {
    name: "Hardcoded secret env assignment",
    pattern:
      /\b(?:N8N_SHARED_SECRET|CLERK_SECRET_KEY|N8N_BASIC_AUTH_PASSWORD)\s*=\s*(?!\s*$)(?!\$\{)[^\s#]+/,
  },
];

function findHardcodedSecrets(content: string): string[] {
  const matches: string[] = [];
  for (const { name, pattern } of SECRET_PATTERNS) {
    if (pattern.test(content)) {
      matches.push(name);
    }
  }
  return matches;
}

interface N8nNode {
  name: string;
  type: string;
  retryOnFail?: boolean;
  maxTries?: number;
  parameters?: Record<string, unknown>;
}

interface N8nWorkflow {
  name: string;
  nodes: N8nNode[];
  connections: Record<string, unknown>;
  settings?: {
    errorWorkflow?: string;
    [key: string]: unknown;
  };
}

function readWorkflow(filename: string): { raw: string; parsed: N8nWorkflow } {
  const filePath = path.join(ROOT, "n8n/workflows", filename);
  const raw = fs.readFileSync(filePath, "utf8");
  const parsed = JSON.parse(raw) as N8nWorkflow;
  return { raw, parsed };
}

describe("n8n workflows, docker-compose, and secret-leak check", () => {
  it("catches synthetic hardcoded secrets in negative test", () => {
    expect(
      findHardcodedSecrets(`const key = 'sk_live_${"synthetic1234567890abcdef"}';`)
    ).toContain("Stripe/Clerk live key");
    expect(
      findHardcodedSecrets("N8N_SHARED_SECRET=my-hardcoded-secret-123")
    ).toContain("Hardcoded secret env assignment");
    expect(findHardcodedSecrets("N8N_SHARED_SECRET=")).toEqual([]);
    expect(findHardcodedSecrets("N8N_SHARED_SECRET=${N8N_SHARED_SECRET}")).toEqual(
      []
    );
  });

  it("validates .env.example contains required n8n/HMAC/notification vars and zero secrets", () => {
    const envExample = fs.readFileSync(path.join(ROOT, ".env.example"), "utf8");
    expect(findHardcodedSecrets(envExample)).toEqual([]);
    expect(envExample).toContain("N8N_WEBHOOK_URL=");
    expect(envExample).toContain("N8N_SHARED_SECRET=");
    expect(envExample).toContain("NOTIFICATION_WEBHOOK_URL=");
    expect(envExample).toContain("LENDLOOP_CONVEX_SITE_URL=");
  });

  it("validates docker-compose.yml exists, configures n8n, and contains zero secrets", () => {
    const compose = fs.readFileSync(
      path.join(ROOT, "docker-compose.yml"),
      "utf8"
    );
    expect(findHardcodedSecrets(compose)).toEqual([]);
    expect(compose).toContain("n8nio/n8n");
    expect(compose).toContain("N8N_SHARED_SECRET");
    expect(compose).toContain("NOTIFICATION_WEBHOOK_URL");
    expect(compose).toContain("LENDLOOP_CONVEX_SITE_URL");
  });

  it("validates request-notification.json structure, retries, error wiring, env vars, and zero secrets", () => {
    const { raw, parsed } = readWorkflow("request-notification.json");
    expect(findHardcodedSecrets(raw)).toEqual([]);
    expect(parsed.name).toBeTruthy();
    expect(Array.isArray(parsed.nodes)).toBe(true);
    expect(parsed.nodes.length).toBeGreaterThanOrEqual(2);
    expect(parsed.settings?.errorWorkflow).toBeTruthy();
    expect(raw).toContain("$env.NOTIFICATION_WEBHOOK_URL");

    const httpNodes = parsed.nodes.filter(
      (n) => n.type === "n8n-nodes-base.httpRequest"
    );
    expect(httpNodes.length).toBeGreaterThanOrEqual(1);
    for (const node of httpNodes) {
      expect(node.retryOnFail).toBe(true);
      expect(node.maxTries).toBeGreaterThanOrEqual(2);
    }
  });

  it("validates overdue-reminders.json structure, retries, error wiring, env vars, and zero secrets", () => {
    const { raw, parsed } = readWorkflow("overdue-reminders.json");
    expect(findHardcodedSecrets(raw)).toEqual([]);
    expect(parsed.name).toBeTruthy();
    expect(Array.isArray(parsed.nodes)).toBe(true);
    expect(parsed.nodes.length).toBeGreaterThanOrEqual(3);
    expect(parsed.settings?.errorWorkflow).toBeTruthy();
    expect(raw).toContain("$env.N8N_SHARED_SECRET");
    expect(raw).toContain("$env.LENDLOOP_CONVEX_SITE_URL");
    expect(raw).toContain("/api/n8n/overdue");
    expect(raw).toContain("/api/n8n/reminder-sent");
    expect(raw).toContain("Math.floor(Date.now() / 1000)");
    expect(raw).toContain(".GET./api/n8n/overdue.");
    expect(raw).toContain(".POST./api/n8n/reminder-sent.");
    expect(raw).toContain("$input.all()");
    expect(raw).not.toContain("sha256=");

    const httpNodes = parsed.nodes.filter(
      (n) => n.type === "n8n-nodes-base.httpRequest"
    );
    expect(httpNodes.length).toBeGreaterThanOrEqual(2);
    for (const node of httpNodes) {
      expect(node.retryOnFail).toBe(true);
      expect(node.maxTries).toBeGreaterThanOrEqual(2);
    }
  });

  it("validates error-handler.json structure, retries, env vars, and zero secrets", () => {
    const { raw, parsed } = readWorkflow("error-handler.json");
    expect(findHardcodedSecrets(raw)).toEqual([]);
    expect(parsed.name).toBeTruthy();
    expect(Array.isArray(parsed.nodes)).toBe(true);
    expect(parsed.nodes.length).toBeGreaterThanOrEqual(2);
    expect(raw).toContain("$env.N8N_SHARED_SECRET");
    expect(raw).toContain("$env.LENDLOOP_CONVEX_SITE_URL");
    expect(raw).toContain("/api/n8n/error");
    expect(raw).toContain("Math.floor(Date.now() / 1000)");
    expect(raw).toContain(".POST./api/n8n/error.");
    expect(raw).toContain("loanId");
    expect(raw).not.toContain("sha256=");

    const httpNodes = parsed.nodes.filter(
      (n) => n.type === "n8n-nodes-base.httpRequest"
    );
    expect(httpNodes.length).toBeGreaterThanOrEqual(1);
    for (const node of httpNodes) {
      expect(node.retryOnFail).toBe(true);
      expect(node.maxTries).toBeGreaterThanOrEqual(2);
    }
  });
});
