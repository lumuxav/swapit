"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { getNeonClient } from "@/lib/neon";
import { formatUgx } from "@/lib/format";
import { getUserDisplayName, syncPendingProfile } from "@/lib/profile";
import {
  CONDITION_OPTIONS,
  SUGGESTED_AREAS,
  type AuthUser,
  type ProfilePrefill,
} from "@/lib/types";

const MAX_VALUE_UGX = 2_000_000_000;

export default function PostItemPage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [configError, setConfigError] = useState<string | null>(null);
  const [profileAreaLoaded, setProfileAreaLoaded] = useState(false);

  const [title, setTitle] = useState("");
  const [wants, setWants] = useState("");
  const [description, setDescription] = useState("");
  const [condition, setCondition] = useState<string>("Good");
  const [rawValue, setRawValue] = useState("");
  const [area, setArea] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [postedTitle, setPostedTitle] = useState<string | null>(null);

  useEffect(() => {
    const client = getNeonClient();
    if (!client) {
      setConfigError(
        "Database is not set up yet. Add NEXT_PUBLIC_NEON_AUTH_URL and NEXT_PUBLIC_NEON_DATA_API_URL."
      );
      setCheckingAuth(false);
      return;
    }

    let active = true;

    async function loadUserAndProfile() {
      const nc = getNeonClient();
      if (!nc) return;

      try {
        const {
          data: { user: rawUser },
        } = await nc.auth.getUser();

        if (!active) return;

        const currentUser = (rawUser as AuthUser | undefined) ?? null;
        setUser(currentUser);

        if (currentUser) {
          // Retry saving any pending profile details from sign-up first.
          await syncPendingProfile(nc, currentUser);

          // Prefill the area field from the logged-in user's own profile.
          const { data: profile } = await nc
            .from("profiles")
            .select("area")
            .eq("id", currentUser.id)
            .maybeSingle();

          const savedArea = (profile as ProfilePrefill | null)?.area;
          if (active && savedArea) {
            setArea(savedArea);
            setProfileAreaLoaded(true);
          }
        }
      } catch {
        if (active) {
          setConfigError(
            "Could not reach the server. Check your connection and refresh."
          );
        }
      } finally {
        if (active) {
          setCheckingAuth(false);
        }
      }
    }

    loadUserAndProfile();

    return () => {
      active = false;
    };
  }, []);

  const digitsOnly = rawValue.replace(/[,\s]/g, "");
  const parsedValue =
    /^\d+$/.test(digitsOnly) && Number(digitsOnly) <= MAX_VALUE_UGX
      ? Number(digitsOnly)
      : null;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const client = getNeonClient();
    if (!client || !user) {
      setError("Please log in first.");
      return;
    }

    const trimmedTitle = title.trim();
    const trimmedWants = wants.trim();
    const trimmedDescription = description.trim();
    const trimmedArea = area.trim();

    if (!trimmedTitle) {
      setError("Tell people what you have.");
      return;
    }

    if (!trimmedWants) {
      setError("Tell people what you want in return.");
      return;
    }

    if (parsedValue === null) {
      setError(
        "Enter a whole number in UGX (for example 250000, up to 2,000,000,000)."
      );
      return;
    }

    if (!trimmedArea) {
      setError("Enter your area.");
      return;
    }

    setSubmitting(true);

    try {
      const { error: insertError } = await client.from("items").insert({
        owner_id: user.id,
        title: trimmedTitle,
        description: trimmedDescription || null,
        condition,
        est_value_ugx: parsedValue,
        wants: trimmedWants,
        area: trimmedArea,
        status: "open",
      });

      if (insertError) {
        setError(
          insertError.message || "Could not post your item. Please try again."
        );
        return;
      }

      // If the user's profile did not have an area saved yet (e.g. switched devices
      // after confirming email), store it quietly so future posts prefill it.
      if (!profileAreaLoaded) {
        await client.from("profiles").upsert(
          {
            id: user.id,
            display_name: getUserDisplayName(user),
            area: trimmedArea,
          },
          { onConflict: "id" }
        );
        setProfileAreaLoaded(true);
      }

      setPostedTitle(trimmedTitle);
    } catch {
      setError(
        "Could not reach the server. Check your connection and try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handlePostAnother() {
    setTitle("");
    setWants("");
    setDescription("");
    setCondition("Good");
    setRawValue("");
    setError(null);
    setPostedTitle(null);
  }

  if (checkingAuth) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-line bg-surface p-6 text-center text-sm text-muted">
        Checking your account...
      </div>
    );
  }

  if (configError) {
    return (
      <div
        role="alert"
        className="mx-auto max-w-md rounded-xl border border-accent bg-surface p-6 text-sm text-ink"
      >
        {configError}
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md space-y-4 rounded-xl border border-line bg-surface p-6 text-center">
        <h1 className="text-xl font-bold text-ink">Log in to post an item</h1>
        <p className="text-sm text-muted">
          You need an account so people can swap with you safely.
        </p>
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <Link
            href="/login?next=/post"
            className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-lg bg-brand px-4 text-sm font-semibold text-white"
          >
            Log in
          </Link>
          <Link
            href="/signup"
            className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-lg border border-line bg-surface px-4 text-sm font-medium text-ink hover:bg-page"
          >
            Create account
          </Link>
        </div>
      </div>
    );
  }

  if (postedTitle) {
    return (
      <div className="mx-auto max-w-md space-y-4 rounded-xl border border-line bg-surface p-6">
        <h1 className="text-xl font-bold text-brand">Item posted</h1>
        <p className="text-sm leading-relaxed text-ink">
          <strong>{postedTitle}</strong> is now live on the home feed for people
          to see.
        </p>
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <Link
            href="/"
            className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-lg bg-brand px-4 text-sm font-semibold text-white"
          >
            View feed
          </Link>
          <button
            type="button"
            onClick={handlePostAnother}
            className="min-h-[44px] flex-1 rounded-lg border border-line bg-surface px-4 text-sm font-medium text-ink hover:bg-page"
          >
            Post another
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md space-y-5">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          Post an item
        </h1>
        <p className="text-sm text-muted">
          Tell people what you have and what you want in return.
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
          <label htmlFor="title" className="block text-sm font-medium text-ink">
            What do you have?
          </label>
          <input
            id="title"
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Infinix Hot 30 (128GB)"
            className="min-h-[44px] w-full rounded-lg border border-line bg-surface px-3.5 text-sm text-ink"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="wants" className="block text-sm font-medium text-ink">
            What do you want?
          </label>
          <input
            id="wants"
            type="text"
            required
            value={wants}
            onChange={(e) => setWants(e.target.value)}
            placeholder="e.g. Small fridge or microwave"
            className="min-h-[44px] w-full rounded-lg border border-line border-l-4 border-l-accent bg-surface px-3.5 text-sm text-ink"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="description"
            className="block text-sm font-medium text-ink"
          >
            Short details <span className="text-muted">(optional)</span>
          </label>
          <textarea
            id="description"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Battery health, colour, missing parts, or age"
            className="w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-sm text-ink"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="condition"
              className="block text-sm font-medium text-ink"
            >
              Condition
            </label>
            <select
              id="condition"
              value={condition}
              onChange={(e) => setCondition(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink"
            >
              {CONDITION_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="est-value"
              className="block text-sm font-medium text-ink"
            >
              Rough value (UGX)
            </label>
            <input
              id="est-value"
              type="text"
              inputMode="numeric"
              required
              value={rawValue}
              onChange={(e) => setRawValue(e.target.value)}
              placeholder="e.g. 350000"
              className="min-h-[44px] w-full rounded-lg border border-line bg-surface px-3.5 text-sm text-ink"
            />
            {parsedValue !== null && (
              <p className="text-xs text-muted">
                Shown as: About {formatUgx(parsedValue)}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="area" className="block text-sm font-medium text-ink">
            Area
          </label>
          <input
            id="area"
            type="text"
            required
            list="post-areas"
            value={area}
            onChange={(e) => setArea(e.target.value)}
            placeholder="e.g. Busega, Nakawa, Entebbe"
            className="min-h-[44px] w-full rounded-lg border border-line bg-surface px-3.5 text-sm text-ink"
          />
          <datalist id="post-areas">
            {SUGGESTED_AREAS.map((spot) => (
              <option key={spot} value={spot} />
            ))}
          </datalist>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="min-h-[44px] w-full rounded-lg bg-brand px-4 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60"
        >
          {submitting ? "Posting..." : "Post item"}
        </button>
      </form>
    </div>
  );
}
