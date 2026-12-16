"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignInButton, useAuth } from "@clerk/nextjs";

interface SiteNavbarContentProps {
  isSignedIn: boolean;
  hasClerk: boolean;
  pathname: string | null;
}

const LINK_BASE =
  "relative inline-flex min-h-[44px] items-center py-2 text-sm font-medium transition-colors after:absolute after:bottom-1.5 after:left-0 after:right-0 after:h-[1.5px] after:bg-current after:origin-left after:transition-transform after:duration-300";

const CTA_CLASS =
  `${LINK_BASE} text-slate-700 hover:text-slate-900 after:scale-x-0 hover:after:scale-x-100`;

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
    <SignInButton
      mode="modal"
      forceRedirectUrl="/dashboard"
      fallbackRedirectUrl="/dashboard"
    >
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
    <header
      id="site-header"
      className="sticky top-0 z-30 border-b border-stone-200/80 bg-[#f6f3ec]/90 text-slate-900 backdrop-blur-md transition-colors duration-300"
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-2.5">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-2.5 font-serif text-lg font-medium tracking-tight text-slate-900"
        >
          <svg
            width="26"
            height="17"
            viewBox="0 0 36 22"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M4 17C4 9.5 11 5 18 11C25 17 32 12.5 32 5" />
          </svg>
          <span>LendLoop</span>
        </Link>

        <nav
          aria-label="Primary"
          className="flex items-center gap-6"
        >
          <Link
            href="/board"
            aria-current={isBoardActive ? "page" : undefined}
            className={`${LINK_BASE} ${
              isBoardActive
                ? "text-emerald-800 after:scale-x-100"
                : "text-slate-600 hover:text-slate-900 after:scale-x-0 hover:after:scale-x-100"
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
