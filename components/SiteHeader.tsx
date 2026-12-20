"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getNeonClient } from "@/lib/neon";
import { getUserDisplayName } from "@/lib/profile";
import type { AuthUser } from "@/lib/types";

export function SiteHeader() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    const client = getNeonClient();
    if (!client) {
      setAuthReady(true);
      return;
    }

    let active = true;

    client.auth
      .getSession()
      .then(({ data }) => {
        if (active) {
          setUser((data.session?.user as AuthUser | undefined) ?? null);
          setAuthReady(true);
        }
      })
      .catch(() => {
        if (active) {
          setUser(null);
          setAuthReady(true);
        }
      });

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      if (active) {
        setUser((session?.user as AuthUser | undefined) ?? null);
        setAuthReady(true);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  async function handleLogout() {
    const client = getNeonClient();
    if (!client) return;

    setLoggingOut(true);
    try {
      await client.auth.signOut();
    } finally {
      setLoggingOut(false);
      router.push("/");
      router.refresh();
    }
  }

  const fullName = getUserDisplayName(user);
  const firstName = fullName ? fullName.split(" ")[0] : null;

  return (
    <header className="sticky top-0 z-10 border-b border-line bg-surface">
      <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-2 px-4 py-2">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg pr-2 text-lg font-bold tracking-tight text-brand"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="h-6 w-6 shrink-0"
            fill="none"
          >
            <rect width="24" height="24" rx="6" fill="#0e5a66" />
            <path
              d="M7 9h9l-2.5-2.5M17 15H8l2.5 2.5"
              stroke="#ffffff"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="17" cy="9" r="1.5" fill="#f2a33a" />
          </svg>
          <span>SwapIt</span>
        </Link>

        <nav
          aria-label="Main navigation"
          className="flex flex-wrap items-center gap-1.5"
        >
          <Link
            href="/post"
            className="inline-flex min-h-[44px] items-center rounded-lg bg-brand px-3.5 text-sm font-semibold text-white transition hover:opacity-90"
          >
            + Post item
          </Link>

          {!authReady ? (
            <span className="inline-block min-h-[44px] w-16" aria-hidden="true" />
          ) : user ? (
            <>
              {firstName && (
                <span className="hidden px-2 text-sm text-muted sm:inline">
                  Hi, {firstName}
                </span>
              )}
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="inline-flex min-h-[44px] items-center rounded-lg border border-line bg-surface px-3 text-sm font-medium text-ink hover:bg-page disabled:opacity-60"
              >
                {loggingOut ? "Logging out..." : "Log out"}
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="inline-flex min-h-[44px] items-center rounded-lg border border-line bg-surface px-3 text-sm font-medium text-ink hover:bg-page"
              >
                Log in
              </Link>
              <Link
                href="/signup"
                className="inline-flex min-h-[44px] items-center rounded-lg px-2.5 text-sm font-semibold text-brand hover:underline"
              >
                Sign up
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
