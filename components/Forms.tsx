"use client";
import { T } from "@/components/Language";

import { useMarket, actors } from "./Market";
import { SUGGESTED_AREAS } from "@/lib/types";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { message } from "@/lib/profile";

export function useTask() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run };
}
export function Feedback({ error }: { error: string }) {
  return error ? (
    <p className="warn" role="alert">
      {error}
    </p>
  ) : null;
}
export function Area({ value }: { value?: string }) {
  return (
    <label>
      <T>Area</T>
      <input
        name="area"
        placeholder="e.g. Ntinda"
        list="areas"
        defaultValue={value}
        minLength={2}
        maxLength={60}
        required
      />
      <datalist id="areas">
        {SUGGESTED_AREAS.map((a) => (
          <option key={a}>{a}</option>
        ))}
      </datalist>
    </label>
  );
}
export function LoginPrompt({ next }: { next: string }) {
  const { demo, switchDemo } = useMarket();
  return (
    <div className="panel narrow stack">
      <h2>{demo ? "Choose a demo member" : "Log in to continue"}</h2>
      {demo ? (
        actors.slice(1).map((a, i) => (
          <button className="btn" key={a} onClick={() => switchDemo(i + 1)}>
            {a}
          </button>
        ))
      ) : (
        <>
          <p>
            Use your account to post items, make offers and manage your swaps.
          </p>
          <Link
            className="btn"
            href={"/login?next=" + encodeURIComponent(next)}
          >
            <T>Log in</T>
          </Link>
          <Link
            className="alt"
            href={"/signup?next=" + encodeURIComponent(next)}
          >
            <T>Create account</T>
          </Link>
        </>
      )}
    </div>
  );
}
export function Private({
  children,
  profile = false,
}: {
  children: ReactNode;
  profile?: boolean;
}) {
  const { user, ready, dashboard, problem } = useMarket(),
    path = usePathname(),
    search = useSearchParams().toString(),
    next = search ? path + "?" + search : path;
  if (!ready) return <div className="empty">Checking your account…</div>;
  if (!user) return <LoginPrompt next={next} />;
  if (problem)
    return (
      <div className="empty">Your account could not load. Use Retry above.</div>
    );
  if (profile && !dashboard.profile?.accepted_at)
    return (
      <div className="panel narrow stack">
        <h2>
          <T>Finish your profile</T>
        </h2>
        <p>Choose your public name and usual swap area before trading.</p>
        <Link
          className="btn"
          href={"/account?next=" + encodeURIComponent(next)}
        >
          <T>Set up profile</T>
        </Link>
      </div>
    );
  return children;
}
