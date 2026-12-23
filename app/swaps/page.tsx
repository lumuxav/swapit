"use client";
import { T, useLanguage } from "@/components/Language";

import { Report } from "@/components/Safety";
import { useState } from "react";
import Link from "next/link";
import { ArrowRightLeft, MapPin, RefreshCw, Send, Star } from "lucide-react";
import { useMarket } from "@/components/Market";
import { Feedback, Private, useTask } from "@/components/Forms";
import { CodeEntry } from "@/components/Handover";
import { formatUgx } from "@/lib/format";
import { ChainCard } from "@/components/Chain";
import { Photo } from "@/components/ItemCard";
import type { Swap } from "@/lib/types";
export default function Trades() {
  return (
    <Private>
      <Dashboard />
    </Private>
  );
}
function Dashboard() {
  const {
    dashboard: { items, swaps, chains },
    refresh,
    request,
  } = useMarket();
  const { error, busy, run } = useTask();
  const { t: translate } = useLanguage();
  const [tab, setTab] = useState("Current");
  const cycles = chains.filter(
    (c) => ["pending", "accepted"].includes(c.status) === (tab === "Current"),
  );
  const entries = swaps.filter(
    (s) => ["pending", "accepted"].includes(s.status) === (tab === "Current"),
  );
  return (
    <div className="inner">
      <div className="sectionhead">
        <h1>
          <T>My swaps</T>
        </h1>
        <button className="alt" onClick={refresh}>
          <RefreshCw size={16} /> <T>Refresh</T>
        </button>
      </div>
      <div className="dashboard">
        <section className="stack">
          <div className="pills">
            {["Current", "History"].map((t) => (
              <button
                key={translate(t)}
                className={tab === t ? "selected" : ""}
                onClick={() => setTab(t)}
              >
                {translate(t)}
              </button>
            ))}
          </div>
          {cycles.map((c) => (
            <ChainCard key={c.id} c={c} />
          ))}
          {entries.length || cycles.length ? (
            entries.map((s) => <Trade key={s.id} swap={s} />)
          ) : (
            <div className="empty">
              <h3>
                {tab === "Current"
                  ? "No active proposals"
                  : "No previous swaps"}
              </h3>
              <Link className="btn" href="/">
                <T>Find a swap</T>
              </Link>
            </div>
          )}
        </section>
        <aside className="panel stack">
          <h2>
            <T>My listings</T>
          </h2>
          {!items.length && <p>Post something you’d like to trade.</p>}
          {items.map((i) => (
            <div key={i.id} className="listing">
              <div className="visual">
                <Photo item={i} />
              </div>
              <div>
                <strong>{i.title}</strong>
                {i.status === "open" ? (
                  <div className="links">
                    <Link href={"/item/" + i.id}>
                      <T>View</T>
                    </Link>
                    <Link href={"/post?edit=" + i.id}>
                      <T>Edit</T>
                    </Link>
                    <button
                      disabled={busy}
                      onClick={() => {
                        if (
                          confirm(
                            "Close this listing and cancel its pending offers?",
                          )
                        )
                          void run(async () => {
                            await request("sw_close", { p_item: i.id });
                            await refresh();
                          });
                      }}
                    >
                      <T>Close</T>
                    </button>
                  </div>
                ) : (
                  <p>Reserved</p>
                )}
              </div>
            </div>
          ))}
          <Feedback error={error} />
          <Link className="alt" href="/post">
            + Post item
          </Link>
        </aside>
      </div>
    </div>
  );
}
function Trade({ swap: s }: { swap: Swap }) {
  const { request, refresh } = useMarket(),
    { error, busy, run } = useTask();
  const [code, setCode] = useState("");
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  function act(action: string) {
    if (
      action === "confirm" &&
      !confirm(
        "Have you received and inspected the item? Your confirmation cannot be undone.",
      )
    )
      return;
    if (
      action === "accept" &&
      !confirm("Reserve both items and decline other offers for them?")
    )
      return;
    if (
      ["cancel", "decline"].includes(action) &&
      !confirm("End this proposal?")
    )
      return;
    void run(async () => {
      await request("sw_decide", {
        p_code: code,
        p_swap: s.id,
        p_action: action,
      });
      await refresh();
    });
  }
  return (
    <article className="panel stack">
      <div className="meta">
        <span className="tag">{s.status}</span>
        <strong>
          {s.outgoing ? "To" : "From"}{" "}
          {s.member_id ? (
            <Link href={"/member/" + s.member_id}>{s.name}</Link>
          ) : (
            s.name
          )}
        </strong>
      </div>
      <h3 className="exchange">
        {s.outgoing ? s.offered : s.wanted}
        <ArrowRightLeft size={20} />
        {s.outgoing ? s.wanted : s.offered}
      </h3>
      <div className="meta">
        <span>
          <MapPin size={16} />
          {s.place}
        </span>
      </div>
      {s.amount > 0 && (
        <strong>
          {s.iPay ? "You add" : s.name + " adds"} {formatUgx(s.amount)} at
          handover
        </strong>
      )}
      {s.contact && (
        <a
          className="alt"
          href={"https://wa.me/" + s.contact.slice(1)}
          target="_blank"
          rel="noopener noreferrer"
        >
          WhatsApp · {s.contact}
        </a>
      )}
      <Report kind="swap" subject={s.id} accepted={s.status === "accepted"} />
      {s.disputed && (
        <div className="safety">Under review. Do not hand over your item.</div>
      )}
      {s.note && <p className="copy">{s.note}</p>}
      {s.status === "pending" &&
        (s.outgoing ? (
          <div className="actions">
            <small>
              <T>Awaiting a reply</T>
            </small>
            <button
              className="alt"
              disabled={busy}
              onClick={() => act("cancel")}
            >
              <T>Withdraw</T>
            </button>
          </div>
        ) : (
          <div className="actions">
            <button
              className="btn"
              disabled={busy}
              onClick={() => act("accept")}
            >
              <T>Accept</T>
            </button>
            <button
              className="alt"
              disabled={busy}
              onClick={() => act("decline")}
            >
              <T>Decline</T>
            </button>
          </div>
        ))}
      {s.status === "accepted" && !s.disputed && (
        <>
          <h4>
            <T>Private messages</T>
          </h4>
          <div className="messages" aria-live="polite">
            {s.messages.length ? (
              s.messages.map((m) => (
                <p className={m.mine ? "mine" : ""} key={m.id}>
                  {m.body}
                </p>
              ))
            ) : (
              <p>Agree on a time and meet in a public place.</p>
            )}
          </div>
          <form
            className="chat"
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                await request("sw_message", { p_swap: s.id, p_text: text });
                setText("");
                await refresh();
              });
            }}
          >
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Write a message"
              aria-label="Message"
              required
              maxLength={500}
            />
            <button
              disabled={busy || !text.trim()}
              aria-label="Send message"
              className="btn"
            >
              <Send size={18} />
            </button>
          </form>
          {!s.confirmed && (
            <CodeEntry code={s.code} value={code} change={setCode} />
          )}
          {s.confirmed ? (
            <p>Waiting for {s.name} to confirm the exchange.</p>
          ) : (
            <>
              <p>
                {s.partnerConfirmed ? "Your swap partner has confirmed. " : ""}
                Confirm only after inspecting and receiving the item.
              </p>
              <div className="actions">
                <button
                  disabled={busy || code.length !== 6}
                  className="btn"
                  onClick={() => act("confirm")}
                >
                  <T>Confirm handover</T>
                </button>
                {!s.partnerConfirmed && (
                  <button
                    className="alt"
                    disabled={busy}
                    onClick={() => act("cancel")}
                  >
                    <T>Cancel swap</T>
                  </button>
                )}
              </div>
            </>
          )}
        </>
      )}
      {s.status === "completed" &&
        (s.stars ? (
          <p>You rated this swap {s.stars}/5.</p>
        ) : (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              void run(async () => {
                await request("sw_review", {
                  p_swap: s.id,
                  p_stars: rating,
                  p_comment: data.get("comment"),
                });
                await refresh();
              });
            }}
          >
            <div className="reviewStars" role="group" aria-label="Rate swap">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  type="button"
                  key={n}
                  aria-label={"Rate " + n + " stars"}
                  aria-pressed={n === rating}
                  onClick={() => setRating(n)}
                >
                  <Star fill={n <= rating ? "currentColor" : "none"} />
                </button>
              ))}
            </div>
            <label>
              Public review (optional)
              <textarea
                name="comment"
                maxLength={240}
                placeholder="How did the swap go? Leave out personal details."
              />
            </label>
            <button className="btn" disabled={!rating || busy}>
              Publish rating
            </button>
          </form>
        ))}
      <Feedback error={error} />
    </article>
  );
}
