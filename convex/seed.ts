import { internalMutation } from "./_generated/server";
import type { Id } from "./_generated/dataModel";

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

type DemoLoan = {
  toolName: string;
  lenderSubject: string;
  borrowerSubject: string;
  startDate: string;
  endDate: string;
  status: "pending" | "approved" | "returned";
};

const demoMembers: DemoMember[] = [
  { subject: "demo-lender-1", displayName: "Demo Lender One", email: "demo-lender-1@lendloop.example", isTrustedLender: true },
  { subject: "demo-lender-2", displayName: "Demo Lender Two", email: "demo-lender-2@lendloop.example", isTrustedLender: false },
  { subject: "demo-maya", displayName: "Maya Rivera", email: "maya.rivera@lendloop.example", isTrustedLender: true },
  { subject: "demo-devon", displayName: "Devon Kim", email: "devon.kim@lendloop.example", isTrustedLender: true },
  { subject: "demo-carlos", displayName: "Carlos Mendez", email: "carlos.mendez@lendloop.example", isTrustedLender: false },
  { subject: "demo-priya", displayName: "Priya Sharma", email: "priya.sharma@lendloop.example", isTrustedLender: true },
  { subject: "demo-leo", displayName: "Leo Brooks", email: "leo.brooks@lendloop.example", isTrustedLender: false },
  { subject: "demo-hannah", displayName: "Hannah Park", email: "hannah.park@lendloop.example", isTrustedLender: true },
];

const SUBJECTS = demoMembers.map((m) => m.subject);

const TOOL_CATALOG: { category: Category; items: [string, Condition, string][] }[] = [
  {
    category: "power_tools",
    items: [
      ["Cordless Drill", "good", "18V cordless drill with two batteries."],
      ["Random Orbital Sander", "good", "5-inch dust-sealed orbital sander."],
      ["Circular Saw", "like_new", "7-1/4 inch framing circular saw with carbide blade."],
      ["Jigsaw with Scroll Blades", "good", "Variable-speed jigsaw for curved cuts."],
      ["Rotary Hammer Drill", "good", "SDS-plus hammer drill for masonry."],
      ["Oscillating Multi-Tool", "like_new", "Flush-cut and plunge-cut multi-tool."],
      ["Brad Nailer 18Ga", "good", "Cordless 18-gauge finish brad nailer."],
      ["Laser Level", "like_new", "Self-leveling cross-line green laser."],
      ["Heat Gun", "fair", "Dual-temp heat gun for shrink wrap and paint."],
    ],
  },
  {
    category: "garden",
    items: [
      ["Garden Spade", "fair", "Steel garden spade with a wooden handle."],
      ["Telescoping Loppers", "good", "Extendable bypass loppers for thick branches."],
      ["Electric Hedge Trimmer", "like_new", "22-inch dual-action hedge trimmer."],
      ["Long-Handle Post Hole Digger", "fair", "Heavy-duty steel post hole digger."],
      ["Oscillating Lawn Sprinkler", "good", "18-nozzle aluminum lawn sprinkler."],
      ["Wheelbarrow 6 Cu Ft", "good", "Flat-free tire steel tray wheelbarrow."],
      ["Pressure Washer 2000 PSI", "like_new", "Compact electric pressure washer."],
      ["Manual Lawn Aerator", "fair", "Core aerator for compacted turf."],
      ["Folding Pruning Saw", "good", "Triple-ground tooth folding saw."],
    ],
  },
  {
    category: "kitchen",
    items: [
      ["Stand Mixer", "like_new", "Countertop stand mixer with a whisk and dough hook."],
      ["Cast Iron Dutch Oven", "good", "6-quart enameled cast iron Dutch oven."],
      ["Immersion Blender", "like_new", "Stainless steel hand blender with whisk."],
      ["Food Dehydrator", "good", "5-tray adjustable-temp dehydrator."],
      ["Pasta Maker Machine", "like_new", "Manual stainless steel pasta roller."],
      ["Sous Vide Precision Cooker", "like_new", "Wi-Fi immersion circulator."],
      ["12-Cup Food Processor", "good", "Wide-mouth chute food processor."],
      ["Belgian Waffle Maker", "good", "Rotating non-stick waffle iron."],
      ["Digital Kitchen Scale", "like_new", "0.1g precision baking scale."],
    ],
  },
  {
    category: "camping",
    items: [
      ["Camping Stove", "good", "Two-burner portable camping stove."],
      ["4-Person Dome Tent", "good", "Weatherproof 3-season family tent."],
      ["Rechargeable LED Lantern", "like_new", "1000-lumen dimmable camp lantern."],
      ["Insulated 45Qt Cooler", "good", "Rotomolded 5-day ice retention cooler."],
      ["Trekking Poles Pair", "like_new", "Collapsible aluminum cork-grip poles."],
      ["Portable Hammock", "good", "Double parachute nylon hammock with straps."],
      ["Sleeping Pad", "like_new", "Ultralight insulated R-4.2 sleeping pad."],
      ["Water Filter Pump", "good", "0.1-micron backcountry water purifier."],
      ["Folding Camp Chairs (2x)", "good", "Pair of compact aluminum camp chairs."],
    ],
  },
  {
    category: "automotive",
    items: [
      ["Trolley Jack", "good", "Two-tonne trolley jack for home repairs."],
      ["OBD2 Diagnostic Scanner", "like_new", "Live-data code reader and reset tool."],
      ["Digital Torque Wrench", "like_new", "1/2-inch drive 10-150 ft-lb torque wrench."],
      ["12V Tire Inflator", "good", "Auto-shutoff digital air compressor."],
      ["Battery Jump Starter", "like_new", "2000A lithium portable jump pack."],
      ["Jack Stands Pair", "good", "3-ton double-locking steel jack stands."],
      ["Oil Filter Wrench Set", "fair", "Universal 3-jaw and strap filter wrenches."],
      ["Car Detailing Polisher", "like_new", "6-inch dual-action orbital buffer."],
      ["Heavy Duty Jumper Cables", "good", "20ft 4-gauge copper jumper cables."],
    ],
  },
  {
    category: "electronics",
    items: [
      ["Projector", "like_new", "Full HD projector with an HDMI cable."],
      ["Studio Ring Light", "like_new", "18-inch bi-color LED ring light with tripod."],
      ["USB Condenser Microphone", "good", "Cardioid podcasting mic with boom arm."],
      ["Label Maker", "like_new", "Bluetooth thermal label printer."],
      ["Digital Multimeter", "good", "Auto-ranging true-RMS multimeter."],
      ["Stud Finder Wall Scanner", "good", "Deep-scan wood, metal, and AC wire finder."],
      ["HDMI Capture Card", "like_new", "4K60 passthrough USB-C capture device."],
      ["Soldering Iron Kit", "good", "Adjustable-temp soldering station."],
      ["Portable Power Station", "like_new", "300Wh LiFePO4 battery generator."],
    ],
  },
];

const demoToolListings: DemoToolListing[] = TOOL_CATALOG.flatMap((group, gIdx) =>
  group.items.map(([name, condition, description], iIdx) => ({
    lenderSubject: SUBJECTS[(gIdx * 3 + iIdx) % SUBJECTS.length],
    name,
    category: group.category,
    condition,
    description,
  })),
);

const demoLoans: DemoLoan[] = [
  { toolName: "Cordless Drill", lenderSubject: "demo-lender-1", borrowerSubject: "demo-maya", startDate: "2026-10-15", endDate: "2026-10-17", status: "pending" },
  { toolName: "Trolley Jack", lenderSubject: "demo-lender-1", borrowerSubject: "demo-carlos", startDate: "2026-10-12", endDate: "2026-10-14", status: "approved" },
  { toolName: "Garden Spade", lenderSubject: "demo-lender-2", borrowerSubject: "demo-devon", startDate: "2026-10-19", endDate: "2026-10-20", status: "pending" },
  { toolName: "Stand Mixer", lenderSubject: "demo-maya", borrowerSubject: "demo-priya", startDate: "2026-10-18", endDate: "2026-10-19", status: "approved" },
  { toolName: "Projector", lenderSubject: "demo-devon", borrowerSubject: "demo-hannah", startDate: "2026-10-05", endDate: "2026-10-07", status: "returned" },
];

export const seedDemoData = internalMutation({
  args: {},
  handler: async (ctx) => {
    const memberIdsBySubject = new Map<string, Id<"users">>();
    const toolIdsByKey = new Map<string, Id<"tools">>();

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
      memberIdsBySubject.set(member.subject, lenderId);

      const existingTools = await ctx.db
        .query("tools")
        .withIndex("by_owner", (q) => q.eq("ownerId", lenderId))
        .collect();
      const existingByName = new Map(existingTools.map((t) => [t.name, t._id]));

      const toolsForLender = demoToolListings.filter(
        (tool) => tool.lenderSubject === member.subject,
      );
      for (const tool of toolsForLender) {
        const existingToolId = existingByName.get(tool.name);
        if (existingToolId) {
          toolIdsByKey.set(`${member.subject}::${tool.name}`, existingToolId);
          continue;
        }

        const insertedToolId = await ctx.db.insert("tools", {
          name: tool.name,
          category: tool.category,
          condition: tool.condition,
          description: tool.description,
          ownerId: lenderId,
        });
        toolIdsByKey.set(`${member.subject}::${tool.name}`, insertedToolId);
      }
    }

    for (const loan of demoLoans) {
      const toolId = toolIdsByKey.get(`${loan.lenderSubject}::${loan.toolName}`);
      const lenderId = memberIdsBySubject.get(loan.lenderSubject);
      const borrowerId = memberIdsBySubject.get(loan.borrowerSubject);
      if (!toolId || !lenderId || !borrowerId) continue;

      const existingLoans = await ctx.db
        .query("loans")
        .withIndex("by_tool", (q) => q.eq("toolId", toolId))
        .collect();
      const alreadyExists = existingLoans.some(
        (l) => l.borrowerId === borrowerId && l.startDate === loan.startDate,
      );
      if (!alreadyExists) {
        await ctx.db.insert("loans", {
          toolId,
          lenderId,
          borrowerId,
          startDate: loan.startDate,
          endDate: loan.endDate,
          status: loan.status,
        });
      }
    }

    return {
      members: demoMembers.length,
      toolListings: demoToolListings.length,
      loans: demoLoans.length,
    };
  },
});
