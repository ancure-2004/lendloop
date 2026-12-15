import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const role = v.union(v.literal("user"), v.literal("admin"));

const category = v.union(
  v.literal("power_tools"),
  v.literal("garden"),
  v.literal("kitchen"),
  v.literal("camping"),
  v.literal("automotive"),
  v.literal("electronics"),
  v.literal("other"),
);

const condition = v.union(
  v.literal("like_new"),
  v.literal("good"),
  v.literal("fair"),
);

const loanStatus = v.union(
  v.literal("pending"),
  v.literal("approved"),
  v.literal("declined"),
  v.literal("returned"),
  v.literal("cancelled"),
);

const automationDirection = v.union(v.literal("outbound"), v.literal("inbound"));

export default defineSchema({
  users: defineTable({
    subject: v.string(),
    email: v.string(),
    displayName: v.string(),
    role,
    isTrustedLender: v.boolean(),
  })
    .index("by_subject", ["subject"])
    .index("by_email", ["email"]),

  tools: defineTable({
    name: v.string(),
    category,
    condition,
    description: v.string(),
    ownerId: v.id("users"),
  })
    .index("by_owner", ["ownerId"])
    .index("by_category", ["category"]),

  loans: defineTable({
    toolId: v.id("tools"),
    lenderId: v.id("users"),
    borrowerId: v.id("users"),
    startDate: v.string(),
    endDate: v.string(),
    status: loanStatus,
    cancelReason: v.optional(v.string()),
  })
    .index("by_tool", ["toolId"])
    .index("by_lender", ["lenderId"])
    .index("by_borrower", ["borrowerId"])
    .index("by_tool_status", ["toolId", "status"]),

  automationEvents: defineTable({
    loanId: v.id("loans"),
    eventType: v.string(),
    direction: automationDirection,
    status: v.string(),
    reminderDate: v.optional(v.string()),
    workflowName: v.optional(v.string()),
    errorMessage: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_loan", ["loanId"])
    .index("by_loan_type_date", ["loanId", "eventType", "reminderDate"]),
});
