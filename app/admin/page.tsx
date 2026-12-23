"use client";

import { useEffect, useState } from "react";
import {
  Inbox,
  Package,
  Users,
  ArrowRightLeft,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { Private, Feedback, useTask } from "@/components/Forms";
import { T, useLanguage } from "@/components/Language";
import { useMarket } from "@/components/Market";
import { Operations } from "@/components/Operations";

const categories = [
  {
    label: "All reports",
    icon: Inbox,
    kinds: ["item", "member", "swap", "chain"],
  },
  { label: "Listings", icon: Package, kinds: ["item"] },
  { label: "Members", icon: Users, kinds: ["member"] },
  { label: "Disputes", icon: ArrowRightLeft, kinds: ["swap", "chain"] },
];
const reportTypes = {
  item: "Listing",
  member: "Member",
  swap: "Direct swap",
  chain: "3-way swap",
};
type Report = {
  id: string;
  kind: keyof typeof reportTypes;
  reason: string;
  reported_at: string;
  display_name: string | null;
  item: string | null;
  status: string;
};
export default function Admin() {
  const { canModerate, user } = useMarket();
  return (
    <Private>
      {canModerate ? (
        <Queue key={user?.id} />
      ) : (
        <div className="empty">
          <T>Moderator access required.</T>
        </div>
      )}
    </Private>
  );
}
function Queue() {
  const { request } = useMarket();
  const { busy, error, run } = useTask();
  const { t } = useLanguage();
  const [reports, setReports] = useState<Report[] | null>(null);
  const [revision, bump] = useState(0);
  const [filter, setFilter] = useState(categories[0]);

  function submit(
    p_action: "list" | "dismiss" | "freeze",
    p_report: string | null = null,
  ) {
    if (
      p_report &&
      !confirm(
        t(
          p_action === "dismiss"
            ? "Dismiss this report after review?"
            : "Freeze this account and hide their listings?",
        ),
      )
    )
      return;
    void run(async () => {
      setReports(
        await request<Report[]>("sw_moderate", { p_action, p_report }),
      );
      bump((n) => n + 1);
    });
  }

  useEffect(() => {
    submit("list");
  }, []);

  const visible = reports?.filter((r) => filter.kinds.includes(r.kind));
  return (
    <div className="adminPage stack">
      <div className="adminHeading">
        <div>
          <h1>
            <T>Admin dashboard</T>
          </h1>
          <p>
            <T>Review reports about listings, members and swaps.</T>
          </p>
        </div>
        <button className="alt" onClick={() => submit("list")} disabled={busy}>
          <RefreshCw size={16} aria-hidden="true" />
          <T>Refresh</T>
        </button>
      </div>
      <Operations revision={revision}>
        <Feedback error={error} />
        {reports === null && !error && (
          <p role="status">
            <T>Loading reports…</T>
          </p>
        )}
        {reports && (
          <>
            <div
              className="reportFilters"
              role="group"
              aria-label={t("Filter open reports")}
            >
              {categories.map((category) => (
                <button
                  key={category.label}
                  aria-pressed={filter === category}
                  onClick={() => setFilter(category)}
                >
                  <category.icon size={19} aria-hidden="true" />
                  <span>{t(category.label)}</span>
                  <strong>
                    {
                      reports.filter((r) => category.kinds.includes(r.kind))
                        .length
                    }
                  </strong>
                </button>
              ))}
            </div>
            {reports.length === 100 && (
              <p>
                <T>Showing the first 100 open reports.</T>
              </p>
            )}
            <section className="stack" aria-busy={busy}>
              <h2>
                <T>Open reports</T>
              </h2>
              {visible?.length === 0 && (
                <div className="empty adminEmpty" role="status">
                  <ShieldCheck size={34} aria-hidden="true" />
                  <h3>
                    {t(
                      reports.length
                        ? "No reports in this category"
                        : "No open reports",
                    )}
                  </h3>
                  {reports.length ? (
                    <button
                      className="alt"
                      onClick={() => setFilter(categories[0])}
                    >
                      <T>Show all reports</T>
                    </button>
                  ) : (
                    <p>
                      <T>New reports will appear here for review.</T>
                    </p>
                  )}
                </div>
              )}
              {visible?.map((r) => (
                <article className="panel stack" key={r.id}>
                  <div className="facts">
                    <span className="badge">{t(reportTypes[r.kind])}</span>
                    {r.status === "frozen" && (
                      <span className="tag">
                        <T>Frozen</T>
                      </span>
                    )}
                    <time dateTime={r.reported_at}>
                      {new Date(r.reported_at).toLocaleString("en-UG")}
                    </time>
                  </div>
                  <h3>{r.display_name || t("Member")}</h3>
                  {r.item && <strong>{r.item}</strong>}
                  <p className="copy">{r.reason}</p>
                  <div className="facts">
                    <button
                      disabled={busy}
                      className="alt"
                      onClick={() => submit("dismiss", r.id)}
                    >
                      <T>Dismiss</T>
                    </button>
                    <button
                      disabled={busy}
                      className="btn"
                      onClick={() => submit("freeze", r.id)}
                    >
                      <T>Freeze account</T>
                    </button>
                  </div>
                </article>
              ))}
            </section>
          </>
        )}
      </Operations>
    </div>
  );
}
