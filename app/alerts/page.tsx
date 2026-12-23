"use client";
import { PushControl } from "@/components/Install";
import { T, useLanguage } from "@/components/Language";

import { Private, Feedback, useTask } from "@/components/Forms";
import { useMarket } from "@/components/Market";
import Link from "next/link";
import { translateAlert } from "@/lib/luganda";
import { Bell } from "lucide-react";
export default function Alerts() {
  return (
    <Private>
      <Inbox />
    </Private>
  );
}
function Inbox() {
  const { t } = useLanguage();

  const {
      dashboard: { alerts },
      request,
      refresh,
    } = useMarket(),
    { busy, error, run } = useTask();
  return (
    <div className="formPage stack">
      <div className="sectionhead">
        <h1>
          <T>Alerts</T>
        </h1>
        {alerts.some((a) => !a.seen) && (
          <button
            className="alt"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await request("sw_read_alerts", { p_through: alerts[0].id });
                await refresh();
              })
            }
          >
            <T>Mark all read</T>
          </button>
        )}
      </div>
      <PushControl />
      <Feedback error={error} />
      {alerts.length === 0 && (
        <div className="empty">
          <Bell />
          <h3>
            <T>You’re up to date</T>
          </h3>
          <p>
            <T>Swap activity and group decisions will appear here.</T>
          </p>
        </div>
      )}
      {alerts.map((a) => (
        <Link className="panel stack" href={a.destination} key={a.id}>
          <div className="facts">
            {!a.seen && (
              <span className="tag">
                <T>New alert</T>
              </span>
            )}
            <strong>{translateAlert(a.body, t)}</strong>
          </div>
          <small>{new Date(a.created_at).toLocaleString("en-UG")}</small>
        </Link>
      ))}
      <Link className="alt" href="/groups">
        <T>Browse groups</T>
      </Link>
    </div>
  );
}
