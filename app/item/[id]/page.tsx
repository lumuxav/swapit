"use client";
import { T, useLanguage } from "@/components/Language";

import { Limit } from "@/components/Safety";
import { useState, useEffect } from "react";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  MapPin,
  ArrowLeft,
  ArrowRightLeft,
  ShieldCheck,
  Flag,
} from "lucide-react";
import { Spot, FairValue } from "@/components/Handover";
import { MemberLink } from "@/components/Trust";
import { useMarket } from "@/components/Market";
import { Feedback, LoginPrompt, useTask } from "@/components/Forms";
import { Eligibility } from "@/components/Eligibility";
import { Gallery } from "@/components/Gallery";
import { formatUgx, formatPostedDate } from "@/lib/format";
import { matchScore } from "@/lib/matching";
import { message } from "@/lib/profile";
import { type Listing, browseArgs } from "@/lib/types";
export default function Detail() {
  const { t } = useLanguage();

  const { id } = useParams<{ id: string }>();
  const { ready, request, user, dashboard } = useMarket();
  const [item, setItem] = useState<Listing | null>(null),
    [problem, setProblem] = useState(""),
    [attempt, retry] = useState(0);
  useEffect(() => {
    if (!ready) return;
    let ignore = false;
    setProblem("");
    setItem(null);
    request<Listing[]>("sw_browse", { ...browseArgs, p_id: id })
      .then((data) => {
        if (ignore) return;
        if (!data[0]) setProblem("This item is no longer open for offers.");
        else setItem(data[0]);
      })
      .catch((e) => {
        if (!ignore) setProblem(message(e));
      });
    return () => {
      ignore = true;
    };
  }, [id, ready, request, attempt]);
  const mine = item?.mine || dashboard.items.some((i) => i.id === id);
  return (
    <div className="inner">
      <Link href="/" className="back">
        <ArrowLeft size={16} />
        <T>Explore listings</T>
      </Link>
      {problem ? (
        <div className="empty">
          <p>{t(problem)}</p>
          <button className="alt" onClick={() => retry((n) => n + 1)}>
            <T>Refresh</T>
          </button>
        </div>
      ) : !item ? (
        <div className="empty">
          <T>Loading listing…</T>
        </div>
      ) : (
        <div className="details">
          <section className="stack">
            <Gallery key={item.id} item={item} />
            <a
              className="alt"
              target="_blank"
              rel="noopener noreferrer"
              href={
                "https://wa.me/?text=" +
                encodeURIComponent(
                  item.title +
                    " · SwapIt " +
                    (process.env.NEXT_PUBLIC_SITE_URL ||
                      "https://swapit-theta.vercel.app") +
                    "/item/" +
                    item.id,
                )
              }
            >
              <T>Share on WhatsApp</T>
            </a>
            <div className="safety">
              <ShieldCheck />
              <span>
                <T>
                  Inspect both items in a busy public place. Never send a
                  deposit.
                </T>{" "}
                <Link href="/privacy">
                  <T>Safety guide</T>
                </Link>
              </span>
            </div>
          </section>
          <section className="stack">
            <div className="meta">
              <span>
                {t(item.category)} · {item.condition && t(item.condition)}
              </span>
              <span>{formatPostedDate(item.created_at, t)}</span>
            </div>
            <h1>{item.title}</h1>
            <h3>
              {t(formatUgx(item.est_value_ugx))}{" "}
              <small>
                <T>estimated value</T>
              </small>
            </h3>
            <div className="meta">
              <span>
                <MapPin size={17} />
                {item.area}
              </span>
            </div>
            {item.shared_group && (
              <span className="tag">
                <T>In your group</T>
              </span>
            )}
            <MemberLink item={item} />
            <div className="wants">
              <ArrowRightLeft size={22} />
              <span>
                <T>Wants</T> <strong>{item.wants || t("Offers")}</strong>
              </span>
            </div>
            <p className="copy">{item.description}</p>
            {mine ? (
              <>
                <Link className="btn" href={"/post?edit=" + id}>
                  <T>Edit listing</T>
                </Link>
                <Link className="alt" href="/swaps">
                  <T>Manage offers</T>
                </Link>
              </>
            ) : !user ? (
              <LoginPrompt next={"/item/" + id} />
            ) : (
              <Offer item={item} />
            )}
          </section>
        </div>
      )}
    </div>
  );
}
function Offer({ item }: { item: Listing }) {
  const { t } = useLanguage();

  const { request, dashboard } = useMarket(),
    { error, busy, run } = useTask();
  const [reported, setReported] = useState(false);
  const options = dashboard.items
    .filter((i) => i.status === "open")
    .sort((a, b) => matchScore(b, item) - matchScore(a, item));
  const [amount, setAmount] = useState(0);
  const preferred = useSearchParams().get("offer");
  const router = useRouter();
  const { refresh } = useMarket();
  const [selected, setSelected] = useState(preferred || options[0]?.id || "");
  const current = options.find((i) => i.id === selected);
  const cap = dashboard.policy?.cap ?? 300000;
  const blocked =
    !!(dashboard.policy?.starter || item.starter) &&
    Math.max(
      item.est_value_ugx ?? Infinity,
      current?.est_value_ugx ?? Infinity,
      amount,
    ) > cap;
  return (
    <>
      {!dashboard.profile?.accepted_at ? (
        <Link href={"/account?next=/item/" + item.id} className="btn">
          <T>Complete profile to swap</T>
        </Link>
      ) : !options.length ? (
        <Link href={"/post?offer=" + item.id} className="btn">
          <T>Post an item to offer</T>
        </Link>
      ) : (
        <form
          className="panel stack"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            void run(async () => {
              await request("sw_propose", {
                p_amount: Number(data.get("amount") || 0),
                p_payer: data.get("payer"),
                p_offer: selected,
                p_want: item.id,
                p_place: data.get("place"),
                p_note: data.get("note"),
              });
              await refresh();
              router.push("/swaps");
            });
          }}
        >
          <h3>
            <T>Propose a swap</T>
          </h3>
          <Limit />
          <label>
            <T>Your item</T>
            <select
              value={selected}
              onChange={(e) => {
                setSelected(e.target.value);
                setAmount(0);
              }}
              required
            >
              {options.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.title}
                </option>
              ))}
            </select>
          </label>
          {current && matchScore(current, item) === 2 && (
            <span className="tag">
              <T>Both items match a stated want</T>
            </span>
          )}
          <FairValue
            key={selected}
            mine={current}
            item={item}
            onAmount={setAmount}
          />
          {blocked && <Eligibility cap={cap} />}
          <Spot area={item.area} />
          <label>
            <T>Message (optional)</T>
            <textarea
              name="note"
              maxLength={300}
              rows={2}
              placeholder={t("When would you like to meet?")}
            />
          </label>
          <button disabled={busy || blocked} className="btn">
            <ArrowRightLeft size={18} />
            <T>Send proposal</T>
          </button>
          <Link className="quiet" href={"/post?offer=" + item.id}>
            <T>List a different item to offer</T>
          </Link>
        </form>
      )}
      <Feedback error={error} />
      {reported ? (
        <p role="status">
          <T>Report submitted for review.</T>
        </p>
      ) : (
        <details>
          <summary>
            <Flag size={16} />
            <T>Report listing</T>
          </summary>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              void run(async () => {
                await request("sw_report", {
                  p_item: item.id,
                  p_reason: data.get("reason"),
                });
                setReported(true);
              });
            }}
          >
            <label>
              <T>Reason</T>
              <textarea name="reason" minLength={3} maxLength={300} required />
            </label>
            <button className="alt" disabled={busy}>
              <T>Send report</T>
            </button>
          </form>
        </details>
      )}
    </>
  );
}
