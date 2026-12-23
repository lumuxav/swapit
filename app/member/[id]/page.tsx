"use client";
import { T, useLanguage } from "@/components/Language";

import { Report } from "@/components/Safety";
import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, MapPin, Star } from "lucide-react";
import { Badge, Stars } from "@/components/Trust";
import { ItemCard } from "@/components/ItemCard";
import { useMarket } from "@/components/Market";
import { message } from "@/lib/profile";
import type { PublicMember } from "@/lib/types";
export default function Member() {
  const { id } = useParams<{ id: string }>();
  return <Page key={id} id={id} />;
}
function Page({ id }: { id: string }) {
  const { t } = useLanguage();

  const { ready, request, dashboard } = useMarket();
  const [member, setMember] = useState<PublicMember | null>(null),
    [error, setError] = useState(""),
    [offset, setOffset] = useState(0),
    [key, retry] = useState(0);
  useEffect(() => {
    if (!ready) return;
    let live = true;
    setMember(null);
    setError("");
    request<PublicMember | null>("sw_member", { p_id: id, p_offset: offset })
      .then((m) => {
        if (live) {
          setMember(m);
          if (!m) setError("This member profile is unavailable.");
        }
      })
      .catch((e) => {
        if (live) setError(message(e));
      });
    return () => {
      live = false;
    };
  }, [id, request, ready, offset, key]);
  const me = dashboard.profile?.public_id === id;
  return (
    <div className="inner stack">
      <Link className="back" href="/">
        <ArrowLeft size={16} />
        <T>Explore listings</T>
      </Link>
      {error ? (
        <div className="empty" role="alert">
          {t(error)}
          <button className="alt" onClick={() => retry(key + 1)}>
            <T>Retry</T>
          </button>
        </div>
      ) : !member ? (
        <div className="empty">
          <T>Loading profile…</T>
        </div>
      ) : (
        <>
          <section className="memberHero stack">
            <div className="memberHeading">
              {member.avatar ? (
                <img className="portrait big" src={member.avatar} alt="" />
              ) : (
                <span className="monogram">
                  {member.display_name.charAt(0).toUpperCase()}
                </span>
              )}
              <div>
                <Badge level={member.verification_level} />
                <h1>{member.display_name}</h1>
                <div className="facts">
                  <MapPin size={16} />
                  {member.area}
                </div>
              </div>
              {me && (
                <Link className="alt" href="/account">
                  <T>Edit profile</T>
                </Link>
              )}
            </div>
            <div className="memberStats">
              <div>
                <strong>{member.completed_swaps}</strong>
                <T>Completed swaps</T>
              </div>
              <div>
                <strong>{member.open_count}</strong>
                <T>Open listings</T>
              </div>
              <div>
                <strong>
                  <Stars value={member.avg_rating} />
                </strong>
                {member.rating_count}{" "}
                {t(member.rating_count === 1 ? "review" : "reviews")}
              </div>
            </div>
            <small>
              {member.verification_level === 1
                ? t("This member’s identity has not been checked.") + " "
                : ""}
              <T>Meet in public and check both items before you confirm.</T>
            </small>
          </section>
          {!me && <Report kind="member" subject={id} />}
          <h2>
            <T>Open listings</T>
          </h2>
          {member.items.length ? (
            <div className="grid profileItems">
              {member.items.map((i) => (
                <ItemCard key={i.id} item={i} />
              ))}
            </div>
          ) : (
            <p>
              <T>No open listings yet.</T>
            </p>
          )}
          {(offset > 0 || member.open_count > 6) && (
            <div className="pager">
              <button disabled={!offset} onClick={() => setOffset(offset - 6)}>
                <T>Previous</T>
              </button>
              {offset / 6 + 1}
              <button
                disabled={offset + 6 >= member.open_count}
                onClick={() => setOffset(offset + 6)}
              >
                <T>Next</T>
              </button>
            </div>
          )}
          <h2>
            <T>Recent reviews</T>
          </h2>
          {!member.reviews.length && (
            <div className="empty">
              <T>Members can leave a review after a completed swap.</T>
            </div>
          )}
          {member.reviews.map((r, i) => (
            <article key={i} className="panel stack">
              <div
                className="stars"
                aria-label={t("{n} stars", { n: r.stars })}
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    size={17}
                    fill={n <= r.stars ? "currentColor" : "none"}
                  />
                ))}
                <span>
                  <T>Completed swap</T>
                </span>
              </div>
              {r.comment && <p>{r.comment}</p>}
            </article>
          ))}
        </>
      )}
    </div>
  );
}
