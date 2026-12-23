"use client";
import { client } from "./neon";
import { useEffect, useState } from "react";
const off = {
  push: false,
  pushKey: "",
  review: false,
  value: false,
  photos: false,
  sms: false,
  verification: false,
};
let config: Promise<typeof off> | undefined;
export function useServices() {
  const [flags, set] = useState(off);
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_SWAPIT_DEMO === "1") return;
    config ??= fetch("/api/services")
      .then((r) => (r.ok ? r.json() : off))
      .catch(() => off);
    void config.then(set);
  }, []);
  return flags;
}
export async function service(
  path:
    | "review"
    | "push"
    | "value"
    | "photo"
    | "verification"
    | "sms"
    | "withdrawal",
  data: Record<string, unknown>,
) {
  const token = (await client().auth.token()).data?.token;
  if (!token) throw Error("Please log in again.");
  const remove = path === "withdrawal";
  const r = await fetch("/api/" + (remove ? "verification" : path), {
    method: remove ? "DELETE" : "POST",
    headers: {
      authorization: "Bearer " + token,
      "content-type": "application/json",
    },
    body: remove ? undefined : JSON.stringify(data),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(30000),
  });
  const result = await r.json();
  if (!r.ok) throw Error(result.error || "Service unavailable.");
  return result;
}
