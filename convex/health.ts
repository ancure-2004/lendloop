import { query } from "./_generated/server";
import { v } from "convex/values";

export const ping = query({
  args: {
    echo: v.optional(v.string()),
  },
  handler: async (_ctx, args) => {
    if (args.echo !== undefined && args.echo.trim().length === 0) {
      throw new Error("echo must be non-empty when provided");
    }
    return { status: "ok" as const };
  },
});
