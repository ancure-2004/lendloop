import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { getFunctionName, type FunctionReference } from "convex/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../../convex/_generated/api";
import { BrowseToolsTab } from "../components/BrowseToolsTab";

const mockUseQuery = vi.fn();
const mockUseMutation = vi.fn();
const mockRequestLoan = vi.fn();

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

describe("BrowseToolsTab", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mockRequestLoan.mockResolvedValue("loan_123");
    mockUseMutation.mockReturnValue(mockRequestLoan);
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

  it("renders tool cards with Availability, Lender displayName, Trusted Lender badge, and passes selected Category to listBrowse", async () => {
    const user = userEvent.setup();
    render(<BrowseToolsTab />);

    expect(screen.getByText("Cordless Drill")).toBeInTheDocument();
    expect(screen.getByText("Available")).toBeInTheDocument();
    expect(screen.getByText("Alice")).toBeInTheDocument();
    expect(screen.getByText("Trusted Lender")).toBeInTheDocument();

    expect(screen.getByText("Garden Shovel")).toBeInTheDocument();
    expect(screen.getByText("Borrowed")).toBeInTheDocument();
    expect(screen.getByText("Bob")).toBeInTheDocument();

    const categorySelect = screen.getByLabelText("Category");
    await user.selectOptions(categorySelect, "garden");

    expect(mockUseQuery).toHaveBeenCalledWith(api.tools.listBrowse, {
      category: "garden",
    });
  });

  it("hides Request to borrow on the caller's own tool and submits valid dates to loans.request", async () => {
    const user = userEvent.setup();
    render(<BrowseToolsTab />);

    const requestButtons = screen.getAllByRole("button", {
      name: "Request to borrow",
    });
    expect(requestButtons).toHaveLength(1);

    await user.click(requestButtons[0]);

    const startInput = screen.getByLabelText("Start date");
    const endInput = screen.getByLabelText("End date");
    await user.clear(startInput);
    await user.type(startInput, "2026-12-20");
    await user.clear(endInput);
    await user.type(endInput, "2026-12-22");

    await user.click(screen.getByRole("button", { name: "Send request" }));

    await waitFor(() => {
      expect(mockRequestLoan).toHaveBeenCalledWith({
        toolId: "tool_1",
        startDate: "2026-12-20",
        endDate: "2026-12-22",
      });
    });
  });

  it("shows inline error when endDate < startDate without calling loans.request", async () => {
    const user = userEvent.setup();
    render(<BrowseToolsTab />);

    await user.click(
      screen.getByRole("button", { name: "Request to borrow" })
    );

    await user.type(screen.getByLabelText("Start date"), "2026-12-22");
    await user.type(screen.getByLabelText("End date"), "2026-12-20");
    await user.click(screen.getByRole("button", { name: "Send request" }));

    expect(
      screen.getByText("End date must be on or after start date.")
    ).toBeInTheDocument();
    expect(mockRequestLoan).not.toHaveBeenCalled();
  });

  it("shows inline error when loans.request rejects", async () => {
    const user = userEvent.setup();
    mockRequestLoan.mockRejectedValueOnce(
      new Error("startDate cannot be in the past")
    );
    render(<BrowseToolsTab />);

    await user.click(
      screen.getByRole("button", { name: "Request to borrow" })
    );

    await user.type(screen.getByLabelText("Start date"), "2026-12-20");
    await user.type(screen.getByLabelText("End date"), "2026-12-22");
    await user.click(screen.getByRole("button", { name: "Send request" }));

    await waitFor(() => {
      expect(
        screen.getByText("startDate cannot be in the past")
      ).toBeInTheDocument();
    });
  });
});
