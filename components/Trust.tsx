"use client";
import { useLanguage } from "@/components/Language";
import { BadgeCheck, UserRound, ChevronRight, Star } from "lucide-react";
import Link from "next/link";
import type { Listing } from "@/lib/types";
export function Badge({ level = 1 }: { level?: number }) {
  const { t } = useLanguage();

  const Icon = level >= 2 ? BadgeCheck : UserRound;
  return (
    <span className={"badge level" + level}>
      <Icon size={15} />
      {t(
        level === 3
          ? "Trusted member"
          : level === 2
            ? "ID checked"
            : "Basic member",
      )}
    </span>
  );
}
export function Stars({ value }: { value?: number | null }) {
  const { t } = useLanguage();

  return (
    <span className="stars">
      <Star size={16} fill="currentColor" />
      {value ? value.toFixed(1) + " / 5" : t("No ratings yet")}
    </span>
  );
}
export function MemberLink({ item }: { item: Listing }) {
  const { t } = useLanguage();

  if (!item.member_id) return <span>{item.member}</span>;
  return (
    <Link className="memberLink" href={"/member/" + item.member_id}>
      {item.avatar ? (
        <img className="portrait" src={item.avatar} alt="" />
      ) : (
        <span className="monogram">{item.member?.charAt(0).toUpperCase()}</span>
      )}
      <div>
        <strong>{item.member}</strong>
        <div className="facts">
          <Badge level={item.verification_level} />
          <Stars value={item.rating} />
          <small>
            {item.completed_swaps}{" "}
            {t(item.completed_swaps === 1 ? "swap" : "swaps")}
          </small>
        </div>
      </div>
      <ChevronRight size={18} />
    </Link>
  );
}
