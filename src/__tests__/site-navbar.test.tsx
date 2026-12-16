import { cleanup, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SiteNavbar } from "../components/SiteNavbar";

const mockUseAuth = vi.fn();
const mockUsePathname = vi.fn();

vi.mock("@clerk/nextjs", () => ({
  useAuth: () => mockUseAuth(),
  SignInButton: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="clerk-sign-in">{children}</div>
  ),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => mockUsePathname(),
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

describe("SiteNavbar", () => {
  const originalClerkKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY = "pk_test_mock";
    mockUseAuth.mockReset();
    mockUsePathname.mockReset();
    mockUsePathname.mockReturnValue("/");
  });

  afterEach(() => {
    cleanup();
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY = originalClerkKey;
  });

  it("renders brand link, Public Board link, and Clerk Sign in button when signed out", () => {
    mockUseAuth.mockReturnValue({ isSignedIn: false });

    render(<SiteNavbar />);

    const brandLink = screen.getByRole("link", { name: "LendLoop" });
    expect(brandLink).toHaveAttribute("href", "/");

    const boardLink = screen.getByRole("link", { name: "Public Board" });
    expect(boardLink).toHaveAttribute("href", "/board");
    expect(boardLink).not.toHaveAttribute("aria-current", "page");

    expect(screen.getByTestId("clerk-sign-in")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Dashboard" })).not.toBeInTheDocument();
  });

  it("marks Public Board link as active when on /board", () => {
    mockUseAuth.mockReturnValue({ isSignedIn: false });
    mockUsePathname.mockReturnValue("/board");

    render(<SiteNavbar />);

    const boardLink = screen.getByRole("link", { name: "Public Board" });
    expect(boardLink).toHaveAttribute("aria-current", "page");
  });

  it("renders Dashboard link when signed in", () => {
    mockUseAuth.mockReturnValue({ isSignedIn: true });

    render(<SiteNavbar />);

    const dashboardLink = screen.getByRole("link", { name: "Dashboard" });
    expect(dashboardLink).toHaveAttribute("href", "/dashboard");
    expect(screen.queryByTestId("clerk-sign-in")).not.toBeInTheDocument();
  });

  it("renders fallback link to /dashboard when offline (Clerk not configured)", () => {
    delete process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

    render(<SiteNavbar />);

    const fallbackLink = screen.getByRole("link", { name: "Sign in" });
    expect(fallbackLink).toHaveAttribute("href", "/dashboard");
    expect(screen.queryByTestId("clerk-sign-in")).not.toBeInTheDocument();
  });

  it("ensures all interactive controls meet >= 44px touch target height", () => {
    mockUseAuth.mockReturnValue({ isSignedIn: false });

    render(<SiteNavbar />);

    const brandLink = screen.getByRole("link", { name: "LendLoop" });
    const boardLink = screen.getByRole("link", { name: "Public Board" });
    const signInButton = screen.getByRole("button", { name: "Sign in" });

    for (const el of [brandLink, boardLink, signInButton]) {
      expect(el.className).toMatch(/min-h-\[44px\]|min-h-11/);
    }
  });
});
