import { v } from "convex/values";
import { mutation, query, internalMutation } from "./_generated/server";

type Role = "user" | "admin";

type StoredUser = {
  _id: string;
  _creationTime: number;
  subject: string;
  email: string;
  displayName: string;
  role: Role;
  isTrustedLender: boolean;
};

type Identity = {
  subject: string;
  email?: string | null;
  name?: string | null;
};

type UserIndexQuery = {
  unique: () => Promise<StoredUser | null>;
};

type UsersQuery = {
  withIndex: (
    indexName: "by_subject",
    indexRange: (q: { eq: (field: "subject", value: string) => unknown }) => unknown,
  ) => UserIndexQuery;
  collect: () => Promise<StoredUser[]>;
};

type DbReader = {
  query: (table: "users") => UsersQuery;
  get: (id: string) => Promise<StoredUser | null>;
};

type DbWriter = DbReader & {
  insert: (
    table: "users",
    value: Omit<StoredUser, "_id" | "_creationTime">,
  ) => Promise<string>;
  patch: (
    id: string,
    value: Partial<Omit<StoredUser, "_id" | "_creationTime">>,
  ) => Promise<void>;
};

type ReadCtx = {
  auth: { getUserIdentity: () => Promise<Identity | null> };
  db: DbReader;
};

type WriteCtx = {
  auth: { getUserIdentity: () => Promise<Identity | null> };
  db: DbWriter;
};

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
  return admins.has(email.toLowerCase()) ? "admin" : "user";
}

export async function requireUser(ctx: ReadCtx): Promise<StoredUser> {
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

export async function requireAdmin(ctx: ReadCtx): Promise<StoredUser> {
  const user = await requireUser(ctx);
  if (user.role !== "admin") {
    throw new Error("Admin access required");
  }
  return user;
}

export const syncCurrentUser = mutation({
  args: {},
  handler: async (ctx) => {
    const writeCtx = ctx as unknown as WriteCtx;
    const identity = await writeCtx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Authentication required");
    }

    const email = identity.email;
    if (!email) {
      throw new Error("Authenticated identity is missing an email");
    }

    const displayName = identity.name ?? email;

    const existing = await writeCtx.db
      .query("users")
      .withIndex("by_subject", (q) => q.eq("subject", identity.subject))
      .unique();

    if (existing) {
      await writeCtx.db.patch(existing._id, {
        email,
        displayName,
      });
      return existing._id;
    }

    const role = resolveRole(email);
    const userId = await writeCtx.db.insert("users", {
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
    return await requireUser(ctx as unknown as ReadCtx);
  },
});

export const listMembers = query({
  args: {},
  handler: async (ctx) => {
    const readCtx = ctx as unknown as ReadCtx;
    await requireAdmin(readCtx);
    const members = await readCtx.db.query("users").collect();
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
    const writeCtx = ctx as unknown as WriteCtx;
    const user = await writeCtx.db.get(args.userId as unknown as string);
    if (!user) {
      throw new Error("Member not found");
    }
    await writeCtx.db.patch(args.userId as unknown as string, { role: args.role });
    return args.userId;
  },
});
