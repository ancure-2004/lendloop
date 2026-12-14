import { internalMutation } from "./_generated/server";

type Category =
  | "power_tools"
  | "garden"
  | "kitchen"
  | "camping"
  | "automotive"
  | "electronics"
  | "other";

type Condition = "like_new" | "good" | "fair";

type DemoMember = {
  subject: string;
  displayName: string;
  email: string;
  isTrustedLender: boolean;
};

type DemoToolListing = {
  lenderSubject: string;
  name: string;
  category: Category;
  condition: Condition;
  description: string;
};

// Demo rows carry stable identities: a Member by `subject` and a Tool Listing
// by its Lender and name. Seeding twice therefore converges on the same rows
// instead of appending copies.
const demoMembers: DemoMember[] = [
  {
    subject: "demo-lender-1",
    displayName: "Demo Lender One",
    email: "demo-lender-1@lendloop.example",
    isTrustedLender: true,
  },
  {
    subject: "demo-lender-2",
    displayName: "Demo Lender Two",
    email: "demo-lender-2@lendloop.example",
    isTrustedLender: false,
  },
];

const demoToolListings: DemoToolListing[] = [
  {
    lenderSubject: "demo-lender-1",
    name: "Cordless Drill",
    category: "power_tools",
    condition: "good",
    description: "18V cordless drill with two batteries.",
  },
  {
    lenderSubject: "demo-lender-2",
    name: "Garden Spade",
    category: "garden",
    condition: "fair",
    description: "Steel garden spade with a wooden handle.",
  },
  {
    lenderSubject: "demo-lender-1",
    name: "Stand Mixer",
    category: "kitchen",
    condition: "like_new",
    description: "Countertop stand mixer with a whisk and dough hook.",
  },
  {
    lenderSubject: "demo-lender-2",
    name: "Camping Stove",
    category: "camping",
    condition: "good",
    description: "Two-burner portable camping stove.",
  },
  {
    lenderSubject: "demo-lender-1",
    name: "Trolley Jack",
    category: "automotive",
    condition: "good",
    description: "Two-tonne trolley jack for home repairs.",
  },
  {
    lenderSubject: "demo-lender-2",
    name: "Projector",
    category: "electronics",
    condition: "like_new",
    description: "Full HD projector with an HDMI cable.",
  },
];

export const seedDemoData = internalMutation({
  args: {},
  handler: async (ctx) => {
    for (const member of demoMembers) {
      const existing = await ctx.db
        .query("users")
        .withIndex("by_subject", (q) => q.eq("subject", member.subject))
        .unique();
      const lenderId = existing
        ? existing._id
        : await ctx.db.insert("users", {
            subject: member.subject,
            email: member.email,
            displayName: member.displayName,
            role: "user",
            isTrustedLender: member.isTrustedLender,
          });

      const existingTools = await ctx.db
        .query("tools")
        .withIndex("by_owner", (q) => q.eq("ownerId", lenderId))
        .collect();
      const existingNames = new Set(existingTools.map((tool) => tool.name));

      const toolsForLender = demoToolListings.filter(
        (tool) => tool.lenderSubject === member.subject,
      );
      for (const tool of toolsForLender) {
        if (existingNames.has(tool.name)) {
          continue;
        }

        await ctx.db.insert("tools", {
          name: tool.name,
          category: tool.category,
          condition: tool.condition,
          description: tool.description,
          ownerId: lenderId,
        });
      }
    }

    return {
      members: demoMembers.length,
      toolListings: demoToolListings.length,
    };
  },
});
