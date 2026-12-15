// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { IncomingRequestsTab, MyRequestsTab } from "../components/LoansTabs";
import { AdminTab } from "../components/AdminTab";

const useQueryMock = vi.fn();
const useMutationMock = vi.fn();

vi.mock("convex/react", () => ({
  useQuery: (query: unknown) => useQueryMock(query),
  useMutation: (mutation: unknown) => useMutationMock(mutation),
}));

function isoDateDaysAgo(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

describe("Automation activity badge & Admin failed workflow runs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useMutationMock.mockReturnValue(vi.fn());
  });

  afterEach(() => {
    cleanup();
  });

  it("renders 'Reminder sent today', 'Reminder sent X days ago', 'Notification sent', and no badge when absent in MyRequestsTab", () => {
    const loans = [
      {
        _id: "loan_today",
        toolId: "tool_1",
        borrowerId: "member_b",
        lenderId: "member_l",
        startDate: "2026-05-01",
        endDate: "2026-05-03",
        status: "approved",
      },
      {
        _id: "loan_3days",
        toolId: "tool_2",
        borrowerId: "member_b",
        lenderId: "member_l",
        startDate: "2026-05-01",
        endDate: "2026-05-03",
        status: "approved",
      },
      {
        _id: "loan_notif",
        toolId: "tool_3",
        borrowerId: "member_b",
        lenderId: "member_l",
        startDate: "2026-05-05",
        endDate: "2026-05-07",
        status: "pending",
      },
      {
        _id: "loan_none",
        toolId: "tool_4",
        borrowerId: "member_b",
        lenderId: "member_l",
        startDate: "2026-05-10",
        endDate: "2026-05-12",
        status: "pending",
      },
    ];

    const latestEvents = [
      {
        loanId: "loan_today",
        eventType: "overdue_reminder",
        status: "sent",
        createdAt: Date.now(),
        reminderDate: isoDateDaysAgo(0),
      },
      {
        loanId: "loan_3days",
        eventType: "overdue_reminder",
        status: "sent",
        createdAt: Date.now() - 3 * 86_400_000,
        reminderDate: isoDateDaysAgo(3),
      },
      {
        loanId: "loan_notif",
        eventType: "request_notification",
        status: "sent",
        createdAt: Date.now(),
      },
    ];

    useQueryMock.mockImplementation((query: unknown) => {
      const name = getFunctionName(query as Parameters<typeof getFunctionName>[0]);
      if (name === "loans:listMyRequests") return loans;
      if (name === "automation:listLatestByLoan") return latestEvents;
      return undefined;
    });

    render(<MyRequestsTab />);

    expect(screen.getByText("Reminder sent today")).toBeTruthy();
    expect(screen.getByText("Reminder sent 3 days ago")).toBeTruthy();
    expect(screen.getByText("Notification sent")).toBeTruthy();
    expect(screen.getAllByTestId("automation-activity-badge")).toHaveLength(3);
  });

  it("renders automation activity badges in IncomingRequestsTab", () => {
    const loans = [
      {
        _id: "loan_in_1",
        toolId: "tool_1",
        borrowerId: "member_b",
        lenderId: "member_l",
        startDate: "2026-05-01",
        endDate: "2026-05-03",
        status: "pending",
      },
    ];
    const latestEvents = [
      {
        loanId: "loan_in_1",
        eventType: "request_notification",
        status: "sent",
        createdAt: Date.now(),
      },
    ];

    useQueryMock.mockImplementation((query: unknown) => {
      const name = getFunctionName(query as Parameters<typeof getFunctionName>[0]);
      if (name === "loans:listIncoming") return loans;
      if (name === "automation:listLatestByLoan") return latestEvents;
      return undefined;
    });

    render(<IncomingRequestsTab />);

    expect(screen.getByText("Notification sent")).toBeTruthy();
  });

  it("renders automation activity badges and failed workflow runs in AdminTab", () => {
    const adminLoans = [
      {
        _id: "loan_admin_1",
        toolId: "tool_1",
        toolName: "Cordless Drill",
        lenderId: "member_l",
        lenderDisplayName: "Alice",
        borrowerId: "member_b",
        borrowerDisplayName: "Bob",
        startDate: "2026-05-01",
        endDate: "2026-05-03",
        status: "approved",
      },
    ];
    const latestEvents = [
      {
        loanId: "loan_admin_1",
        eventType: "overdue_reminder",
        status: "sent",
        createdAt: Date.now(),
        reminderDate: isoDateDaysAgo(0),
      },
    ];
    const failedEvents = [
      {
        _id: "evt_fail_1",
        loanId: "loan_admin_1",
        eventType: "workflow_error",
        direction: "inbound",
        status: "failed",
        workflowName: "overdue-reminders",
        errorMessage: "SMTP connection timed out",
        createdAt: 1_700_000_000_000,
      },
    ];

    useQueryMock.mockImplementation((query: unknown) => {
      const name = getFunctionName(query as Parameters<typeof getFunctionName>[0]);
      if (name === "admin:listAllLoans") return adminLoans;
      if (name === "users:listMembers") return [];
      if (name === "tools:listBrowse") return [];
      if (name === "automation:listLatestByLoan") return latestEvents;
      if (name === "automation:listFailedEvents") return failedEvents;
      return undefined;
    });

    render(<AdminTab />);

    expect(screen.getByText("Reminder sent today")).toBeTruthy();
    expect(screen.getByText("overdue-reminders")).toBeTruthy();
    expect(screen.getByText("SMTP connection timed out")).toBeTruthy();
  });

  it("renders empty state for failed workflow runs without crashing", () => {
    useQueryMock.mockImplementation((query: unknown) => {
      const name = getFunctionName(query as Parameters<typeof getFunctionName>[0]);
      if (name === "admin:listAllLoans") return [];
      if (name === "users:listMembers") return [];
      if (name === "tools:listBrowse") return [];
      if (name === "automation:listLatestByLoan") return [];
      if (name === "automation:listFailedEvents") return [];
      return undefined;
    });

    render(<AdminTab />);

    expect(screen.getByText("No failed workflow runs.")).toBeTruthy();
  });
});
