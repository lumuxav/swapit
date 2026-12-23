"use client";
import { T, useLanguage } from "@/components/Language";

import { useState } from "react";
import { Flag } from "lucide-react";
import { Feedback, useTask } from "./Forms";
import { useMarket } from "./Market";
import { NEW_ACCOUNT_LIMIT, STARTER_SWAPS } from "@/lib/config";
import { formatUgx } from "@/lib/format";
import Link from "next/link";
export function Report({
  kind,
  subject,
  people,
  accepted = false,
}: {
  kind: "swap" | "member" | "chain";
  subject: string;
  people?: { name: string; member_id: string; mine: boolean }[];
  accepted?: boolean;
}) {
  const { t } = useLanguage();

  const { user, request, refresh } = useMarket(),
    { error, busy, run } = useTask();
  const [sent, setSent] = useState(false);
  if (!user) return null;
  if (sent)
    return (
      <p role="status">
        <T>Report submitted for review.</T>
      </p>
    );
  return (
    <details>
      <summary>
        <Flag size={15} />{" "}
        {t(kind === "member" ? "Report profile" : "Report swap")}
      </summary>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          void run(async () => {
            await request("sw_flag", {
              p_kind: kind,
              p_subject: subject,
              p_reason: form.get("reason"),
              p_member: form.get("member"),
            });
            setSent(true);
            await refresh();
          });
        }}
      >
        {people && (
          <label>
            <T>Who are you reporting?</T>
            <select name="member" required>
              <option value="">
                <T>Choose member</T>
              </option>
              {people
                .filter((p) => !p.mine)
                .map((p) => (
                  <option value={p.member_id} key={p.member_id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </label>
        )}
        {accepted && (
          <p>
            <T>
              Reporting this exchange pauses handover confirmation for everyone
              while it is reviewed.
            </T>
          </p>
        )}
        <label>
          <T>What happened?</T>
          <textarea name="reason" minLength={3} maxLength={300} required />
        </label>
        <Feedback error={error} />
        <button disabled={busy} className="alt">
          <T>Submit report</T>
        </button>
      </form>
    </details>
  );
}
export function Limit() {
  const { t } = useLanguage();

  const {
    dashboard: { profile, policy },
  } = useMarket();
  return profile &&
    (policy?.starter ?? profile.completed_swaps < STARTER_SWAPS) ? (
    <div className="safety">
      {t(
        "Until everyone has completed {count} swaps, each item must be worth {limit} or less.",
        {
          count: STARTER_SWAPS,
          limit: formatUgx(policy?.cap ?? NEW_ACCOUNT_LIMIT),
        },
      )}
      {policy?.verified && (
        <T>
          Members with a verified phone and a reviewed national ID can also
          qualify.
        </T>
      )}
    </div>
  ) : null;
}
export function AccountSafety() {
  const { t } = useLanguage();

  const {
      dashboard: { profile, policy },
      request,
      refresh,
      demo,
    } = useMarket(),
    { busy, error, run } = useTask();
  const [reports, setReports] = useState<
    { kind: string; reason: string; resolved: boolean }[] | null
  >(null);
  return (
    <section className="panel narrow stack">
      <h2>
        <T>Privacy and safety</T>
      </h2>
      <Limit />
      <Link href="/privacy">
        <T>How your information is used</T>
      </Link>
      <button
        className="alt"
        disabled={busy}
        onClick={() =>
          run(async () => setReports(await request("sw_my_reports")))
        }
      >
        <T>View my reports</T>
      </button>
      {reports &&
        (!reports.length ? (
          <p>
            <T>No reports submitted.</T>
          </p>
        ) : (
          reports.map((r, i) => (
            <p key={i}>
              <strong>
                {t(r.kind)} · {t(r.resolved ? "Reviewed" : "Submitted")}
              </strong>
              <br />
              {r.reason}
            </p>
          ))
        ))}
      {!demo &&
        (profile?.deletion_requested_at ? (
          <p role="status">
            <T>
              Your deletion request is pending review. Your public profile is
              hidden.
            </T>
          </p>
        ) : (
          <details>
            <summary>
              <T>Request account deletion</T>
            </summary>
            <div className="stack">
              <p>
                <T>
                  This hides your profile and listings, removes your phone
                  number and pauses trading. An operator must finish removing
                  the account and related records.
                </T>
              </p>
              <button
                className="alt"
                disabled={busy}
                onClick={() => {
                  if (
                    confirm(
                      t("Request account deletion and hide your listings now?"),
                    )
                  )
                    void run(async () => {
                      await request("sw_deletion_request");
                      await refresh();
                    });
                }}
              >
                <T>Request deletion</T>
              </button>
            </div>
          </details>
        ))}
      <Feedback error={error} />
    </section>
  );
}
