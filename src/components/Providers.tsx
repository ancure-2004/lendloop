"use client";

import { ClerkProvider, useAuth } from "@clerk/nextjs";
import { ConvexReactClient, useMutation } from "convex/react";
import { ConvexProviderWithClerk } from "convex/react-clerk";
import { MotionConfig } from "motion/react";
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { api } from "../../convex/_generated/api";

function UserSync() {
  const { isSignedIn } = useAuth();
  const syncCurrentUser = useMutation(api.users.syncCurrentUser);
  const syncedRef = useRef(false);

  useEffect(() => {
    if (isSignedIn && !syncedRef.current) {
      syncedRef.current = true;
      void syncCurrentUser({});
    }
    if (!isSignedIn) {
      syncedRef.current = false;
    }
  }, [isSignedIn, syncCurrentUser]);

  return null;
}

export function Providers({ children }: { children: ReactNode }) {
  const clerkKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;

  const convexClient = useMemo(() => {
    if (!convexUrl) return null;
    return new ConvexReactClient(convexUrl);
  }, [convexUrl]);

  if (!clerkKey || !convexClient) {
    return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
  }

  return (
    <ClerkProvider publishableKey={clerkKey}>
      <ConvexProviderWithClerk client={convexClient} useAuth={useAuth}>
        <MotionConfig reducedMotion="user">
          <UserSync />
          {children}
        </MotionConfig>
      </ConvexProviderWithClerk>
    </ClerkProvider>
  );
}
