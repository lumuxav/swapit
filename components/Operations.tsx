"use client";
import { useEffect, useState, type ReactNode } from "react";
import {
  Users,
  Package,
  ArrowRightLeft,
  Flag,
  ShieldCheck,
  ClipboardList,
  Settings2,
  MessagesSquare,
  History,
} from "lucide-react";
import { Feedback, useTask } from "./Forms";
import { T, useLanguage } from "./Language";
import { useMarket } from "./Market";
import { formatUgx } from "@/lib/format";
import { message } from "@/lib/profile";
import { service, useServices } from "@/lib/optional";

type Config = {
  starter_cap: number;
  allow_verified: boolean;
  screen_listings: boolean;
};
type Data = {
  settings: Config;
  stats: Record<string, number>;
  members: {
    id: string;
    name: string;
    area: string;
    status: string;
    completed_swaps: number;
    verification_level: number;
    deleting: boolean;
    staff: boolean;
    mine: boolean;
  }[];
  listings: {
    id: string;
    title: string;
    price: number;
    owner: string;
    status: string;
    approved: boolean;
    area: string;
    mine: boolean;
    active: boolean;
  }[];
  holds: { id: string; kind: string; disputed_at: string }[];
  checks: { id: string; name: string; level: number; expires_at: string }[];
  feedback: { id: string; body: string; name: string; created_at: string }[];
  history: {
    id: number;
    name: string;
    action: string;
    reason: string;
    created_at: string;
  }[];
};
const sections = [
  ["reports", "Reports", Flag],
  ["members", "Accounts", Users],
  ["listings", "Inventory", Package],
  ["holds", "Handover holds", ShieldCheck],
  ["checks", "ID requests", ClipboardList],
  ["feedback", "Feedback", MessagesSquare],
  ["settings", "Trading rules", Settings2],
  ["history", "Activity log", History],
] as const;
const labels: Record<string, string> = {
  approve: "Approve listing",
  remove: "Remove listing",
  relist: "Restore listing",
  suspend: "Suspend account",
  restore: "Reinstate account",
  release: "Release hold",
  settings: "Save trading rules",
  dismiss: "Dismiss",
  freeze: "Freeze account",
  verify: "ID approved",
  reject: "ID declined",
};
const stats = [
  ["accounts", "Registered users", Users],
  ["open", "Open listings", Package],
  ["completed", "Completed swaps", ArrowRightLeft],
  ["reviews", "Awaiting approval", ClipboardList],
] as const;
type Section = (typeof sections)[number][0];
function date(iso: string) {
  return new Date(iso).toLocaleString("en-UG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Kampala",
  });
}
export function Operations({
  children,
  revision,
}: {
  children: ReactNode;
  revision: number;
}) {
  const { request, refresh } = useMarket(),
    { t } = useLanguage(),
    { busy, error, run } = useTask();
  const [page, setPage] = useState<Section>("reports"),
    [q, query] = useState(""),
    [offset, go] = useState(0),
    [v, reload] = useState(0);
  const [data, set] = useState<Data | null>(null),
    [problem, fail] = useState(""),
    [notice, note] = useState("");
  useEffect(() => {
    let live = true;
    fail("");
    const timer = setTimeout(
      () => {
        void request<Data>("sw_operations", { p_query: q, p_offset: offset })
          .then((d) => {
            if (live) set(d);
          })
          .catch((e) => {
            if (live) {
              set(null);
              fail(message(e));
            }
          });
      },
      q ? 250 : 0,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [request, q, offset, v, revision]);
  function update() {
    reload((n) => n + 1);
    void refresh();
  }
  function act(
    action: string,
    id: string | null,
    name: string,
    settings?: Config,
  ) {
    const reason = prompt(
      t("Give a reason for this change.") +
        "\n" +
        t(labels[action]) +
        " · " +
        name,
    );
    if (!reason?.trim()) return;
    note("");
    void run(async () => {
      await request("sw_manage", {
        p_action: action,
        p_subject: id,
        p_reason: reason,
        p_cap: settings?.starter_cap ?? null,
        p_verified: settings?.allow_verified ?? null,
        p_screen: settings?.screen_listings ?? null,
      });
      update();
      note("Changes saved.");
    });
  }
  function action(a: string, id: string, name: string) {
    return (
      <button
        type="button"
        disabled={busy}
        className={["remove", "suspend"].includes(a) ? "danger alt" : "alt"}
        onClick={() => act(a, id, name)}
      >
        {t(labels[a])}
      </button>
    );
  }
  const list =
    page !== "reports" && page !== "settings" ? data?.[page] : undefined;
  return (
    <>
      {data && (
        <>
          <div className="opsStats">
            {stats.map(([k, title, Icon]) => (
              <div key={k}>
                <Icon size={19} />
                <strong>{data.stats[k]}</strong>
                {t(title)}
              </div>
            ))}
          </div>
          <div className="facts subStats">
            {[
              ["active", "Active profiles"],
              ["recent", "Listed in 7 days"],
              ["proposals", "Pending proposals"],
              ["disputes", "Disputed swaps"],
              ["checks", "Pending ID checks"],
            ].map(([k, label]) => (
              <span key={k}>
                {t(label)} <b>{data.stats[k]}</b>
              </span>
            ))}
          </div>
        </>
      )}
      <div className="opsNav">
        {sections.map(([key, title, Icon]) => (
          <button
            key={key}
            type="button"
            aria-pressed={page === key}
            onClick={() => {
              setPage(key);
              go(0);
              query("");
              note("");
            }}
          >
            <Icon size={16} />
            {t(title)}
          </button>
        ))}
      </div>
      <Feedback error={error || problem} />
      {notice && !error && <p role="status">{t(notice)}</p>}
      {page === "reports" ? (
        children
      ) : (
        <section className="panel stack operations">
          <h2>{t(sections.find((s) => s[0] === page)![1])}</h2>
          {(page === "members" || page === "listings") && (
            <input
              type="search"
              value={q}
              placeholder={t("Search by name, area or ID")}
              aria-label={t("Search by name, area or ID")}
              onChange={(e) => {
                query(e.target.value);
                go(0);
              }}
            />
          )}
          {data && (
            <>
              {page === "members" &&
                data.members.map((m) => (
                  <article key={m.id}>
                    <div>
                      <strong>{m.name}</strong>
                      <p>
                        {m.area} · {m.completed_swaps} {t("swaps")} ·{" "}
                        {t(m.status === "active" ? "Active" : "Frozen")}
                      </p>
                      <small>{m.id}</small>
                    </div>
                    {m.deleting ? (
                      <span className="tag">
                        <T>Deletion requested</T>
                      </span>
                    ) : m.staff ? (
                      <span className="tag">
                        <T>Administrator</T>
                      </span>
                    ) : (
                      action(
                        m.status === "active" ? "suspend" : "restore",
                        m.id,
                        m.name,
                      )
                    )}
                  </article>
                ))}
              {page === "listings" &&
                data.listings.map((i) => (
                  <article key={i.id}>
                    <div>
                      <strong>{i.title}</strong>
                      <p>
                        {i.owner} · {i.area} · {formatUgx(i.price)}
                      </p>
                      <span className="tag">
                        {t(
                          i.status === "review"
                            ? "Awaiting approval"
                            : i.status === "removed"
                              ? "Removed"
                              : i.approved
                                ? "Approved"
                                : "Open",
                        )}
                      </span>
                      <Inspect id={i.id} />
                    </div>
                    {!i.mine && (
                      <div className="facts">
                        {i.status === "removed" ? (
                          i.active && action("relist", i.id, i.title)
                        ) : (
                          <>
                            {i.active &&
                              !i.approved &&
                              action("approve", i.id, i.title)}
                            {action("remove", i.id, i.title)}
                          </>
                        )}
                      </div>
                    )}
                  </article>
                ))}
              {page === "holds" && (
                <>
                  <p>
                    <T>
                      Resolve every report and check with the participants
                      before releasing a hold. This does not confirm receipt.
                    </T>
                  </p>
                  {data.holds.map((h) => (
                    <article key={h.id}>
                      <div>
                        {t(h.kind === "swap" ? "Direct swap" : "3-way swap")} ·{" "}
                        {date(h.disputed_at)}
                        <p>{h.id}</p>
                      </div>
                      {action("release", h.id, h.id)}
                    </article>
                  ))}
                </>
              )}
              {page === "checks" && (
                <>
                  <p>
                    <T>
                      Only designated identity reviewers can open a request.
                      Documents stay private.
                    </T>
                  </p>
                  {data.checks.map((r) => (
                    <Review key={r.id} review={r} update={update} />
                  ))}
                </>
              )}
              {page === "feedback" &&
                data.feedback.map((r) => (
                  <article key={r.id}>
                    <div>
                      <strong>{r.name}</strong>
                      <p>{r.body}</p>
                    </div>
                    <time>{date(r.created_at)}</time>
                  </article>
                ))}
              {page === "history" &&
                data.history.map((r) => (
                  <article key={r.id}>
                    <div>
                      <strong>
                        {r.name} · {t(labels[r.action] ?? r.action)}
                      </strong>
                      <p>{t(r.reason)}</p>
                    </div>
                    <time>{date(r.created_at)}</time>
                  </article>
                ))}
              {page === "settings" && (
                <form
                  className="stack"
                  key={JSON.stringify(data.settings)}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const d = new FormData(e.currentTarget);
                    const starter_cap = Number(d.get("cap"));
                    act("settings", null, formatUgx(starter_cap), {
                      starter_cap,
                      allow_verified: d.has("verified"),
                      screen_listings: d.has("screen"),
                    });
                  }}
                >
                  <label>
                    <T>First three swaps limit (UGX)</T>
                    <input
                      type="number"
                      name="cap"
                      min={1000}
                      max={2000000000}
                      required
                      defaultValue={data.settings.starter_cap}
                    />
                  </label>
                  <label className="check">
                    <input
                      type="checkbox"
                      name="verified"
                      defaultChecked={data.settings.allow_verified}
                    />
                    <T>
                      Allow starters with both a verified phone and a reviewed
                      national ID to exceed the limit.
                    </T>
                  </label>
                  <label className="check">
                    <input
                      type="checkbox"
                      name="screen"
                      defaultChecked={data.settings.screen_listings}
                    />
                    <T>
                      Review all new and edited listings before publication.
                    </T>
                  </label>
                  <small>
                    <T>
                      Changes apply to the entire marketplace. Existing accepted
                      handovers keep their terms.
                    </T>
                  </small>
                  <button className="btn" disabled={busy}>
                    <T>Save trading rules</T>
                  </button>
                </form>
              )}
              {list && list.length === 0 && (
                <p>
                  <T>No records here yet.</T>
                </p>
              )}
              {list && (offset > 0 || list.length === 25) && (
                <div className="pager">
                  <button disabled={!offset} onClick={() => go(offset - 25)}>
                    <T>Previous</T>
                  </button>
                  <button
                    disabled={list.length < 25}
                    onClick={() => go(offset + 25)}
                  >
                    <T>Next</T>
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}
    </>
  );
}
function Inspect({ id }: { id: string }) {
  const { request } = useMarket(),
    { busy, error, run } = useTask();
  const [item, set] = useState<{
    description: string;
    wants: string;
    photo: string;
    photos: string[];
  } | null>(null);
  return (
    <details
      onToggle={(e) => {
        if (e.currentTarget.open && !item)
          void run(async () =>
            set(await request("sw_inspect", { p_item: id })),
          );
      }}
    >
      <summary>
        <T>Inspect listing</T>
      </summary>
      <Feedback error={error} />
      {busy && <T>Loading listing…</T>}
      {item && (
        <>
          <p>{item.description}</p>
          <p>
            <T>Wants</T> {item.wants}
          </p>
          <div className="inspect">
            {[item.photo, ...(item.photos || [])]
              .filter(Boolean)
              .map((src, i) => (
                <a key={i} href={src} target="_blank" rel="noreferrer">
                  <img src={src} alt={item.wants} />
                </a>
              ))}
          </div>
        </>
      )}
    </details>
  );
}
function Review({
  review: r,
  update,
}: {
  review: Data["checks"][number];
  update: () => void;
}) {
  const { t } = useLanguage(),
    { busy, error, run } = useTask(),
    flags = useServices();
  const [images, show] = useState<string[]>([]);
  useEffect(() => {
    if (images.length) {
      const timer = setTimeout(
        () => show([]),
        Math.max(0, Math.min(60000, Date.parse(r.expires_at) - Date.now())),
      );
      return () => clearTimeout(timer);
    }
  }, [images, r.expires_at]);
  function decide(action: string) {
    if (
      action !== "view" &&
      !confirm(t("Record this decision and remove the documents?"))
    )
      return;
    void run(async () => {
      const result = await service("review", { id: r.id, action });
      show(result.images || []);
      if (action !== "view") update();
    });
  }
  return (
    <article>
      <div>
        <strong>
          {r.name} · {t(r.level === 3 ? "National ID" : "Student or work ID")}
        </strong>
        <p>{date(r.expires_at)}</p>
        {flags.review && (
          <div className="facts">
            {images.length ? (
              <>
                <button className="alt" onClick={() => show([])}>
                  <T>Close</T>
                </button>
                <button
                  disabled={busy}
                  className="btn"
                  onClick={() => decide("verify")}
                >
                  <T>Approve</T>
                </button>
                <button
                  disabled={busy}
                  className="alt"
                  onClick={() => decide("reject")}
                >
                  <T>Decline</T>
                </button>
              </>
            ) : (
              <button
                disabled={busy}
                className="alt"
                onClick={() => decide("view")}
              >
                <T>Review request</T>
              </button>
            )}
          </div>
        )}
        {images.map((img, n) => (
          <img
            className="privateDoc"
            key={n}
            src={img}
            alt={t(n ? "Selfie" : "ID photo")}
          />
        ))}
        <Feedback error={error} />
      </div>
    </article>
  );
}
