// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY = "pk_test_123";
  process.env.NEXT_PUBLIC_CONVEX_URL = "https://test.convex.cloud";
});

import DashboardPage from "../app/dashboard/page";

const mockUseQuery = vi.fn();
const mockUseMutation = vi.fn();

vi.mock("../../convex/_generated/api", () => ({
  api: {
    users: {
      currentUser: "users:currentUser",
      listMembers: "users:listMembers",
    },
    admin: {
      listAllLoans: "admin:listAllLoans",
      toggleTrustedLender: "admin:toggleTrustedLender",
      removeTool: "admin:removeTool",
    },
    tools: {
      listBrowse: "tools:listBrowse",
    },
    automation: {
      listFailedEvents: "automation:listFailedEvents",
    },
  },
}));

vi.mock("convex/react", () => ({
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
  useMutation: (...args: unknown[]) => mockUseMutation(...args),
}));

vi.mock("@clerk/nextjs", () => ({
  UserButton: () => <div data-testid="user-button" />,
}));

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
  }: {
    children: React.ReactNode;
    href: string;
  }) => <a href={href}>{children}</a>,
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
  useLatestAutomationByLoan: () => new Map(),
  AutomationActivityBadge: () => null,
}));

const toggleTrustedLenderMock = vi.fn();
const removeToolMock = vi.fn();

function getQueryName(queryRef: unknown): string {
  if (typeof queryRef === "string") {
    return queryRef;
  }
  if (queryRef && typeof queryRef === "object") {
    const symbols = Object.getOwnPropertySymbols(queryRef);
    for (const sym of symbols) {
      const val = (queryRef as Record<symbol, unknown>)[sym];
      if (typeof val === "string") {
        return val;
      }
    }
  }
  return String(queryRef);
}

describe("Dashboard Admin Tab (role-gated)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    toggleTrustedLenderMock.mockResolvedValue({ userId: "u2", isTrustedLender: true });
    removeToolMock.mockResolvedValue("t1");

    mockUseMutation.mockImplementation((mutationRef: unknown) => {
      const name = getQueryName(mutationRef);
      if (name.includes("toggleTrustedLender")) {
        return toggleTrustedLenderMock;
      }
      if (name.includes("removeTool")) {
        return removeToolMock;
      }
      return vi.fn();
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("hides the Admin tab completely when currentUser.role is 'user'", () => {
    mockUseQuery.mockImplementation((queryRef: unknown) => {
      const name = getQueryName(queryRef);
      if (name.includes("currentUser")) {
        return { _id: "u1", displayName: "Alice", role: "user", isTrustedLender: false };
      }
      return [];
    });

    render(<DashboardPage />);

    expect(screen.queryByRole("tab", { name: "Admin" })).not.toBeInTheDocument();
  });

  it("renders Admin tab for 'admin', shows all Loans, toggles Trusted Lender, and removes Tool Listing", async () => {
    mockUseQuery.mockImplementation((queryRef: unknown) => {
      const name = getQueryName(queryRef);
      if (name.includes("currentUser")) {
        return { _id: "u1", displayName: "Admin User", role: "admin", isTrustedLender: true };
      }
      if (name.includes("listAllLoans")) {
        return [
          {
            _id: "loan1",
            toolId: "t1",
            toolName: "Cordless Drill",
            lenderId: "u2",
            lenderDisplayName: "Bob",
            borrowerId: "u3",
            borrowerDisplayName: "Carol",
            startDate: "2026-05-01",
            endDate: "2026-05-03",
            status: "approved",
            cancelReason: undefined,
          },
          {
            _id: "loan2",
            toolId: "t2",
            toolName: null,
            lenderId: "u2",
            lenderDisplayName: "Bob",
            borrowerId: "u3",
            borrowerDisplayName: "Carol",
            startDate: "2026-05-10",
            endDate: "2026-05-12",
            status: "cancelled",
            cancelReason: "Removed by Admin",
          },
        ];
      }
      if (name.includes("listMembers")) {
        return [
          {
            _id: "u2",
            displayName: "Bob",
            role: "user",
            isTrustedLender: false,
          },
        ];
      }
      if (name.includes("listBrowse")) {
        return [
          {
            _id: "t1",
            name: "Cordless Drill",
            category: "power_tools",
            condition: "good",
            lenderDisplayName: "Bob",
          },
        ];
      }
      return [];
    });

    render(<DashboardPage />);

    const adminTab = screen.getByRole("tab", { name: "Admin" });
    expect(adminTab).toBeInTheDocument();
    fireEvent.click(adminTab);

    // Loans table
    expect(screen.getAllByText("Cordless Drill").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Removed tool")).toBeInTheDocument();
    expect(screen.getByText("Removed by Admin")).toBeInTheDocument();
    expect(screen.getAllByText("Bob").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Carol").length).toBeGreaterThanOrEqual(1);

    // Toggle Trusted Lender
    fireEvent.click(screen.getByRole("button", { name: /Users/i }));
    const toggleBtn = screen.getByRole("button", { name: /Trusted Lender/i });
    fireEvent.click(toggleBtn);
    expect(toggleTrustedLenderMock).toHaveBeenCalledWith({
      userId: "u2",
      isTrustedLender: true,
    });

    // Remove Tool Listing
    fireEvent.click(screen.getByRole("button", { name: /Listings/i }));
    const removeBtn = screen.getByRole("button", { name: /Remove listing/i });
    fireEvent.click(removeBtn);
    const confirmRemoveBtn = screen.getByRole("button", { name: /Confirm remove/i });
    fireEvent.click(confirmRemoveBtn);
    expect(removeToolMock).toHaveBeenCalledWith({ toolId: "t1" });
  });
});
