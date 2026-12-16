import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import BoardPage from "../app/board/page";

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

vi.mock("next/navigation", () => ({
  usePathname: () => "/board",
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

describe("BoardPage (/board)", () => {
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

  it("renders SiteNavbar and PublicBoard with available Tool Listings and Sign in CTA when logged out", () => {
    mockUseAuth.mockReturnValue({ isSignedIn: false });
    mockUseQuery.mockReturnValue([
      { _id: "tool_1", name: "Cordless Drill", category: "power_tools" },
      { _id: "tool_2", name: "Wheelbarrow", category: "garden" },
    ]);

    render(<BoardPage />);

    expect(screen.getByRole("navigation", { name: "Primary" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Public Board" })).toBeInTheDocument();
    expect(screen.getByText("Cordless Drill")).toBeInTheDocument();
    expect(screen.getByText("Wheelbarrow")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Sign in to lend or borrow" })
    ).toBeInTheDocument();
  });

  it("renders Go to Dashboard link when signed in", () => {
    mockUseAuth.mockReturnValue({ isSignedIn: true });
    mockUseQuery.mockReturnValue([
      { _id: "tool_1", name: "Cordless Drill", category: "power_tools" },
    ]);

    render(<BoardPage />);

    const dashboardLink = screen.getByRole("link", { name: "Dashboard" });
    expect(dashboardLink).toBeInTheDocument();
    expect(dashboardLink).toHaveAttribute("href", "/dashboard");
    expect(screen.getByTestId("user-button")).toBeInTheDocument();
  });

  it("filters Tool Listings by Category and searches by name", () => {
    mockUseAuth.mockReturnValue({ isSignedIn: false });
    mockUseQuery.mockReturnValue([
      { _id: "tool_1", name: "Cordless Drill", category: "power_tools" },
      { _id: "tool_2", name: "Circular Saw", category: "power_tools" },
      { _id: "tool_3", name: "Wheelbarrow", category: "garden" },
    ]);

    render(<BoardPage />);

    const categorySelect = screen.getByLabelText("Category");
    fireEvent.change(categorySelect, { target: { value: "power_tools" } });

    expect(screen.getByText("Cordless Drill")).toBeInTheDocument();
    expect(screen.getByText("Circular Saw")).toBeInTheDocument();
    expect(screen.queryByText("Wheelbarrow")).not.toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText("Search tools by name...");
    fireEvent.change(searchInput, { target: { value: "drill" } });

    expect(screen.getByText("Cordless Drill")).toBeInTheDocument();
    expect(screen.queryByText("Circular Saw")).not.toBeInTheDocument();
  });

  it("renders clean empty states when no tools exist or when search/filter matches nothing", () => {
    mockUseAuth.mockReturnValue({ isSignedIn: false });
    mockUseQuery.mockReturnValue([]);

    const { unmount } = render(<BoardPage />);
    expect(
      screen.getByText("No tools are available right now.")
    ).toBeInTheDocument();
    unmount();

    mockUseQuery.mockReturnValue([
      { _id: "tool_1", name: "Cordless Drill", category: "power_tools" },
    ]);
    render(<BoardPage />);

    const searchInput = screen.getByPlaceholderText("Search tools by name...");
    fireEvent.change(searchInput, { target: { value: "nonexistent" } });

    expect(
      screen.getByText("No tools match your search or category filter.")
    ).toBeInTheDocument();
  });

  it("never renders Member PII, Condition, or description even if extra fields exist", () => {
    mockUseAuth.mockReturnValue({ isSignedIn: false });
    mockUseQuery.mockReturnValue([
      {
        _id: "tool_1",
        name: "Camping Stove",
        category: "camping",
        ownerName: "Alice Neighbor",
        ownerEmail: "alice@example.com",
        condition: "like_new",
        description: "Stored in my locked shed, code 4321",
      },
    ]);

    render(<BoardPage />);

    expect(screen.getByText("Camping Stove")).toBeInTheDocument();
    expect(screen.queryByText(/Alice Neighbor/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/alice@example\.com/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Like New/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/locked shed/i)).not.toBeInTheDocument();
  });
});
