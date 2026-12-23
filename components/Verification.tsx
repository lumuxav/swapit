"use client";
import { T, useLanguage } from "@/components/Language";

import { useState } from "react";
import { service, useServices } from "@/lib/optional";
import { useMarket } from "./Market";
import { Feedback, useTask } from "./Forms";
import { compress } from "@/lib/photo";
import { NEW_ACCOUNT_LIMIT } from "@/lib/config";
export function Verification() {
  const { t } = useLanguage();

  const {
    dashboard: { profile, items, pending_id },
    refresh,
  } = useMarket();
  const flags = useServices(),
    [sent, setSent] = useState(false),
    [notice, setNotice] = useState(""),
    [level, setLevel] = useState(profile?.verification_level === 2 ? 3 : 2);
  const { busy, error, run } = useTask();
  if (!profile?.accepted_at || profile.status !== "active") return null;
  const canReview =
    flags.verification &&
    items.some(
      (i) => i.status === "open" && (i.est_value_ugx || 0) > NEW_ACCOUNT_LIMIT,
    ) &&
    profile.verification_level < 3;
  return (
    <section className="panel narrow stack">
      <h2>
        <T>Verification</T>
      </h2>
      <p>
        {t(
          profile.phone_verified_at
            ? "Phone verified"
            : profile.phone
              ? "Phone saved · not verified"
              : "No phone number saved",
        )}
      </p>
      {flags.sms &&
        profile.phone &&
        !profile.phone_verified_at &&
        (sent ? (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const code = new FormData(e.currentTarget).get("code");
              void run(async () => {
                await service("sms", { action: "check", code });
                await refresh();
              });
            }}
          >
            <label>
              <T>SMS code</T>
              <input
                required
                name="code"
                autoComplete="one-time-code"
                inputMode="numeric"
                maxLength={10}
              />
            </label>
            <button className="btn" disabled={busy}>
              <T>Verify phone</T>
            </button>
            <button
              type="button"
              className="quiet"
              onClick={() => setSent(false)}
            >
              <T>Start again</T>
            </button>
          </form>
        ) : (
          <button
            className="alt"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await service("sms", { action: "send" });
                setSent(true);
              })
            }
          >
            <T>Send verification SMS</T>
          </button>
        ))}
      <p>
        {t(
          profile.verification_level === 1
            ? "Basic member · identity not checked"
            : profile.verification_level === 2
              ? "ID checked"
              : "Trusted member",
        )}
      </p>
      {notice && <p role="status">{t(notice)}</p>}
      {pending_id ? (
        <>
          <p>
            <T>Identity review pending.</T>
          </p>
          {flags.photos && (
            <button
              className="alt"
              disabled={busy}
              onClick={() => {
                if (
                  !confirm(
                    t("Withdraw your request and remove the submitted photos?"),
                  )
                )
                  return;
                void run(async () => {
                  const result = await service("withdrawal", {});
                  setNotice(
                    result.removed
                      ? "Review withdrawn. Photos removed."
                      : "Review withdrawn. Photo removal is pending.",
                  );
                  await refresh();
                });
              }}
            >
              <T>Withdraw ID review</T>
            </button>
          )}
        </>
      ) : (
        canReview && (
          <details>
            <summary>
              <T>Optional high-value ID check</T>
            </summary>
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                void run(async () => {
                  setNotice("");
                  await service("verification", {
                    level,
                    id: await compress(data.get("id") as File),
                    selfie:
                      level === 3
                        ? await compress(data.get("selfie") as File)
                        : null,
                    consent: data.has("agree"),
                  });
                  await refresh();
                });
              }}
            >
              <p>
                <T>
                  For high-value listings, an operator can check your identity
                  to help other traders assess trust. Photos stay private and
                  are scheduled for removal within seven days. This does not
                  change your first three swaps limit.
                </T>
              </p>
              <label>
                <T>Type of review</T>
                <select
                  value={level}
                  onChange={(e) => setLevel(Number(e.target.value))}
                >
                  {profile.verification_level === 1 && (
                    <option value={2}>
                      <T>Student or work ID</T>
                    </option>
                  )}
                  <option value={3}>
                    <T>National ID and selfie</T>
                  </option>
                </select>
              </label>
              <label>
                <T>ID photo</T>
                <input
                  type="file"
                  name="id"
                  accept="image/jpeg,image/png,image/webp"
                  required
                />
              </label>
              {level === 3 && (
                <label>
                  <T>Selfie</T>
                  <input
                    type="file"
                    name="selfie"
                    accept="image/jpeg,image/png,image/webp"
                    required
                  />
                </label>
              )}
              <label className="check">
                <input type="checkbox" name="agree" required />
                <T>I agree to this private review of my photos.</T>
              </label>
              <button className="btn" disabled={busy}>
                <T>Submit for review</T>
              </button>
            </form>
          </details>
        )
      )}
      <Feedback error={error} />
    </section>
  );
}
