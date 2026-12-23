"use client";
import { Private, Feedback, useTask } from "@/components/Forms";
import { useMarket } from "@/components/Market";
import { useState, useEffect } from "react";
type Report = {
  id: string;
  kind: string;
  reason: string;
  reported_at: string;
  display_name: string;
  item?: string;
  status: string;
};
export default function Admin() {
  return (
    <Private>
      <Queue />
    </Private>
  );
}
function Queue() {
  const {
      request,
      dashboard: { moderator },
    } = useMarket(),
    { busy, error, run } = useTask();
  const [reports, setReports] = useState<Report[]>([]);
  function submit(p_action: string, p_report: string | null = null) {
    if (
      p_report &&
      !confirm(
        p_action === "dismiss"
          ? "Dismiss this report after review?"
          : "Freeze this account and hide their listings?",
      )
    )
      return;
    void run(async () =>
      setReports(
        await request<Report[]>("sw_moderate", { p_action, p_report }),
      ),
    );
  }
  useEffect(() => {
    if (moderator) submit("list");
  }, [moderator]);
  if (!moderator)
    return <div className="empty">Moderator access required.</div>;
  return (
    <div className="formPage stack">
      <h1>Reports</h1>
      <Feedback error={error} />
      {!reports.length && !busy && !error && <p>No open reports.</p>}
      {reports.map((r) => (
        <article className="panel stack" key={r.id}>
          <span className="tag">
            {r.kind} · {r.status}
          </span>
          <h3>{r.display_name}</h3>
          <strong>{r.item}</strong>
          <p>{r.reason}</p>
          <small>{new Date(r.reported_at).toLocaleDateString("en-UG")}</small>
          <div className="facts">
            <button
              disabled={busy}
              className="alt"
              onClick={() => submit("dismiss", r.id)}
            >
              Dismiss
            </button>
            <button
              disabled={busy}
              className="btn"
              onClick={() => submit("freeze", r.id)}
            >
              Freeze account
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}
