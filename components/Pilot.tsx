"use client";
import { useRef, useState } from "react";
import { Camera, Check, Sparkles, MessageSquare } from "lucide-react";
import { compress, photoTypes } from "@/lib/photo";
import { formatUgx } from "@/lib/format";
import { useMarket } from "./Market";
import { T, useLanguage } from "./Language";
import { Feedback, useTask } from "./Forms";
export function Portrait() {
  const {
      request,
      dashboard: { profile },
      refresh,
    } = useMarket(),
    { busy, error, run } = useTask(),
    input = useRef<HTMLInputElement>(null),
    { t } = useLanguage();
  if (!profile?.accepted_at || profile.status !== "active") return null;
  function save(file?: File) {
    void run(async () => {
      const p_photo = file ? await compress(file, true) : null;
      await request("sw_avatar", { p_photo });
      await refresh();
    });
  }
  return (
    <div className="stack">
      <div className="facts">
        {profile.avatar ? (
          <img
            src={profile.avatar}
            className="portrait big"
            alt={t("Profile photo")}
          />
        ) : (
          <span className="monogram">{profile.display_name[0]}</span>
        )}
        <input
          type="file"
          ref={input}
          hidden
          accept={photoTypes}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) save(f);
          }}
        />
        <button
          className="alt"
          type="button"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          <Camera size={17} />
          {t(profile.avatar ? "Replace photo" : "Add profile photo")}
        </button>
        {profile.avatar && (
          <button
            className="quiet"
            type="button"
            disabled={busy}
            onClick={() => save()}
          >
            <T>Remove photo</T>
          </button>
        )}
      </div>
      <small>
        <T>Your profile photo is public and saves immediately.</T>
      </small>
      <Feedback error={error} />
    </div>
  );
}
const plans = [
  ["Standard listing", 0],
  ["Listing boost", 1000],
  ["Featured for 7 days", 3000],
  ["Premium per month", 10000],
  ["Business per month", 20000],
] as const;
export function Pilot() {
  const {
      request,
      dashboard: { profile },
    } = useMarket(),
    { busy, error, run } = useTask(),
    [done, setDone] = useState(false),
    { t } = useLanguage();
  if (!profile?.accepted_at || profile.status !== "active") return null;
  return (
    <section className="panel narrow stack">
      <h2>
        <T>Kampala pilot</T>
      </h2>
      <p>
        <T>List a real item, try a match and tell us where you got stuck.</T>
      </p>
      <details className="plans">
        <summary>
          <Sparkles size={18} />
          <T>Preview future plans</T>
        </summary>
        <p>
          <T>
            Posting is free. These prices are proposals. No payment is
            collected.
          </T>
        </p>
        {plans.map(([name, cost]) => (
          <div key={name}>
            <span>{t(name)}</span>
            <strong>{cost ? formatUgx(cost) : t("Free")}</strong>
          </div>
        ))}
      </details>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          void run(async () => {
            await request("sw_feedback", {
              p_text: new FormData(form).get("feedback"),
            });
            form.reset();
            setDone(true);
          });
        }}
      >
        <label>
          <T>Feedback for the SwapIt team</T>
          <textarea
            rows={3}
            required
            minLength={3}
            maxLength={500}
            name="feedback"
            onChange={() => setDone(false)}
          />
        </label>
        <small>
          <T>
            Your public name goes with this message. Leave out private details.
          </T>
        </small>
        <Feedback error={error} />
        {done && (
          <p role="status">
            <Check size={16} /> <T>Thanks for helping us improve SwapIt.</T>
          </p>
        )}
        <button className="alt" disabled={busy}>
          <MessageSquare size={16} />
          <T>Send feedback</T>
        </button>
      </form>
    </section>
  );
}
