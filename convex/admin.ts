import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireAdmin } from "./users";

type Member = Awaited<ReturnType<typeof requireAdmin>>;

type ToolDoc = {
  _id: string;
  name: string;
};

type MemberDoc = {
  _id: string;
  displayName: string;
};

type RequireAdminContext = Parameters<typeof requireAdmin>[0];

const REMOVED_BY_ADMIN = "Removed by admin";

async function requireAdminMember(ctx: unknown): Promise<Member> {
  return await requireAdmin(ctx as RequireAdminContext);
}

/**
 * All Loans, regardless of Member, with the Tool Listing name and both
 * Members' display names for the Admin tab. Tool Listings removed by an Admin
 * no longer exist, so their name falls back to null while the Loan is kept
 * as an audit record.
 */
export const listAllLoans = query({
  args: {},
  handler: async (ctx) => {
    await requireAdminMember(ctx);
    const loans = await ctx.db.query("loans").collect();

    return await Promise.all(
      loans.map(async (loan) => {
        const [tool, lender, borrower] = await Promise.all([
          ctx.db.get(loan.toolId),
          ctx.db.get(loan.lenderId),
          ctx.db.get(loan.borrowerId),
        ]);
        const toolDoc = tool as ToolDoc | null;
        const lenderDoc = lender as MemberDoc | null;
        const borrowerDoc = borrower as MemberDoc | null;

        return {
          _id: loan._id,
          toolId: loan.toolId,
          toolName: toolDoc?.name ?? null,
          lenderId: loan.lenderId,
          lenderDisplayName: lenderDoc?.displayName ?? null,
          borrowerId: loan.borrowerId,
          borrowerDisplayName: borrowerDoc?.displayName ?? null,
          startDate: loan.startDate,
          endDate: loan.endDate,
          status: loan.status,
          cancelReason: loan.cancelReason,
        };
      }),
    );
  },
});

/**
 * Removes any Lender's Tool Listing. Pending and approved Loans are cancelled
 * first so no active commitment or pending request is left pointing at a
 * missing Tool Listing.
 */
export const removeTool = mutation({
  args: {
    toolId: v.id("tools"),
  },
  handler: async (ctx, args) => {
    await requireAdminMember(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) {
      throw new Error("Tool Listing not found");
    }

    const loans = await ctx.db
      .query("loans")
      .withIndex("by_tool", (q) => q.eq("toolId", args.toolId))
      .collect();

    for (const loan of loans) {
      if (loan.status === "pending" || loan.status === "approved") {
        await ctx.db.patch(loan._id, {
          status: "cancelled",
          cancelReason: REMOVED_BY_ADMIN,
        });
      }
    }

    await ctx.db.delete(args.toolId);
    return args.toolId;
  },
});

/**
 * Sets a Member's Trusted Lender status when the boolean is given, otherwise
 * flips it. Returns the resulting value so the Admin UI can reflect it.
 */
export const toggleTrustedLender = mutation({
  args: {
    userId: v.id("users"),
    isTrustedLender: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    await requireAdminMember(ctx);
    const member = (await ctx.db.get(args.userId)) as
      | (MemberDoc & { isTrustedLender: boolean })
      | null;
    if (!member) {
      throw new Error("Member not found");
    }

    const isTrustedLender =
      args.isTrustedLender !== undefined
        ? args.isTrustedLender
        : !member.isTrustedLender;

    await ctx.db.patch(args.userId, { isTrustedLender });
    return { userId: args.userId, isTrustedLender };
  },
});

/**
 * Updates a Member's displayName, role, or isTrustedLender status.
 */
export const updateUser = mutation({
  args: {
    userId: v.id("users"),
    displayName: v.optional(v.string()),
    role: v.optional(v.union(v.literal("admin"), v.literal("user"))),
    isTrustedLender: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    await requireAdminMember(ctx);
    const member = await ctx.db.get(args.userId);
    if (!member) {
      throw new Error("Member not found");
    }

    const patch: Record<string, unknown> = {};
    if (args.displayName !== undefined) patch.displayName = args.displayName.trim();
    if (args.role !== undefined) patch.role = args.role;
    if (args.isTrustedLender !== undefined) patch.isTrustedLender = args.isTrustedLender;

    await ctx.db.patch(args.userId, patch);
    return args.userId;
  },
});

/**
 * Deletes a Member, cancelling their active/pending Loans and removing their Tool Listings.
 */
export const deleteUser = mutation({
  args: {
    userId: v.id("users"),
  },
  handler: async (ctx, args) => {
    const admin = await requireAdminMember(ctx);
    if (admin._id === args.userId) {
      throw new Error("Cannot delete your own admin account");
    }
    const member = await ctx.db.get(args.userId);
    if (!member) {
      throw new Error("Member not found");
    }

    const tools = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", args.userId))
      .collect();
    for (const tool of tools) {
      const toolLoans = await ctx.db
        .query("loans")
        .withIndex("by_tool", (q) => q.eq("toolId", tool._id))
        .collect();
      for (const loan of toolLoans) {
        if (loan.status === "pending" || loan.status === "approved") {
          await ctx.db.patch(loan._id, {
            status: "cancelled",
            cancelReason: REMOVED_BY_ADMIN,
          });
        }
      }
      await ctx.db.delete(tool._id);
    }

    const borrowedLoans = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", args.userId))
      .collect();
    for (const loan of borrowedLoans) {
      if (loan.status === "pending" || loan.status === "approved") {
        await ctx.db.patch(loan._id, {
          status: "cancelled",
          cancelReason: "Member removed by admin",
        });
      }
    }

    await ctx.db.delete(args.userId);
    return args.userId;
  },
});

/**
 * Cancels any pending or approved Loan on behalf of an Admin.
 */
export const cancelLoan = mutation({
  args: {
    loanId: v.id("loans"),
  },
  handler: async (ctx, args) => {
    await requireAdminMember(ctx);
    const loan = await ctx.db.get(args.loanId);
    if (!loan) {
      throw new Error("Loan not found");
    }
    if (loan.status !== "pending" && loan.status !== "approved") {
      throw new Error("Only pending or approved loans can be cancelled");
    }
    await ctx.db.patch(args.loanId, {
      status: "cancelled",
      cancelReason: "Cancelled by admin",
    });
    return args.loanId;
  },
});
