/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import schema from "../schema";
import { api } from "../_generated/api";

const modules = import.meta.glob("../**/*.ts");

const aliceIdentity = {
  subject: "sub_alice",
  email: "alice@example.com",
  name: "Alice",
};

const bobIdentity = {
  subject: "sub_bob",
  email: "bob@example.com",
  name: "Bob",
};

function isoDateWithOffset(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

async function seededTest() {
  const t = convexTest(schema, modules);
  const asAlice = t.withIdentity(aliceIdentity);
  const asBob = t.withIdentity(bobIdentity);
  await asAlice.mutation(api.users.syncCurrentUser, {});
  await asBob.mutation(api.users.syncCurrentUser, {});
  const alice = await asAlice.query(api.users.currentUser, {});
  const bob = await asBob.query(api.users.currentUser, {});
  return { t, asAlice, asBob, alice, bob };
}

async function createTool(
  asMember: Awaited<ReturnType<typeof seededTest>>["asAlice"],
  overrides: Partial<{
    name: string;
    category:
      | "power_tools"
      | "garden"
      | "kitchen"
      | "camping"
      | "automotive"
      | "electronics"
      | "other";
    condition: "like_new" | "good" | "fair";
    description: string;
  }> = {},
) {
  return await asMember.mutation(api.tools.create, {
    name: "Drill",
    category: "power_tools",
    condition: "good",
    description: "Cordless drill",
    ...overrides,
  });
}

describe("convex/tools listPublic", () => {
  it("returns strictly { _id, name, category } for available Tool Listings", async () => {
    const { t, asAlice } = await seededTest();
    const drill = await createTool(asAlice);
    const rake = await createTool(asAlice, {
      name: "Rake",
      category: "garden",
      condition: "fair",
      description: "Leaf rake",
    });

    const rows = await t.query(api.tools.listPublic, {});

    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(Object.keys(row).sort()).toEqual(["_id", "category", "name"]);
    }
    expect(rows).toEqual(
      expect.arrayContaining([
        { _id: drill, name: "Drill", category: "power_tools" },
        { _id: rake, name: "Rake", category: "garden" },
      ]),
    );
    expect(JSON.stringify(rows)).not.toContain("alice@example.com");
    expect(JSON.stringify(rows)).not.toContain("sub_alice");
  });

  it("hides a Tool Listing covered by an approved Loan today", async () => {
    const { t, asAlice, alice, bob } = await seededTest();
    const drill = await createTool(asAlice);
    await t.run(async (ctx) => {
      await ctx.db.insert("loans", {
        toolId: drill,
        lenderId: alice._id,
        borrowerId: bob._id,
        startDate: isoDateWithOffset(-1),
        endDate: isoDateWithOffset(1),
        status: "approved",
      });
    });

    const rows = await t.query(api.tools.listPublic, {});

    expect(rows).toEqual([]);
  });

  it("keeps a Tool Listing visible once an approved Loan's dates have passed", async () => {
    const { t, asAlice, alice, bob } = await seededTest();
    const drill = await createTool(asAlice);
    await t.run(async (ctx) => {
      await ctx.db.insert("loans", {
        toolId: drill,
        lenderId: alice._id,
        borrowerId: bob._id,
        startDate: isoDateWithOffset(-5),
        endDate: isoDateWithOffset(-2),
        status: "approved",
      });
    });

    const rows = await t.query(api.tools.listPublic, {});

    expect(rows).toEqual([
      { _id: drill, name: "Drill", category: "power_tools" },
    ]);
  });
});

describe("convex/tools listBrowse", () => {
  it("rejects unauthenticated callers", async () => {
    const { t } = await seededTest();
    await expect(t.query(api.tools.listBrowse, {})).rejects.toThrow(
      "Authentication required",
    );
  });

  it("returns tool fields, Availability and lender trust without email or subject", async () => {
    const { t, asAlice, asBob, alice } = await seededTest();
    await createTool(asAlice);
    await t.run(async (ctx) => {
      await ctx.db.patch(alice._id, { isTrustedLender: true });
    });

    const rows = await asBob.query(api.tools.listBrowse, {});

    expect(rows).toHaveLength(1);
    expect(Object.keys(rows[0]).sort()).toEqual([
      "_id",
      "availability",
      "category",
      "condition",
      "description",
      "lenderDisplayName",
      "lenderIsTrusted",
      "name",
      "ownerId",
    ]);
    expect(rows[0]).toMatchObject({
      name: "Drill",
      category: "power_tools",
      condition: "good",
      description: "Cordless drill",
      availability: "available",
      lenderDisplayName: "Alice",
      lenderIsTrusted: true,
    });
    expect(JSON.stringify(rows)).not.toContain("alice@example.com");
    expect(JSON.stringify(rows)).not.toContain("sub_alice");
  });

  it("filters by Category", async () => {
    const { asAlice, asBob } = await seededTest();
    await createTool(asAlice);
    const rake = await createTool(asAlice, {
      name: "Rake",
      category: "garden",
      condition: "fair",
      description: "Leaf rake",
    });

    const rows = await asBob.query(api.tools.listBrowse, { category: "garden" });

    expect(rows).toHaveLength(1);
    expect(rows[0]._id).toBe(rake);
    expect(rows[0].category).toBe("garden");
  });

  it("marks a Tool Listing borrowed while an approved Loan covers today", async () => {
    const { t, asAlice, asBob, alice, bob } = await seededTest();
    const drill = await createTool(asAlice);
    await t.run(async (ctx) => {
      await ctx.db.insert("loans", {
        toolId: drill,
        lenderId: alice._id,
        borrowerId: bob._id,
        startDate: isoDateWithOffset(-1),
        endDate: isoDateWithOffset(1),
        status: "approved",
      });
    });

    const rows = await asBob.query(api.tools.listBrowse, {});

    expect(rows[0].availability).toBe("borrowed");
  });
});

describe("convex/tools listMine", () => {
  it("returns only the caller's Tool Listings with Availability", async () => {
    const { asAlice, asBob } = await seededTest();
    const drill = await createTool(asAlice);
    const rake = await createTool(asAlice, {
      name: "Rake",
      category: "garden",
      condition: "fair",
      description: "Leaf rake",
    });
    await createTool(asBob, { name: "Saw", description: "Hand saw" });

    const rows = await asAlice.query(api.tools.listMine, {});

    expect(rows.map((row: { _id: string }) => row._id).sort()).toEqual(
      [drill, rake].sort(),
    );
    for (const row of rows) {
      expect(row.availability).toBe("available");
    }
  });

  it("rejects unauthenticated callers", async () => {
    const { t } = await seededTest();
    await expect(t.query(api.tools.listMine, {})).rejects.toThrow(
      "Authentication required",
    );
  });
});

describe("convex/tools create", () => {
  it("rejects unauthenticated callers", async () => {
    const { t } = await seededTest();
    await expect(
      t.mutation(api.tools.create, {
        name: "Drill",
        category: "power_tools",
        condition: "good",
        description: "Cordless drill",
      }),
    ).rejects.toThrow("Authentication required");
  });

  it("creates a Tool Listing owned by the caller", async () => {
    const { asAlice, asBob, alice } = await seededTest();
    await createTool(asAlice);

    const mine = await asAlice.query(api.tools.listMine, {});
    expect(mine).toHaveLength(1);
    expect(mine[0].ownerId).toBe(alice._id);
    expect(mine[0]).toMatchObject({
      name: "Drill",
      category: "power_tools",
      condition: "good",
      description: "Cordless drill",
    });

    expect(await asBob.query(api.tools.listMine, {})).toEqual([]);
  });

  it("rejects a blank name or description", async () => {
    const { asAlice } = await seededTest();
    await expect(
      asAlice.mutation(api.tools.create, {
        name: "   ",
        category: "power_tools",
        condition: "good",
        description: "Cordless drill",
      }),
    ).rejects.toThrow("name must be non-empty");
    await expect(
      asAlice.mutation(api.tools.create, {
        name: "Drill",
        category: "power_tools",
        condition: "good",
        description: "  ",
      }),
    ).rejects.toThrow("description must be non-empty");
  });

});

describe("convex/tools update", () => {
  it("lets the owner update their Tool Listing", async () => {
    const { asAlice } = await seededTest();
    const drill = await createTool(asAlice);

    await asAlice.mutation(api.tools.update, {
      toolId: drill,
      name: "Impact Driver",
      category: "automotive",
      condition: "like_new",
      description: "18V impact driver",
    });

    const [mine] = await asAlice.query(api.tools.listMine, {});
    expect(mine).toMatchObject({
      _id: drill,
      name: "Impact Driver",
      category: "automotive",
      condition: "like_new",
      description: "18V impact driver",
    });
  });

  it("rejects another Member editing the Tool Listing", async () => {
    const { asAlice, asBob } = await seededTest();
    const drill = await createTool(asAlice);

    await expect(
      asBob.mutation(api.tools.update, { toolId: drill, name: "Stolen" }),
    ).rejects.toThrow("Only the Lender can update this Tool Listing");

    const [mine] = await asAlice.query(api.tools.listMine, {});
    expect(mine.name).toBe("Drill");
  });

  it("rejects a blank name on update", async () => {
    const { asAlice } = await seededTest();
    const drill = await createTool(asAlice);

    await expect(
      asAlice.mutation(api.tools.update, { toolId: drill, name: " " }),
    ).rejects.toThrow("name must be non-empty");
  });
});

describe("convex/tools remove", () => {
  it("rejects unauthenticated callers", async () => {
    const { t, asAlice } = await seededTest();
    const drill = await createTool(asAlice);
    await expect(t.mutation(api.tools.remove, { toolId: drill })).rejects.toThrow(
      "Authentication required",
    );
  });

  it("lets the owner delete their Tool Listing", async () => {
    const { t, asAlice } = await seededTest();
    const drill = await createTool(asAlice);

    await asAlice.mutation(api.tools.remove, { toolId: drill });

    expect(await asAlice.query(api.tools.listMine, {})).toEqual([]);
    expect(await t.query(api.tools.listPublic, {})).toEqual([]);
  });

  it("rejects another Member deleting the Tool Listing", async () => {
    const { t, asAlice, asBob } = await seededTest();
    const drill = await createTool(asAlice);

    await expect(
      asBob.mutation(api.tools.remove, { toolId: drill }),
    ).rejects.toThrow("Only the Lender can remove this Tool Listing");

    expect(await t.query(api.tools.listPublic, {})).toHaveLength(1);
  });

  it("rejects deleting a Tool Listing with an active approved Loan", async () => {
    const { t, asAlice, alice, bob } = await seededTest();
    const drill = await createTool(asAlice);
    await t.run(async (ctx) => {
      await ctx.db.insert("loans", {
        toolId: drill,
        lenderId: alice._id,
        borrowerId: bob._id,
        startDate: isoDateWithOffset(-1),
        endDate: isoDateWithOffset(3),
        status: "approved",
      });
    });

    await expect(
      asAlice.mutation(api.tools.remove, { toolId: drill }),
    ).rejects.toThrow("Cannot remove a Tool Listing with an active approved Loan");

    expect(await asAlice.query(api.tools.listMine, {})).toHaveLength(1);
  });

  it("cancels pending Loans before deleting", async () => {
    const { t, asAlice, alice, bob } = await seededTest();
    const drill = await createTool(asAlice);
    const pendingLoanId = await t.run(async (ctx) =>
      ctx.db.insert("loans", {
        toolId: drill,
        lenderId: alice._id,
        borrowerId: bob._id,
        startDate: isoDateWithOffset(2),
        endDate: isoDateWithOffset(4),
        status: "pending",
      }),
    );

    await asAlice.mutation(api.tools.remove, { toolId: drill });

    const loan = await t.run(async (ctx) => ctx.db.get(pendingLoanId));
    expect(loan?.status).toBe("cancelled");
    expect(await asAlice.query(api.tools.listMine, {})).toEqual([]);
  });
});
