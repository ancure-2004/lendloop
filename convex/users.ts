import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import {
  internalMutation,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";

type Role = "user" | "admin";
type GuardCtx = QueryCtx | MutationCtx;

const roleValidator = v.union(v.literal("user"), v.literal("admin"));

function parseAdminEmails(raw: string | undefined): Set<string> {
  if (!raw) {
    return new Set();
  }
  return new Set(
    raw
      .split(",")
      .map((entry) => entry.trim().toLowerCase())
      .filter((entry) => entry.length > 0),
  );
}

function resolveRole(email: string): Role {
  const admins = parseAdminEmails(process.env.ADMIN_EMAILS);
  return admins.has(email.trim().toLowerCase()) ? "admin" : "user";
}

export async function requireUser(ctx: GuardCtx): Promise<Doc<"users">> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new Error("Authentication required");
  }

  const user = await ctx.db
    .query("users")
    .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
    .unique();

  if (!user) {
    throw new Error("Member not found. Please sync first.");
  }

  return user;
}

export async function requireAdmin(ctx: GuardCtx): Promise<Doc<"users">> {
  const user = await requireUser(ctx);
  if (user.role !== "admin") {
    throw new Error("Admin access required");
  }
  return user;
}

export const syncCurrentUser = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Authentication required");
    }

    const email = identity.email;
    if (!email) {
      throw new Error("Authenticated identity is missing an email");
    }

    const displayName = identity.name ?? email;

    const existing = await ctx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, {
        email,
        displayName,
      });
      return existing._id;
    }

    const role = resolveRole(email);
    const userId = await ctx.db.insert("users", {
      subject: identity.subject,
      email,
      displayName,
      role,
      isTrustedLender: false,
    });

    return userId;
  },
});

export const currentUser = query({
  args: {},
  handler: async (ctx) => {
    return await requireUser(ctx);
  },
});

export const listMembers = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const members = await ctx.db.query("users").collect();
    return members.map((m) => ({
      _id: m._id,
      displayName: m.displayName,
      role: m.role,
      isTrustedLender: m.isTrustedLender,
    }));
  },
});

export const setRole = internalMutation({
  args: {
    userId: v.id("users"),
    role: roleValidator,
  },
  handler: async (ctx, args) => {
    const user = await ctx.db.get(args.userId);
    if (!user) {
      throw new Error("Member not found");
    }
    await ctx.db.patch(args.userId, { role: args.role });
    return args.userId;
  },
});
