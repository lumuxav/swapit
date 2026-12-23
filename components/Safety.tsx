"use client";
import { T } from "@/components/Language";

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
  const { user, request, refresh } = useMarket(),
    { error, busy, run } = useTask();
  const [sent, setSent] = useState(false);
  if (!user) return null;
  if (sent) return <p role="status">Report submitted for review.</p>;
  return (
    <details>
      <summary>
        <Flag size={15} /> Report {kind === "member" ? "profile" : "swap"}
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
            Who are you reporting?
            <select name="member" required>
              <option value="">Choose member</option>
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
            Reporting this exchange pauses handover confirmation for everyone
            while it is reviewed.
          </p>
        )}
        <label>
          What happened?
          <textarea name="reason" minLength={3} maxLength={300} required />
        </label>
        <Feedback error={error} />
        <button disabled={busy} className="alt">
          Submit report
        </button>
      </form>
    </details>
  );
}
export function Limit() {
  const {
    dashboard: { profile },
  } = useMarket();
  return profile && profile.completed_swaps < STARTER_SWAPS ? (
    <div className="safety">
      Until everyone has completed {STARTER_SWAPS} swaps, each item must be
      worth {formatUgx(NEW_ACCOUNT_LIMIT)} or less.
    </div>
  ) : null;
}
export function AccountSafety() {
  const {
      dashboard: { profile },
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
      <Link href="/privacy">How your information is used</Link>
      <button
        className="alt"
        disabled={busy}
        onClick={() =>
          run(async () => setReports(await request("sw_my_reports")))
        }
      >
        View my reports
      </button>
      {reports &&
        (!reports.length ? (
          <p>No reports submitted.</p>
        ) : (
          reports.map((r, i) => (
            <p key={i}>
              <strong>
                {r.kind} · {r.resolved ? "Reviewed" : "Submitted"}
              </strong>
              <br />
              {r.reason}
            </p>
          ))
        ))}
      {!demo &&
        (profile?.deletion_requested_at ? (
          <p role="status">
            Your deletion request is pending review. Your public profile is
            hidden.
          </p>
        ) : (
          <details>
            <summary>Request account deletion</summary>
            <div className="stack">
              <p>
                This hides your profile and listings, removes your phone number
                and pauses trading. An operator must finish removing the account
                and related records.
              </p>
              <button
                className="alt"
                disabled={busy}
                onClick={() => {
                  if (
                    confirm(
                      "Request account deletion and hide your listings now?",
                    )
                  )
                    void run(async () => {
                      await request("sw_deletion_request");
                      await refresh();
                    });
                }}
              >
                Request deletion
              </button>
            </div>
          </details>
        ))}
      <Feedback error={error} />
    </section>
  );
}
