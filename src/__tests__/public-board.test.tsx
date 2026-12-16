import { cleanup, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PublicBoard } from "../components/PublicBoard";

const mockUseAuth = vi.fn();
const mockUseQuery = vi.fn();

vi.mock("@clerk/nextjs", () => ({
  useAuth: () => mockUseAuth(),
  SignInButton: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="clerk-sign-in">{children}</div>
  ),
  SignUpButton: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="clerk-sign-up">{children}</div>
  ),
  UserButton: () => <div data-testid="user-button" />,
}));

vi.mock("convex/react", () => ({
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

describe("PublicBoard", () => {
  const originalClerkKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const originalConvexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY = "pk_test_mock";
    process.env.NEXT_PUBLIC_CONVEX_URL = "https://mock.convex.cloud";
    mockUseAuth.mockReset();
    mockUseQuery.mockReset();
  });

  afterEach(() => {
    cleanup();
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY = originalClerkKey;
    process.env.NEXT_PUBLIC_CONVEX_URL = originalConvexUrl;
  });

  it("renders Public Board header, available tools with Category labels, and Sign in CTA when logged out", () => {
    mockUseAuth.mockReturnValue({ isSignedIn: false });
    mockUseQuery.mockReturnValue([
      { _id: "tool_1", name: "Cordless Drill", category: "power_tools" },
      { _id: "tool_2", name: "Wheelbarrow", category: "garden" },
    ]);

    render(<PublicBoard />);

    expect(
      screen.getByRole("heading", { name: "Public Board" })
    ).toBeInTheDocument();

    const list = screen.getByRole("list");
    expect(within(list).getByText("Cordless Drill")).toBeInTheDocument();
    expect(within(list).getByText("Power Tools")).toBeInTheDocument();
    expect(within(list).getByText("Wheelbarrow")).toBeInTheDocument();
    expect(within(list).getByText("Garden")).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: "Sign in to lend or borrow" })
    ).toBeInTheDocument();
    expect(screen.queryByText("Go to Dashboard")).not.toBeInTheDocument();
  });

  it("renders Go to Dashboard link when signed in", () => {
    mockUseAuth.mockReturnValue({ isSignedIn: true });
    mockUseQuery.mockReturnValue([
      { _id: "tool_1", name: "Cordless Drill", category: "power_tools" },
    ]);

    render(<PublicBoard />);

    const dashboardLink = screen.getByRole("link", { name: "Dashboard" });
    expect(dashboardLink).toBeInTheDocument();
    expect(dashboardLink).toHaveAttribute("href", "/dashboard");
    expect(screen.getByTestId("user-button")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Sign in to lend or borrow" })
    ).not.toBeInTheDocument();
  });

  it("renders a clean empty state when no tools are available", () => {
    mockUseAuth.mockReturnValue({ isSignedIn: false });
    mockUseQuery.mockReturnValue([]);

    render(<PublicBoard />);

    expect(
      screen.getByText("No tools are available right now.")
    ).toBeInTheDocument();
  });

  it("never renders Member PII or description even if extra fields exist on tool records", () => {
    mockUseAuth.mockReturnValue({ isSignedIn: false });
    mockUseQuery.mockReturnValue([
      {
        _id: "tool_1",
        name: "Camping Stove",
        category: "camping",
        ownerName: "Alice Neighbor",
        ownerEmail: "alice@example.com",
        description: "Stored in my locked shed, code 4321",
      },
    ]);

    render(<PublicBoard />);

    const list = screen.getByRole("list");
    expect(within(list).getByText("Camping Stove")).toBeInTheDocument();
    expect(within(list).getByText("Camping")).toBeInTheDocument();
    expect(screen.queryByText(/Alice Neighbor/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/alice@example\.com/i)).not.toBeInTheDocument();
    expect(
      screen.queryByText(/Stored in my locked shed/i)
    ).not.toBeInTheDocument();
  });
});
