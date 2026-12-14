/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import schema from "../schema";
import { api } from "../_generated/api";

const modules = import.meta.glob("../**/*.ts");

describe("convex/health", () => {
  it("ping returns { status: 'ok' } offline", async () => {
    const t = convexTest(schema, modules);
    const result = await t.query(api.health.ping, {});
    expect(result).toEqual({ status: "ok" });
  });

  it("ping rejects empty echo string", async () => {
    const t = convexTest(schema, modules);
    await expect(t.query(api.health.ping, { echo: "   " })).rejects.toThrow(
      "echo must be non-empty when provided"
    );
  });
});
