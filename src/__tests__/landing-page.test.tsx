import { cleanup, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HomePage from "../app/page";

const mockUseAuth = vi.fn();
const mockUseQuery = vi.fn();
const mockMatchMedia = vi.fn();
const mockRegisterPlugin = vi.fn();

vi.mock("@clerk/nextjs", () => ({
  useAuth: () => mockUseAuth(),
  SignInButton: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="clerk-sign-in">{children}</div>
  ),
}));

vi.mock("convex/react", () => ({
  useQuery: (...args: unknown[]) => mockUseQuery(...args),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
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

vi.mock("next/image", () => ({
  default: ({
    src,
    alt,
    fill: _fill,
    priority: _priority,
    ...props
  }: {
    src: string;
    alt: string;
    fill?: boolean;
    priority?: boolean;
    [key: string]: unknown;
  }) => <img src={src} alt={alt} {...props} />,
}));

vi.mock("gsap", () => ({
  default: {
    registerPlugin: (...args: unknown[]) => mockRegisterPlugin(...args),
    matchMedia: () => mockMatchMedia(),
    fromTo: vi.fn(),
    to: vi.fn(),
  },
}));

vi.mock("gsap/ScrollTrigger", () => ({
  ScrollTrigger: {},
}));

describe("LandingPage (/)", () => {
  const originalClerkKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const originalConvexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;

  beforeEach(() => {
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY = "pk_test_mock";
    process.env.NEXT_PUBLIC_CONVEX_URL = "https://mock.convex.cloud";
    mockUseAuth.mockReset();
    mockUseQuery.mockReset();
    mockRegisterPlugin.mockReset();
    mockMatchMedia.mockReset();
    mockMatchMedia.mockReturnValue({
      add: vi.fn(),
      revert: vi.fn(),
    });
  });

  afterEach(() => {
    cleanup();
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY = originalClerkKey;
    process.env.NEXT_PUBLIC_CONVEX_URL = originalConvexUrl;
  });

  it("renders SiteNavbar and all 5 editorial sections with hero, stats, lifecycle, categories, and trust band", () => {
    mockUseAuth.mockReturnValue({ isSignedIn: false });
    mockUseQuery.mockReturnValue([
      { _id: "tool_1", name: "Cordless Drill", category: "power_tools" },
      { _id: "tool_2", name: "Orbital Sander", category: "power_tools" },
      { _id: "tool_3", name: "Wheelbarrow", category: "garden" },
    ]);

    render(<HomePage />);

    // SiteNavbar
    expect(screen.getByRole("navigation", { name: "Primary" })).toBeInTheDocument();

    // 1. Warm Editorial Hero
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.getByAltText(/workshop/i)).toHaveAttribute(
      "src",
      "/assets/hero-workshop.png"
    );
    expect(
      screen.getAllByRole("button", { name: /sign in to lend or borrow/i }).length
    ).toBeGreaterThan(0);
    const boardLinks = screen.getAllByRole("link", { name: /browse.*board|public board/i });
    expect(boardLinks.some((link) => link.getAttribute("href") === "/board")).toBe(true);

    // 2. Neighborhood Case Stat Story
    expect(screen.getByTestId("section-stats")).toBeInTheDocument();

    // 3. GSAP ScrollTrigger Loan Lifecycle Walkthrough
    expect(screen.getByTestId("section-lifecycle")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Browse" })).toBeInTheDocument();
    expect(screen.getByText(/request exact dates/i)).toBeInTheDocument();
    expect(screen.getByText(/borrow & return/i)).toBeInTheDocument();

    // 4. Zero-PII Categories on the Shelf with live counts
    expect(screen.getByTestId("section-categories")).toBeInTheDocument();
    expect(screen.getByText("Power Tools")).toBeInTheDocument();
    expect(screen.getByText(/2 available/i)).toBeInTheDocument();
    expect(screen.getByText("Garden")).toBeInTheDocument();
    expect(screen.getByText(/1 available/i)).toBeInTheDocument();

    // 5. Deep Forest-Slate Trust & Architecture Contrast Band + Footer
    const trustSection = screen.getByTestId("section-trust");
    expect(trustSection).toBeInTheDocument();
    expect(trustSection.className).toContain("bg-emerald-950");
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();

    // GSAP matchMedia called for prefers-reduced-motion
    expect(mockMatchMedia).toHaveBeenCalled();
  });

  it("renders Go to Dashboard CTA when signed in", () => {
    mockUseAuth.mockReturnValue({ isSignedIn: true });
    mockUseQuery.mockReturnValue([]);

    render(<HomePage />);

    const dashboardLinks = screen.getAllByRole("link", { name: /go to dashboard/i });
    expect(dashboardLinks.some((link) => link.getAttribute("href") === "/dashboard")).toBe(
      true
    );
  });

  it("renders zero Member PII on the Landing Page", () => {
    mockUseAuth.mockReturnValue({ isSignedIn: false });
    mockUseQuery.mockReturnValue([
      { _id: "tool_1", name: "Cordless Drill", category: "power_tools" },
    ]);

    const { container } = render(<HomePage />);
    expect(container.textContent).not.toMatch(/@/);
  });

  it("renders offline-safe fallback when Clerk and Convex env vars are missing", () => {
    delete process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
    delete process.env.NEXT_PUBLIC_CONVEX_URL;

    render(<HomePage />);

    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.getByTestId("section-categories")).toBeInTheDocument();
  });
});
