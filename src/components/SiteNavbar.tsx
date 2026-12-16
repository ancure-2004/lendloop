"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignInButton, useAuth } from "@clerk/nextjs";

interface SiteNavbarContentProps {
  isSignedIn: boolean;
  hasClerk: boolean;
  pathname: string | null;
}

const CTA_CLASS =
  "inline-flex min-h-[44px] items-center justify-center rounded-md border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-stone-100";

function SiteNavbarContent({
  isSignedIn,
  hasClerk,
  pathname,
}: SiteNavbarContentProps) {
  const isBoardActive = pathname === "/board";

  const authCta = isSignedIn ? (
    <Link href="/dashboard" className={CTA_CLASS}>
      Dashboard
    </Link>
  ) : hasClerk ? (
    <SignInButton mode="modal">
      <button type="button" className={CTA_CLASS}>
        Sign in
      </button>
    </SignInButton>
  ) : (
    <Link href="/dashboard" className={CTA_CLASS}>
      Sign in
    </Link>
  );

  return (
    <header className="sticky top-0 z-20 border-b border-stone-200 bg-stone-50/90 backdrop-blur-sm">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-3">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center text-lg font-semibold tracking-tight text-slate-900"
        >
          LendLoop
        </Link>

        <nav
          aria-label="Primary"
          className="flex items-center gap-2 sm:gap-3"
        >
          <Link
            href="/board"
            aria-current={isBoardActive ? "page" : undefined}
            className={`inline-flex min-h-[44px] items-center rounded-md px-3 py-2 text-sm font-medium transition-colors ${
              isBoardActive
                ? "bg-emerald-50 text-emerald-800"
                : "text-slate-600 hover:bg-stone-100 hover:text-slate-900"
            }`}
          >
            Public Board
          </Link>
          {authCta}
        </nav>
      </div>
    </header>
  );
}

function LiveSiteNavbar() {
  const { isSignedIn } = useAuth();
  const pathname = usePathname();

  return (
    <SiteNavbarContent
      isSignedIn={Boolean(isSignedIn)}
      hasClerk={true}
      pathname={pathname}
    />
  );
}

export function SiteNavbar() {
  const pathname = usePathname();
  const hasClerk = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

  if (!hasClerk) {
    return (
      <SiteNavbarContent
        isSignedIn={false}
        hasClerk={false}
        pathname={pathname}
      />
    );
  }

  return <LiveSiteNavbar />;
}
