"use client";
import { T, useLanguage } from "@/components/Language";

import { Eligibility } from "@/components/Eligibility";
import { Limit } from "@/components/Safety";
import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRightLeft, MapPin, RefreshCw } from "lucide-react";
import { useMarket } from "@/components/Market";
import { Private, Feedback, useTask } from "@/components/Forms";
import { Spot } from "@/components/Handover";
import { findMatches, type Entry, type Suggestion } from "@/lib/matching";
import { formatUgx } from "@/lib/format";
import { message } from "@/lib/profile";
import { MAX_GAP } from "@/lib/config";
export default function Matches() {
  return (
    <Private profile>
      <Search />
    </Private>
  );
}
function Search() {
  const { t } = useLanguage();

  const { request, dashboard } = useMarket();
  const [rows, setRows] = useState<Entry[]>([]),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [selected, select] = useState(""),
    [key, retry] = useState(0);
  const mine = dashboard.items.filter((i) => i.status === "open");
  const current = mine.find((i) => i.id === selected) || mine[0];
  useEffect(() => {
    let stopped = false;
    async function load() {
      setLoading(true);
      setError("");
      const list: Entry[] = [];
      try {
        if (current)
          for (;;) {
            const page = await request<Entry[]>("sw_catalog", {
              p_after: list.at(-1)?.id || null,
            });
            if (stopped) return;
            list.push(...page);
            if (page.length < 250) break;
          }
        if (!stopped) setRows(list);
      } catch (e) {
        if (!stopped) setError(message(e));
      } finally {
        if (!stopped) setLoading(false);
      }
    }
    void load();
    return () => {
      stopped = true;
    };
  }, [request, key, !!current]);
  const found = useMemo(
    () => findMatches(rows, current?.id || ""),
    [rows, current?.id],
  );
  const all = [...found.direct, ...found.chains];
  return (
    <div className="inner stack">
      <div className="sectionhead">
        <h1>
          <T>Matches</T>
        </h1>
        <button
          className="alt"
          aria-label={t("Refresh matches")}
          onClick={() => retry(key + 1)}
        >
          <RefreshCw size={17} />
          <T>Refresh</T>
        </button>
      </div>
      {!current ? (
        <div className="empty">
          <h2>
            <T>What can you offer?</T>
          </h2>
          <p>
            <T>
              List an item and tell us what you want. We’ll look for two-way and
              three-way swaps.
            </T>
          </p>
          <Link className="btn" href="/post">
            <T>Post an item</T>
          </Link>
        </div>
      ) : (
        <>
          <Limit />
          <div className="memberHero stack">
            <label>
              <T>What you have</T>
              <select
                value={current.id}
                onChange={(e) => select(e.target.value)}
              >
                {mine.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.title}
                  </option>
                ))}
              </select>
            </label>
            <div>
              <T>Looking for</T> <strong>{current.wants}</strong>
            </div>
            <small>
              <T>
                Suggestions use words and categories. Check condition and value
                with the other members.
              </T>
            </small>
          </div>
          {error ? (
            <Feedback error={error} />
          ) : loading ? (
            <p role="status">
              <T>Checking open listings…</T>
            </p>
          ) : all.length ? (
            <>
              <h2>
                {t("{direct} direct · {three} three-way", {
                  direct: found.direct.length,
                  three:
                    found.chains.length === 60 ? "60+" : found.chains.length,
                })}
              </h2>
              <div className="matchGrid">
                {all.map((m) => (
                  <Match
                    key={[m.offer.id, m.target.id, m.third?.id].join(":")}
                    match={m}
                  />
                ))}
              </div>
            </>
          ) : (
            <div className="empty">
              <h3>
                <T>No matching swaps yet</T>
              </h3>
              <p>
                <T>
                  Try a shorter item name in your wants, such as “phone” or
                  “laptop”.
                </T>
              </p>
              <Link className="alt" href={"/post?edit=" + current.id}>
                <T>Edit listing</T>
              </Link>
            </div>
          )}
        </>
      )}
    </div>
  );
}
function Match({ match: { offer, target, third } }: { match: Suggestion }) {
  const { t } = useLanguage();
  const { request, refresh, dashboard } = useMarket(),
    router = useRouter(),
    { error, busy, run } = useTask();
  const rows = third ? [offer, target, third] : [offer, target];
  const cap = dashboard.policy?.cap ?? 300000;
  const blocked =
    rows.some((i) => i.starter) &&
    rows.some((i) => (i.est_value_ugx ?? Infinity) > cap);
  const values = rows.map((i) => i.est_value_ugx || 0),
    min = Math.min(...values);
  return (
    <article className="panel stack">
      <span className="tag">
        <ArrowRightLeft size={16} />
        {t(third ? "3-way swap" : "Direct swap")}
      </span>
      <h3>
        <Link href={"/item/" + target.id}>{target.title}</Link>
      </h3>
      <div className="facts">
        <MapPin size={16} />
        {target.area} · {t(formatUgx(target.est_value_ugx))}
      </div>
      {rows.map((i, n) => (
        <div key={i.id} className="leg">
          <strong>{i.mine ? t("You") : i.member}</strong>{" "}
          {t(i.mine ? "give" : "gives")}{" "}
          <Link href={"/item/" + i.id}>{i.title}</Link>{" "}
          {t(i.mine ? "and receive" : "and receives")}{" "}
          {rows[(n + 1) % rows.length].title}
        </div>
      ))}
      {min > 0 && Math.max(...values) - min > min * MAX_GAP && (
        <div className="safety">
          <T>
            Estimated values differ by more than 30%. Compare carefully. Only
            direct swaps support top-ups.
          </T>
        </div>
      )}
      {blocked ? (
        <Eligibility cap={cap} />
      ) : third ? (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            void run(async () => {
              await request("sw_chain_start", {
                p_first: offer.id,
                p_second: target.id,
                p_third: third.id,
                p_place: data.get("place"),
              });
              await refresh();
              router.push("/swaps");
            });
          }}
        >
          <Spot area={target.area} />
          <button className="btn" disabled={busy}>
            <T>Propose 3-way swap</T>
          </button>
          <Feedback error={error} />
        </form>
      ) : (
        <Link
          className="btn"
          href={"/item/" + target.id + "?offer=" + offer.id}
        >
          <T>Propose swap</T>
        </Link>
      )}
    </article>
  );
}
