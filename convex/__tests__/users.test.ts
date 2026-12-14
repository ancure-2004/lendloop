/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import schema from "../schema";
import { api, internal } from "../_generated/api";

const modules = import.meta.glob("../**/*.ts");

describe("convex/users", () => {
  it("syncCurrentUser creates a default user Member and currentUser returns it", async () => {
    const t = convexTest(schema, modules);
    const asAlice = t.withIdentity({
      subject: "sub_alice",
      email: "alice@example.com",
      name: "Alice",
    });

    await asAlice.mutation(api.users.syncCurrentUser, {});
    const me = await asAlice.query(api.users.currentUser, {});

    expect(me.subject).toBe("sub_alice");
    expect(me.email).toBe("alice@example.com");
    expect(me.displayName).toBe("Alice");
    expect(me.role).toBe("user");
    expect(me.isTrustedLender).toBe(false);
  });

  it("syncCurrentUser makes the first matching ADMIN_EMAILS Member an admin", async () => {
    const original = process.env.ADMIN_EMAILS;
    process.env.ADMIN_EMAILS = "boss@example.com, admin@example.com";
    try {
      const t = convexTest(schema, modules);
      const asAdmin = t.withIdentity({
        subject: "sub_admin",
        email: "admin@example.com",
        name: "Admin",
      });

      await asAdmin.mutation(api.users.syncCurrentUser, {});
      const me = await asAdmin.query(api.users.currentUser, {});

      expect(me.role).toBe("admin");
      expect(me.isTrustedLender).toBe(false);
    } finally {
      if (original === undefined) {
        delete process.env.ADMIN_EMAILS;
      } else {
        process.env.ADMIN_EMAILS = original;
      }
    }
  });

  it("setRole promotes and demotes a Member (admin-only path uses internal mutation)", async () => {
    const t = convexTest(schema, modules);
    const asAlice = t.withIdentity({
      subject: "sub_alice",
      email: "alice@example.com",
      name: "Alice",
    });

    await asAlice.mutation(api.users.syncCurrentUser, {});
    const before = await asAlice.query(api.users.currentUser, {});
    expect(before.role).toBe("user");

    await t.mutation(internal.users.setRole, {
      userId: before._id,
      role: "admin",
    });
    const promoted = await asAlice.query(api.users.currentUser, {});
    expect(promoted.role).toBe("admin");

    await t.mutation(internal.users.setRole, {
      userId: before._id,
      role: "user",
    });
    const demoted = await asAlice.query(api.users.currentUser, {});
    expect(demoted.role).toBe("user");
  });

  it("rejects unauthenticated callers", async () => {
    const t = convexTest(schema, modules);
    await expect(t.mutation(api.users.syncCurrentUser, {})).rejects.toThrow(
      "Authentication required",
    );
    await expect(t.query(api.users.currentUser, {})).rejects.toThrow(
      "Authentication required",
    );
    await expect(t.query(api.users.listMembers, {})).rejects.toThrow(
      "Authentication required",
    );
  });

  it("rejects a normal user calling listMembers (requireAdmin guard)", async () => {
    const t = convexTest(schema, modules);
    const asUser = t.withIdentity({
      subject: "sub_user",
      email: "user@example.com",
      name: "User",
    });
    await asUser.mutation(api.users.syncCurrentUser, {});

    await expect(asUser.query(api.users.listMembers, {})).rejects.toThrow(
      "Admin access required",
    );
  });
});
