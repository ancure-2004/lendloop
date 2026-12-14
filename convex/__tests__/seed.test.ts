/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import schema from "../schema";
import { api, internal } from "../_generated/api";
import { seedDemoData } from "../seed";

const modules = import.meta.glob("../**/*.ts");

type PublicBoardRow = { _id: string; name: string; category: string };

async function countRows(t: ReturnType<typeof convexTest>) {
  return await t.run(async (ctx) => ({
    members: (await ctx.db.query("users").collect()).length,
    toolListings: (await ctx.db.query("tools").collect()).length,
  }));
}

describe("convex/seed seedDemoData", () => {
  it("creates demo Members and Tool Listings across Categories on the Public Board", async () => {
    const t = convexTest(schema, modules);

    await t.mutation(internal.seed.seedDemoData, {});

    const { members } = await countRows(t);
    expect(members).toBe(2);

    const board: PublicBoardRow[] = await t.query(api.tools.listPublic, {});
    expect(board.length).toBeGreaterThanOrEqual(5);
    expect(board.length).toBeLessThanOrEqual(6);

    const categories = new Set(board.map((row) => row.category));
    expect(categories.size).toBeGreaterThanOrEqual(4);
    expect([...categories]).toEqual(
      expect.arrayContaining(["power_tools", "garden", "kitchen", "camping"]),
    );

    expect(new Set(board.map((row) => row._id)).size).toBe(board.length);
    expect(new Set(board.map((row) => row.name)).size).toBe(board.length);
  });

  it("is idempotent: a second run keeps the same rows and Public Board", async () => {
    const t = convexTest(schema, modules);

    await t.mutation(internal.seed.seedDemoData, {});
    const firstCounts = await countRows(t);
    const firstBoard: PublicBoardRow[] = await t.query(api.tools.listPublic, {});

    await t.mutation(internal.seed.seedDemoData, {});

    expect(await countRows(t)).toEqual(firstCounts);
    expect(await t.query(api.tools.listPublic, {})).toEqual(firstBoard);
  });

  it("is an internal mutation, not a public api mutation", () => {
    expect(seedDemoData.isInternal).toBe(true);
    expect(seedDemoData).not.toHaveProperty("isPublic");
  });
});
