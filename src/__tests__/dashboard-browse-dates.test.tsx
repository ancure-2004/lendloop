import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { getFunctionName, type FunctionReference } from "convex/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BrowseToolsTab } from "../components/BrowseToolsTab";
import { IncomingRequestsTab, MyRequestsTab } from "../components/LoansTabs";

const mockUseQuery = vi.fn();
const mockUseMutation = vi.fn();

vi.mock("convex/react", () => ({
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
  useMutation: (...args: unknown[]) => mockUseMutation(...args),
}));

const sampleTools = [
  {
    _id: "tool_1",
    name: "Cordless Drill",
    category: "power_tools" as const,
    condition: "like_new" as const,
    description: "18V brushless drill with two batteries.",
    ownerId: "user_lender_1",
    availability: "available" as const,
    lenderDisplayName: "Alice",
    lenderIsTrusted: true,
  },
  {
    _id: "tool_2",
    name: "Garden Shovel",
    category: "garden" as const,
    condition: "good" as const,
    description: "Steel spade for digging.",
    ownerId: "user_me",
    availability: "borrowed" as const,
    lenderDisplayName: "Bob",
    lenderIsTrusted: false,
  },
];

describe("BrowseToolsTab search & min=today date inputs", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mockUseMutation.mockReturnValue(vi.fn());
    mockUseQuery.mockImplementation((queryRef: unknown) => {
      const name = getFunctionName(queryRef as FunctionReference<"query">);
      if (name === "users:currentUser") {
        return { _id: "user_me", displayName: "Bob" };
      }
      if (name === "tools:listBrowse") {
        return sampleTools;
      }
      return undefined;
    });
  });

  it("filters tool listings by name or description using the search input", async () => {
    const user = userEvent.setup();
    render(<BrowseToolsTab />);

    const searchInput = screen.getByPlaceholderText("Search tools...");
    await user.type(searchInput, "spade");

    expect(screen.queryByText("Cordless Drill")).not.toBeInTheDocument();
    expect(screen.getByText("Garden Shovel")).toBeInTheDocument();

    await user.clear(searchInput);
    await user.type(searchInput, "Cordless");

    expect(screen.getByText("Cordless Drill")).toBeInTheDocument();
    expect(screen.queryByText("Garden Shovel")).not.toBeInTheDocument();
  });

  it("sets min=today on startDate and endDate inputs and updates endDate min when startDate changes", async () => {
    const user = userEvent.setup();
    const todayIso = new Date().toISOString().slice(0, 10);
    render(<BrowseToolsTab />);

    await user.click(screen.getByRole("button", { name: "Request to borrow" }));

    const startInput = screen.getByLabelText("Start date");
    const endInput = screen.getByLabelText("End date");

    expect(startInput).toHaveAttribute("min", todayIso);
    expect(endInput).toHaveAttribute("min", todayIso);

    await user.type(startInput, "2099-05-10");
    expect(endInput).toHaveAttribute("min", "2099-05-10");
  });
});

describe("LoansTabs tabular-nums date ranges", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mockUseMutation.mockReturnValue(vi.fn());
    mockUseQuery.mockImplementation((queryRef: unknown) => {
      const name = getFunctionName(queryRef as FunctionReference<"query">);
      if (name === "loans:listMyRequests") {
        return [
          {
            _id: "loan_1",
            toolId: "tool_1",
            toolName: "Cordless Drill",
            lenderDisplayName: "Alice",
            startDate: "2026-12-20",
            endDate: "2026-12-22",
            status: "pending",
          },
        ];
      }
      if (name === "loans:listIncoming") {
        return [
          {
            _id: "loan_2",
            toolId: "tool_2",
            toolName: "Garden Shovel",
            borrowerDisplayName: "Alice",
            startDate: "2026-12-24",
            endDate: "2026-12-26",
            status: "approved",
          },
        ];
      }
      if (name === "automationEvents:listMine") {
        return [];
      }
      return undefined;
    });
  });

  it("applies font-mono tabular-nums to loan date ranges in MyRequestsTab and IncomingRequestsTab", () => {
    render(
      <>
        <MyRequestsTab />
        <IncomingRequestsTab />
      </>
    );

    const myDateRange = screen.getByText("2026-12-20 - 2026-12-22");
    expect(myDateRange).toHaveClass("font-mono", "tabular-nums");

    const incomingDateRange = screen.getByText("2026-12-24 - 2026-12-26");
    expect(incomingDateRange).toHaveClass("font-mono", "tabular-nums");
  });
});
