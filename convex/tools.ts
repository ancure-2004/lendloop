import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireUser } from "./users";

type Category =
  | "power_tools"
  | "garden"
  | "kitchen"
  | "camping"
  | "automotive"
  | "electronics"
  | "other";

type Condition = "like_new" | "good" | "fair";

type Availability = "available" | "borrowed";

type LoanStatus = "pending" | "approved" | "declined" | "returned" | "cancelled";

type LoanDoc = {
  _id: string;
  toolId: string;
  startDate: string;
  endDate: string;
  status: LoanStatus;
};

type LoanReader = {
  db: {
    query: (table: "loans") => {
      collect: () => Promise<LoanDoc[]>;
    };
  };
};

const categoryValidator = v.union(
  v.literal("power_tools"),
  v.literal("garden"),
  v.literal("kitchen"),
  v.literal("camping"),
  v.literal("automotive"),
  v.literal("electronics"),
  v.literal("other"),
);

const conditionValidator = v.union(
  v.literal("like_new"),
  v.literal("good"),
  v.literal("fair"),
);

type RequireUserContext = Parameters<typeof requireUser>[0];

const REMOVED_BY_LENDER = "Tool Listing removed by its Lender";
const REMOVED_BY_ADMIN = "Tool Listing removed by an Admin";

async function requireMember(ctx: unknown) {
  return await requireUser(ctx as RequireUserContext);
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * A Tool Listing is borrowed only while an approved Loan's date range
 * (inclusive, `YYYY-MM-DD`) covers today.
 */
async function loadBorrowedToolIds(ctx: LoanReader): Promise<Set<string>> {
  const today = todayIsoDate();
  const loans = await ctx.db.query("loans").collect();
  const borrowed = new Set<string>();
  for (const loan of loans) {
    if (
      loan.status === "approved" &&
      loan.startDate <= today &&
      today <= loan.endDate
    ) {
      borrowed.add(loan.toolId);
    }
  }
  return borrowed;
}

function availabilityOf(toolId: string, borrowed: Set<string>): Availability {
  return borrowed.has(toolId) ? "borrowed" : "available";
}

function requireNonEmpty(value: string, field: "name" | "description"): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new Error(`${field} must be non-empty`);
  }
  return trimmed;
}

export const listPublic = query({
  args: {},
  handler: async (ctx) => {
    const borrowed = await loadBorrowedToolIds(ctx);
    const tools = await ctx.db.query("tools").collect();
    return tools
      .filter((tool) => !borrowed.has(tool._id))
      .map((tool) => ({
        _id: tool._id,
        name: tool.name,
        category: tool.category,
      }));
  },
});

export const listBrowse = query({
  args: {
    category: v.optional(categoryValidator),
  },
  handler: async (ctx, args) => {
    await requireMember(ctx);
    const borrowed = await loadBorrowedToolIds(ctx);
    const category = args.category;
    const tools = category
      ? await ctx.db
          .query("tools")
          .withIndex("by_category", (q) => q.eq("category", category))
          .collect()
      : await ctx.db.query("tools").collect();

    return await Promise.all(
      tools.map(async (tool) => {
        const lender = await ctx.db.get(tool.ownerId);
        if (!lender) {
          throw new Error("Lender not found for Tool Listing");
        }
        return {
          _id: tool._id,
          name: tool.name,
          category: tool.category,
          condition: tool.condition,
          description: tool.description,
          ownerId: tool.ownerId,
          availability: availabilityOf(tool._id, borrowed),
          lenderDisplayName: lender.displayName,
          lenderIsTrusted: lender.isTrustedLender,
        };
      }),
    );
  },
});

export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireMember(ctx);
    const borrowed = await loadBorrowedToolIds(ctx);
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .collect();

    return tools.map((tool) => ({
      _id: tool._id,
      name: tool.name,
      category: tool.category,
      condition: tool.condition,
      description: tool.description,
      ownerId: tool.ownerId,
      availability: availabilityOf(tool._id, borrowed),
    }));
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    category: categoryValidator,
    condition: conditionValidator,
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireMember(ctx);
    return await ctx.db.insert("tools", {
      name: requireNonEmpty(args.name, "name"),
      category: args.category,
      condition: args.condition,
      description: requireNonEmpty(args.description, "description"),
      ownerId: user._id,
    });
  },
});

export const update = mutation({
  args: {
    toolId: v.id("tools"),
    name: v.optional(v.string()),
    category: v.optional(categoryValidator),
    condition: v.optional(conditionValidator),
    description: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const user = await requireMember(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) {
      throw new Error("Tool Listing not found");
    }
    if (tool.ownerId !== user._id) {
      throw new Error("Only the Lender can update this Tool Listing");
    }

    const patch: {
      name?: string;
      category?: Category;
      condition?: Condition;
      description?: string;
    } = {};
    if (args.name !== undefined) {
      patch.name = requireNonEmpty(args.name, "name");
    }
    if (args.category !== undefined) {
      patch.category = args.category;
    }
    if (args.condition !== undefined) {
      patch.condition = args.condition;
    }
    if (args.description !== undefined) {
      patch.description = requireNonEmpty(args.description, "description");
    }
    if (Object.keys(patch).length > 0) {
      await ctx.db.patch(args.toolId, patch);
    }
    return args.toolId;
  },
});

export const remove = mutation({
  args: {
    toolId: v.id("tools"),
  },
  handler: async (ctx, args) => {
    const user = await requireMember(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) {
      throw new Error("Tool Listing not found");
    }
    const isLender = tool.ownerId === user._id;
    if (!isLender && user.role !== "admin") {
      // An Admin may remove any Lender's Tool Listing; everyone else may not.
      throw new Error("Only the Lender can remove this Tool Listing");
    }

    const loans = await ctx.db
      .query("loans")
      .withIndex("by_tool", (q) => q.eq("toolId", args.toolId))
      .collect();

    // Any approved Loan is still an active commitment, even if its dates are
    // in the future: the Borrower must be notified before the tool disappears.
    if (loans.some((loan) => loan.status === "approved")) {
      throw new Error("Cannot remove a Tool Listing with an active approved Loan");
    }

    const cancelReason = isLender ? REMOVED_BY_LENDER : REMOVED_BY_ADMIN;
    for (const loan of loans) {
      if (loan.status === "pending") {
        await ctx.db.patch(loan._id, {
          status: "cancelled",
          cancelReason,
        });
      }
    }

    await ctx.db.delete(args.toolId);
    return args.toolId;
  },
});
