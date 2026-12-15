/// <reference types="vite/client" />
import type { TestConvexForDataModel } from "convex-test";
import type { DataModel } from "../convex/_generated/dataModel";

export type TestInstance = TestConvexForDataModel<DataModel>;

const tracked = new Set<TestInstance>();

/**
 * Loan mutations hand their notification to the scheduler, which convex-test
 * runs on a real timer. Track each test backend so those scheduled functions
 * are drained before the next test replaces the Convex global.
 */
export function trackTest<T extends TestInstance>(t: T): T {
  tracked.add(t);
  return t;
}

/**
 * Runs the scheduled functions that are due now and waits for them to finish.
 * Delayed retries are left pending, exactly as a test that never reasoned
 * about the scheduler would leave them.
 */
export async function drainScheduled(t: TestInstance): Promise<void> {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 1));
    const due = await t.run(async (ctx) => {
      const horizon = Date.now() + 5;
      const jobs = await ctx.db.system.query("_scheduled_functions").collect();
      return jobs.filter(
        (job) =>
          job.state.kind === "inProgress" ||
          (job.state.kind === "pending" && job.scheduledTime <= horizon),
      ).length;
    });
    if (due === 0) {
      return;
    }
  }
}

export async function drainTrackedTests(): Promise<void> {
  for (const t of tracked) {
    await drainScheduled(t);
  }
  tracked.clear();
}
