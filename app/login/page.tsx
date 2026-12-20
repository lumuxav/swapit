"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { getNeonClient } from "@/lib/neon";
import { syncPendingProfile } from "@/lib/profile";
import type { AuthUser } from "@/lib/types";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rawNext = searchParams.get("next") ?? "/";
  // Only allow safe local redirect paths.
  const safeNext =
    rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const client = getNeonClient();
    if (!client) {
      setError(
        "Database is not set up yet. Add NEXT_PUBLIC_NEON_AUTH_URL and NEXT_PUBLIC_NEON_DATA_API_URL first."
      );
      return;
    }

    setSubmitting(true);

    try {
      const { data, error: signInError } = await client.auth.signInWithPassword(
        {
          email: email.trim(),
          password,
        }
      );

      if (signInError) {
        const msg = signInError.message.toLowerCase();
        if (
          msg.includes("email not confirmed") ||
          msg.includes("email_not_confirmed") ||
          msg.includes("not verified")
        ) {
          setError(
            "Please confirm your email first. Check your inbox for the message we sent."
          );
        } else if (
          msg.includes("invalid login credentials") ||
          msg.includes("invalid_credentials") ||
          msg.includes("invalid email or password")
        ) {
          setError("Wrong email or password. Try again.");
        } else {
          setError(
            signInError.message || "Could not log in. Please try again."
          );
        }
        return;
      }

      if (data.user) {
        await syncPendingProfile(client, data.user as AuthUser);
      }

      router.push(safeNext);
      router.refresh();
    } catch {
      setError(
        "Could not reach the server. Check your connection and try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-ink">Log in</h1>
        <p className="text-sm text-muted">
          Log in to post items you want to swap.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-line bg-surface p-5"
      >
        {error && (
          <div
            role="alert"
            className="rounded-lg border border-accent bg-page p-3 text-sm text-ink"
          >
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="email" className="block text-sm font-medium text-ink">
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="min-h-[44px] w-full rounded-lg border border-line bg-surface px-3.5 text-sm text-ink"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="password"
            className="block text-sm font-medium text-ink"
          >
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Your password"
            className="min-h-[44px] w-full rounded-lg border border-line bg-surface px-3.5 text-sm text-ink"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="min-h-[44px] w-full rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
        >
          {submitting ? "Logging in..." : "Log in"}
        </button>
      </form>

      <p className="text-center text-sm text-muted">
        New to SwapIt?{" "}
        <Link href="/signup" className="font-semibold text-brand hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md rounded-xl border border-line bg-surface p-6 text-center text-sm text-muted">
          Loading log in form...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
