"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabaseClient } from "@/lib/supabase";
import { SUGGESTED_AREAS } from "@/lib/types";

// TODO(legal): Phase 6 adds required 18+ and Uganda Data Protection and Privacy Act, 2019
// consent checkboxes and links to the /privacy page. Review wording with legal counsel before launch.

export default function SignUpPage() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [phone, setPhone] = useState("");
  const [area, setArea] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const supabase = getSupabaseClient();
    if (!supabase) {
      setError(
        "Supabase is not set up yet. Add your environment variables first."
      );
      return;
    }

    const trimmedName = displayName.trim();
    const trimmedPhone = phone.trim();
    const trimmedArea = area.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName || !trimmedPhone || !trimmedArea || !trimmedEmail) {
      setError("Please fill in all fields.");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setSubmitting(true);

    // Trigger on_auth_user_created reads exact metadata keys: display_name, phone, area.
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: trimmedEmail,
      password,
      options: {
        data: {
          display_name: trimmedName,
          phone: trimmedPhone,
          area: trimmedArea,
        },
      },
    });

    setSubmitting(false);

    if (signUpError) {
      const msg = signUpError.message.toLowerCase();
      if (msg.includes("already registered") || msg.includes("already exists")) {
        setError("That email already has an account. Try logging in instead.");
      } else {
        setError(signUpError.message || "Could not create your account.");
      }
      return;
    }

    // If email confirmation is turned on in Supabase, session is null until link is clicked.
    if (data.user && !data.session) {
      setNeedsConfirmation(true);
      return;
    }

    router.push("/");
    router.refresh();
  }

  if (needsConfirmation) {
    return (
      <div className="mx-auto max-w-md space-y-4 rounded-xl border border-line bg-surface p-6">
        <h1 className="text-xl font-bold text-brand">Check your email</h1>
        <p className="text-sm leading-relaxed text-ink">
          Your account is created. We sent a confirmation link to{" "}
          <strong>{email.trim()}</strong>.
        </p>
        <p className="text-sm leading-relaxed text-muted">
          Open that email, tap the link to confirm your account, and then log
          in. Check your spam folder if you do not see it.
        </p>
        <Link
          href="/login"
          className="inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-brand px-4 text-sm font-semibold text-white"
        >
          Go to log in
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          Create your account
        </h1>
        <p className="text-sm text-muted">
          We only ask for what we need. Your phone number stays private.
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
          <label
            htmlFor="display-name"
            className="block text-sm font-medium text-ink"
          >
            Your name
          </label>
          <input
            id="display-name"
            type="text"
            required
            autoComplete="name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="e.g. Sarah Kato"
            className="min-h-[44px] w-full rounded-lg border border-line bg-surface px-3.5 text-sm text-ink"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="phone" className="block text-sm font-medium text-ink">
            Phone number
          </label>
          <input
            id="phone"
            type="tel"
            required
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="e.g. 0772 123 456"
            className="min-h-[44px] w-full rounded-lg border border-line bg-surface px-3.5 text-sm text-ink"
          />
          <p className="text-xs text-muted">
            Not verified yet. Hidden until a swap is accepted.
          </p>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="area" className="block text-sm font-medium text-ink">
            Area
          </label>
          <input
            id="area"
            type="text"
            required
            list="signup-areas"
            value={area}
            onChange={(e) => setArea(e.target.value)}
            placeholder="e.g. Ntinda, Busega, Makerere"
            className="min-h-[44px] w-full rounded-lg border border-line bg-surface px-3.5 text-sm text-ink"
          />
          <datalist id="signup-areas">
            {SUGGESTED_AREAS.map((spot) => (
              <option key={spot} value={spot} />
            ))}
          </datalist>
        </div>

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
            minLength={6}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters"
            className="min-h-[44px] w-full rounded-lg border border-line bg-surface px-3.5 text-sm text-ink"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="min-h-[44px] w-full rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
        >
          {submitting ? "Creating account..." : "Sign up"}
        </button>
      </form>

      <p className="text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-brand hover:underline">
          Log in
        </Link>
      </p>
    </div>
  );
}
