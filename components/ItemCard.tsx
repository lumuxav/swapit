"use client";
import { T, useLanguage } from "@/components/Language";

import Link from "next/link";
import { Heart, MapPin, PackageOpen } from "lucide-react";
import { formatUgx, formatPostedDate } from "@/lib/format";
import type { Listing } from "@/lib/types";
import { useMarket } from "./Market";
export function Sample({ index }: { index: number }) {
  return (
    <span
      aria-hidden
      className="sample"
      style={{
        backgroundPosition:
          (index % 3) * 50 + "% " + Math.floor(index / 3) * 50 + "%",
      }}
    />
  );
}
export function Photo({ item }: { item: Listing }) {
  const { t } = useLanguage();

  const { demo } = useMarket();
  const index = Number(item.id.slice(-3)) - 101;
  if (item.photo?.startsWith("data:image/jpeg;base64,"))
    return <img className="photo" src={item.photo} alt={item.title} />;
  if (
    demo &&
    item.id.startsWith("00000000-0000-4000-8000-") &&
    index >= 0 &&
    index <= 8
  )
    return <Sample index={index} />;
  return (
    <div className="no-photo">
      <PackageOpen size={38} />
      {t(item.category)}
    </div>
  );
}
export function Favourite({ id }: { id: string }) {
  const { t } = useLanguage();

  const { saved, save } = useMarket(),
    on = saved.includes(id);
  return (
    <button
      className={"fav " + (on ? "on" : "")}
      aria-pressed={on}
      aria-label={t(on ? "Remove from saved" : "Save listing")}
      onClick={() => save(id)}
    >
      <Heart size={19} fill={on ? "currentColor" : "none"} />
    </button>
  );
}
export function ItemCard({ item }: { item: Listing }) {
  const { t } = useLanguage();

  return (
    <article className="card">
      <Link href={"/item/" + item.id}>
        <div className="visual">
          <Photo item={item} />
          {item.condition && (
            <span className="condition">{t(item.condition)}</span>
          )}
        </div>
        <div className="cardbody">
          {item.shared_group && (
            <span className="tag">
              <T>In your group</T>
            </span>
          )}
          <div className="exchangeCard">
            <div>
              <small>
                <T>Has</T>
              </small>
              <h3>{item.title}</h3>
            </div>
            <div>
              <small>
                <T>Wants</T>
              </small>
              <strong>{item.wants || t("Offers")}</strong>
            </div>
          </div>
          <span className="price">{t(formatUgx(item.est_value_ugx))}</span>
          <div className="meta">
            <span>
              <MapPin size={14} />
              {item.area || "Uganda"}
            </span>
            <span>{formatPostedDate(item.created_at, t)}</span>
          </div>
        </div>
      </Link>
      <Favourite id={item.id} />
    </article>
  );
}
