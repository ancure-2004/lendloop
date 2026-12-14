// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { IncomingRequestsTab, MyRequestsTab } from "../components/LoansTabs";

const useQueryMock = vi.fn();
const useMutationMock = vi.fn();

vi.mock("convex/react", () => ({
  useQuery: (query: unknown) => useQueryMock(query),
  useMutation: (mutation: unknown) => useMutationMock(mutation),
}));

interface MockLoan {
  _id: string;
  toolId: string;
  borrowerId: string;
  lenderId: string;
  startDate: string;
  endDate: string;
  status: "pending" | "approved" | "declined" | "returned" | "cancelled";
  cancelReason?: string;
}

const BASE_LOAN: Omit<MockLoan, "_id" | "status"> = {
  toolId: "tool_1",
  borrowerId: "member_borrower",
  lenderId: "member_lender",
  startDate: "2026-05-01",
  endDate: "2026-05-03",
};

describe("LoansTabs", () => {
  const approveMock = vi.fn();
  const declineMock = vi.fn();
  const markReturnedMock = vi.fn();
  const cancelMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    useMutationMock.mockImplementation((mutation: unknown) => {
      const name = getFunctionName(mutation as Parameters<typeof getFunctionName>[0]);
      if (name === "loans:approve") return approveMock;
      if (name === "loans:decline") return declineMock;
      if (name === "loans:markReturned") return markReturnedMock;
      if (name === "loans:cancel") return cancelMock;
      return vi.fn();
    });
  });

  afterEach(() => {
    cleanup();
  });

  describe("MyRequestsTab", () => {
    it("renders dates, status badge, cancelReason, and Cancel only for pending/approved", () => {
      const loans: MockLoan[] = [
        { ...BASE_LOAN, _id: "loan_pending", status: "pending" },
        { ...BASE_LOAN, _id: "loan_approved", status: "approved" },
        { ...BASE_LOAN, _id: "loan_declined", status: "declined" },
        { ...BASE_LOAN, _id: "loan_returned", status: "returned" },
        {
          ...BASE_LOAN,
          _id: "loan_cancelled",
          status: "cancelled",
          cancelReason: "Tool needs repair",
        },
      ];
      useQueryMock.mockReturnValue(loans);

      render(<MyRequestsTab />);

      expect(screen.getAllByText("2026-05-01 - 2026-05-03")).toHaveLength(5);
      expect(screen.getByText("Pending")).toBeTruthy();
      expect(screen.getByText("Approved")).toBeTruthy();
      expect(screen.getByText("Declined")).toBeTruthy();
      expect(screen.getByText("Returned")).toBeTruthy();
      expect(screen.getByText("Cancelled")).toBeTruthy();
      expect(screen.getByText(/Tool needs repair/)).toBeTruthy();

      const cancelButtons = screen.getAllByRole("button", { name: "Cancel" });
      expect(cancelButtons).toHaveLength(2);
    });

    it("calls api.loans.cancel when clicking Cancel", async () => {
      useQueryMock.mockReturnValue([
        { ...BASE_LOAN, _id: "loan_1", status: "pending" },
      ]);
      cancelMock.mockResolvedValue(undefined);

      render(<MyRequestsTab />);
      fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

      await waitFor(() => {
        expect(cancelMock).toHaveBeenCalledWith({ loanId: "loan_1" });
      });
    });

    it("surfaces inline error when cancel rejects", async () => {
      useQueryMock.mockReturnValue([
        { ...BASE_LOAN, _id: "loan_1", status: "approved" },
      ]);
      cancelMock.mockRejectedValue(new Error("Cannot cancel this Loan"));

      render(<MyRequestsTab />);
      fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

      await waitFor(() => {
        expect(screen.getByRole("alert").textContent).toContain(
          "Cannot cancel this Loan",
        );
      });
    });
  });

  describe("IncomingRequestsTab", () => {
    it("renders Approve/Decline for pending, Mark Returned for approved, and hides actions for terminal statuses", () => {
      const loans: MockLoan[] = [
        { ...BASE_LOAN, _id: "loan_pending", status: "pending" },
        { ...BASE_LOAN, _id: "loan_approved", status: "approved" },
        { ...BASE_LOAN, _id: "loan_declined", status: "declined" },
        { ...BASE_LOAN, _id: "loan_returned", status: "returned" },
        { ...BASE_LOAN, _id: "loan_cancelled", status: "cancelled" },
      ];
      useQueryMock.mockReturnValue(loans);

      render(<IncomingRequestsTab />);

      expect(screen.getAllByRole("button", { name: "Approve" })).toHaveLength(1);
      expect(screen.getAllByRole("button", { name: "Decline" })).toHaveLength(1);
      expect(
        screen.getAllByRole("button", { name: "Mark Returned" }),
      ).toHaveLength(1);
      expect(screen.getAllByRole("button", { name: "Cancel" })).toHaveLength(2);
    });

    it("calls approve, decline, markReturned, and cancel with optional cancelReason", async () => {
      useQueryMock.mockReturnValue([
        { ...BASE_LOAN, _id: "loan_pending", status: "pending" },
        { ...BASE_LOAN, _id: "loan_approved", status: "approved" },
      ]);
      approveMock.mockResolvedValue(undefined);
      declineMock.mockResolvedValue(undefined);
      markReturnedMock.mockResolvedValue(undefined);
      cancelMock.mockResolvedValue(undefined);

      render(<IncomingRequestsTab />);

      fireEvent.click(screen.getByRole("button", { name: "Approve" }));
      await waitFor(() => {
        expect(approveMock).toHaveBeenCalledWith({ loanId: "loan_pending" });
      });

      fireEvent.click(screen.getByRole("button", { name: "Decline" }));
      await waitFor(() => {
        expect(declineMock).toHaveBeenCalledWith({ loanId: "loan_pending" });
      });

      fireEvent.click(screen.getByRole("button", { name: "Mark Returned" }));
      await waitFor(() => {
        expect(markReturnedMock).toHaveBeenCalledWith({
          loanId: "loan_approved",
        });
      });

      const reasonInputs = screen.getAllByPlaceholderText(
        "Emergency cancel reason (optional)",
      );
      fireEvent.change(reasonInputs[1], {
        target: { value: "Blade cracked" },
      });
      const cancelButtons = screen.getAllByRole("button", { name: "Cancel" });
      fireEvent.click(cancelButtons[1]);

      await waitFor(() => {
        expect(cancelMock).toHaveBeenCalledWith({
          loanId: "loan_approved",
          cancelReason: "Blade cracked",
        });
      });
    });

    it("surfaces Overlap Check error inline when approve rejects", async () => {
      useQueryMock.mockReturnValue([
        { ...BASE_LOAN, _id: "loan_pending", status: "pending" },
        { ...BASE_LOAN, _id: "loan_approved", status: "approved" },
      ]);
      approveMock.mockRejectedValue(
        new Error("This Tool Listing is already booked for those dates"),
      );

      render(<IncomingRequestsTab />);
      fireEvent.click(screen.getByRole("button", { name: "Approve" }));

      await waitFor(() => {
        expect(screen.getByRole("alert").textContent).toContain(
          "This Tool Listing is already booked for those dates",
        );
      });
    });
  });
});
