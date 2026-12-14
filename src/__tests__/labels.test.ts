import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import {
  AVAILABILITY_BADGE_CLASSES,
  AVAILABILITY_LABELS,
  CATEGORY_LABELS,
  CONDITION_LABELS,
  LOAN_STATUS_BADGE_CLASSES,
  LOAN_STATUS_LABELS,
  type Availability,
  type Category,
  type Condition,
  type LoanStatus,
} from "../lib/labels";

describe("src/lib/labels", () => {
  it("provides non-empty labels for all Category, Condition, Availability, and LoanStatus values", () => {
    const categories: Category[] = [
      "power_tools",
      "garden",
      "kitchen",
      "camping",
      "automotive",
      "electronics",
      "other",
    ];
    for (const c of categories) {
      expect(CATEGORY_LABELS[c].length).toBeGreaterThan(0);
    }

    const conditions: Condition[] = ["like_new", "good", "fair"];
    for (const cond of conditions) {
      expect(CONDITION_LABELS[cond].length).toBeGreaterThan(0);
    }

    const availabilities: Availability[] = ["available", "borrowed"];
    for (const a of availabilities) {
      expect(AVAILABILITY_LABELS[a].length).toBeGreaterThan(0);
      expect(AVAILABILITY_BADGE_CLASSES[a].length).toBeGreaterThan(0);
    }

    const statuses: LoanStatus[] = [
      "pending",
      "approved",
      "declined",
      "returned",
      "cancelled",
    ];
    for (const s of statuses) {
      expect(LOAN_STATUS_LABELS[s].length).toBeGreaterThan(0);
      expect(LOAN_STATUS_BADGE_CLASSES[s].length).toBeGreaterThan(0);
    }
  });

  it("renders a badge element in jsdom", () => {
    render(
      createElement(
        "span",
        { className: AVAILABILITY_BADGE_CLASSES.available },
        AVAILABILITY_LABELS.available
      )
    );
    const badge = screen.getByText("Available");
    expect(badge).toBeInTheDocument();
    expect(badge.className).toContain("emerald");
  });
});
