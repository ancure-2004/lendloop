import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { getFunctionName, type FunctionReference } from "convex/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../../convex/_generated/api";
import { MyListingsTab } from "../components/MyListingsTab";

const mockUseQuery = vi.fn();
const mockUseMutation = vi.fn();
const mockCreateTool = vi.fn();
const mockUpdateTool = vi.fn();
const mockRemoveTool = vi.fn();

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
    ownerId: "user_me",
    availability: "available" as const,
  },
  {
    _id: "tool_2",
    name: "Garden Shovel",
    category: "garden" as const,
    condition: "good" as const,
    description: "Steel spade for digging.",
    ownerId: "user_me",
    availability: "borrowed" as const,
  },
];

describe("MyListingsTab", () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mockCreateTool.mockResolvedValue("tool_new");
    mockUpdateTool.mockResolvedValue("tool_1");
    mockRemoveTool.mockResolvedValue("tool_1");

    mockUseMutation.mockImplementation((mutationRef: unknown) => {
      const name = getFunctionName(mutationRef as FunctionReference<"mutation">);
      if (name === "tools:create") return mockCreateTool;
      if (name === "tools:update") return mockUpdateTool;
      if (name === "tools:remove") return mockRemoveTool;
      return vi.fn();
    });

    mockUseQuery.mockImplementation((queryRef: unknown) => {
      const name = getFunctionName(queryRef as FunctionReference<"query">);
      if (name === "tools:listMine") {
        return sampleTools;
      }
      return undefined;
    });
  });

  it("displays Lender's own tools from api.tools.listMine with Availability badges", () => {
    render(<MyListingsTab />);

    expect(mockUseQuery).toHaveBeenCalledWith(api.tools.listMine);
    expect(screen.getByText("Cordless Drill")).toBeInTheDocument();
    expect(screen.getByText("Available")).toBeInTheDocument();
    expect(screen.getByText("Garden Shovel")).toBeInTheDocument();
    expect(screen.getByText("Borrowed")).toBeInTheDocument();
  });

  it("submits Add Tool form calling tools.create with name, category, condition, description", async () => {
    const user = userEvent.setup();
    render(<MyListingsTab />);

    await user.click(screen.getByRole("button", { name: "Add Tool" }));

    await user.type(screen.getByLabelText("Tool Name"), "Camping Lantern");
    await user.selectOptions(screen.getByLabelText("Category"), "camping");
    await user.selectOptions(screen.getByLabelText("Condition"), "good");
    await user.type(
      screen.getByLabelText("Description"),
      "Rechargeable LED lantern."
    );

    await user.click(screen.getByRole("button", { name: "Save Tool" }));

    await waitFor(() => {
      expect(mockCreateTool).toHaveBeenCalledWith({
        name: "Camping Lantern",
        category: "camping",
        condition: "good",
        description: "Rechargeable LED lantern.",
      });
    });
  });

  it("submits Edit form calling tools.update", async () => {
    const user = userEvent.setup();
    render(<MyListingsTab />);

    const editButtons = screen.getAllByRole("button", { name: "Edit" });
    await user.click(editButtons[0]);

    const nameInput = screen.getByLabelText("Tool Name");
    await user.clear(nameInput);
    await user.type(nameInput, "Cordless Hammer Drill");

    await user.click(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() => {
      expect(mockUpdateTool).toHaveBeenCalledWith({
        toolId: "tool_1",
        name: "Cordless Hammer Drill",
        category: "power_tools",
        condition: "like_new",
        description: "18V brushless drill with two batteries.",
      });
    });
  });

  it("clicking Delete calls tools.remove and displays inline error banner if it rejects", async () => {
    const user = userEvent.setup();
    mockRemoveTool.mockRejectedValueOnce(
      new Error("Cannot remove a Tool Listing with an active approved Loan")
    );

    render(<MyListingsTab />);

    const deleteButtons = screen.getAllByRole("button", { name: "Delete" });
    await user.click(deleteButtons[0]);
    await user.click(screen.getByRole("button", { name: "Confirm delete" }));

    await waitFor(() => {
      expect(mockRemoveTool).toHaveBeenCalledWith({ toolId: "tool_1" });
    });

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Cannot remove a Tool Listing with an active approved Loan"
    );
  });
});
