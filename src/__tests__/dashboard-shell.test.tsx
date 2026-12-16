// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { getFunctionName } from "convex/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const useQueryMock = vi.fn();

vi.mock("convex/react", () => ({
  useQuery: (query: unknown) => useQueryMock(query),
  useMutation: () => vi.fn(),
}));

vi.mock("@clerk/nextjs", () => ({
  UserButton: () => <div data-testid="user-button" />,
}));

vi.mock("../components/BrowseToolsTab", () => ({
  BrowseToolsTab: () => <div>BrowseToolsTab</div>,
}));

vi.mock("../components/MyListingsTab", () => ({
  MyListingsTab: () => <div>MyListingsTab</div>,
}));

vi.mock("../components/LoansTabs", () => ({
  MyRequestsTab: () => <div>MyRequestsTab</div>,
  IncomingRequestsTab: () => <div>IncomingRequestsTab</div>,
}));

vi.mock("../components/AdminTab", () => ({
  AdminTab: () => <div>AdminTab</div>,
}));

process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY = "pk_test_123";
process.env.NEXT_PUBLIC_CONVEX_URL = "https://example.convex.cloud";

const { default: DashboardPage } = await import("../app/dashboard/page");

describe("DashboardPage shell", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useQueryMock.mockImplementation((query: unknown) => {
      const name = getFunctionName(query as Parameters<typeof getFunctionName>[0]);
      if (name === "users:currentUser") {
        return { _id: "member_1", role: "member" };
      }
      if (name === "loans:listIncoming") {
        return [
          { _id: "loan_1", status: "pending" },
          { _id: "loan_2", status: "approved" },
          { _id: "loan_3", status: "pending" },
        ];
      }
      return undefined;
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("links tablist, tab, and tabpanel with ARIA attributes and 44px touch targets", () => {
    render(<DashboardPage />);

    const tablist = screen.getByRole("tablist", { name: "Dashboard tabs" });
    expect(tablist).toBeTruthy();

    const tabs = screen.getAllByRole("tab");
    expect(tabs).toHaveLength(4);

    for (const tab of tabs) {
      expect(tab.id).toBeTruthy();
      expect(tab.getAttribute("aria-controls")).toBeTruthy();
      expect(tab.className).toContain("min-h-[44px]");
    }

    const activeTab = screen.getByRole("tab", { name: "Browse Tools" });
    expect(activeTab.getAttribute("aria-selected")).toBe("true");

    const panel = screen.getByRole("tabpanel");
    expect(panel.getAttribute("aria-labelledby")).toBe(activeTab.id);
    expect(panel.id).toBe(activeTab.getAttribute("aria-controls"));
  });

  it("supports Left, Right, Home, and End arrow-key navigation across tabs", () => {
    render(<DashboardPage />);

    const browseTab = screen.getByRole("tab", { name: "Browse Tools" });
    const listingsTab = screen.getByRole("tab", { name: "My Listings" });
    const incomingTab = screen.getByRole("tab", { name: /Incoming Requests/ });

    browseTab.focus();
    fireEvent.keyDown(browseTab, { key: "ArrowRight" });
    expect(listingsTab.getAttribute("aria-selected")).toBe("true");

    fireEvent.keyDown(listingsTab, { key: "End" });
    expect(incomingTab.getAttribute("aria-selected")).toBe("true");

    fireEvent.keyDown(incomingTab, { key: "ArrowRight" });
    expect(browseTab.getAttribute("aria-selected")).toBe("true");

    fireEvent.keyDown(browseTab, { key: "ArrowLeft" });
    expect(incomingTab.getAttribute("aria-selected")).toBe("true");

    fireEvent.keyDown(incomingTab, { key: "Home" });
    expect(browseTab.getAttribute("aria-selected")).toBe("true");
  });

  it("renders a tabular-nums pending-count badge on Incoming Requests when pending loans > 0", () => {
    render(<DashboardPage />);

    const incomingTab = screen.getByRole("tab", { name: /Incoming Requests/ });
    const badge = incomingTab.querySelector(".tabular-nums");
    expect(badge).toBeTruthy();
    expect(badge?.textContent).toBe("2");
  });
});
