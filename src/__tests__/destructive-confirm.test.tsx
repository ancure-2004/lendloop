// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminTab } from "../components/AdminTab";
import { MyListingsTab } from "../components/MyListingsTab";

const mockUseQuery = vi.fn();
const mockUseMutation = vi.fn();

vi.mock("../../convex/_generated/api", () => ({
  api: {
    tools: {
      listMine: "tools:listMine",
      create: "tools:create",
      update: "tools:update",
      remove: "tools:remove",
      listBrowse: "tools:listBrowse",
    },
    admin: {
      listAllLoans: "admin:listAllLoans",
      toggleTrustedLender: "admin:toggleTrustedLender",
      removeTool: "admin:removeTool",
    },
    users: {
      listMembers: "users:listMembers",
    },
    automation: {
      listLatestByLoan: "automation:listLatestByLoan",
    },
  },
}));

vi.mock("convex/react", () => ({
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
  useMutation: (...args: unknown[]) => mockUseMutation(...args),
}));

const removeMyToolMock = vi.fn();
const removeAdminToolMock = vi.fn();

describe("Destructive Removal Confirmation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    removeMyToolMock.mockResolvedValue("t1");
    removeAdminToolMock.mockResolvedValue("t2");

    mockUseMutation.mockImplementation((mutationRef: unknown) => {
      if (mutationRef === "tools:remove") {
        return removeMyToolMock;
      }
      if (mutationRef === "admin:removeTool") {
        return removeAdminToolMock;
      }
      return vi.fn();
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("requires inline confirmation before deleting a Tool Listing in MyListingsTab", () => {
    mockUseQuery.mockImplementation((queryRef: unknown) => {
      if (queryRef === "tools:listMine") {
        return [
          {
            _id: "t1",
            name: "Cordless Drill",
            category: "power_tools",
            condition: "good",
            description: "18V drill",
            availability: "available",
          },
        ];
      }
      return [];
    });

    render(<MyListingsTab />);

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(removeMyToolMock).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Confirm delete" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(removeMyToolMock).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Delete" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm delete" }));
    expect(removeMyToolMock).toHaveBeenCalledWith({ toolId: "t1" });
  });

  it("requires inline confirmation before removing a Tool Listing in AdminTab", () => {
    mockUseQuery.mockImplementation((queryRef: unknown) => {
      if (queryRef === "tools:listBrowse") {
        return [
          {
            _id: "t2",
            name: "Pressure Washer",
            category: "garden",
            condition: "like_new",
            lenderDisplayName: "Alice",
          },
        ];
      }
      return [];
    });

    render(<AdminTab />);

    fireEvent.click(screen.getByRole("button", { name: /Listings/i }));
    fireEvent.click(screen.getByRole("button", { name: "Remove listing" }));
    expect(removeAdminToolMock).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Confirm remove" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(removeAdminToolMock).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Remove listing" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Remove listing" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm remove" }));
    expect(removeAdminToolMock).toHaveBeenCalledWith({ toolId: "t2" });
  });
});
