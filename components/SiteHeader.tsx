"use client";
import { T } from "@/components/Language";

import { useLanguage } from "./Language";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowRightLeft,
  Heart,
  Compass,
  Plus,
  UserRound,
  Bell,
  Repeat2,
  RefreshCw,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";
import { useMarket, actors } from "./Market";
export function SiteHeader() {
  const { t } = useLanguage();
  const path = usePathname();
  const {
    demo,
    who,
    user,
    switchDemo,
    problem,
    refresh,
    dashboard,
    canModerate,
  } = useMarket();
  const incoming =
    dashboard.swaps.filter((s) => s.status === "pending" && !s.outgoing)
      .length +
    dashboard.chains.filter((c) => c.status === "pending" && !c.approved)
      .length;
  return (
    <>
      {demo && (
        <div className="demobar">
          <T>Demo · Sample listings only</T>{" "}
          <label>
            <T>Viewing as</T>{" "}
            <select
              aria-label={t("Demo member")}
              value={who < 0 ? 1 : who}
              onChange={(e) => switchDemo(Number(e.target.value))}
            >
              {actors.map((a, i) => (
                <option value={i} key={i}>
                  {i ? a : t("Guest")}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      <header>
        {canModerate && (
          <div className="adminBar">
            <div className="wrap">
              <span>
                <ShieldCheck size={18} aria-hidden="true" />
                <T>Administrator</T>
              </span>
              <Link href={path === "/admin" ? "/" : "/admin"}>
                {t(
                  path === "/admin" ? "Back to marketplace" : "Admin dashboard",
                )}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>
        )}
        <div className="wrap top">
          <Link className="brand" href="/">
            <span>
              <ArrowRightLeft strokeWidth={2.8} />
            </span>
            SwapIt
          </Link>
          <nav>
            {(
              [
                ["/", "Explore", Compass],
                ["/matches", "Matches", ArrowRightLeft],
                ["/saved", "Saved", Heart],
                ["/swaps", "My swaps", Repeat2],
              ] as const
            ).map(([url, name, Icon]) => (
              <Link
                key={url}
                href={url}
                className={path === url ? "active" : ""}
              >
                <Icon size={18} />
                {t(name)}
                {url === "/swaps" && incoming > 0 ? (
                  <b className="bubble">{incoming}</b>
                ) : null}
              </Link>
            ))}
          </nav>
          <div className="actions">
            <Link className="btn" href="/post">
              <Plus size={18} /> <T>Post item</T>
            </Link>
            {user && (
              <Link
                className="inboxIcon"
                aria-label={t("Alerts")}
                href="/alerts"
              >
                <Bell size={19} />
                {dashboard.alerts.some((n) => !n.seen) && <i />}
              </Link>
            )}
            <Link href={user ? "/account" : "/login"} className="identity">
              {dashboard.profile?.avatar ? (
                <img
                  className="portrait"
                  src={dashboard.profile.avatar}
                  alt=""
                />
              ) : (
                <UserRound size={19} />
              )}
              {user
                ? (
                    dashboard.profile?.display_name ||
                    user.name ||
                    t("Account")
                  ).split(" ")[0]
                : t("Log in")}
            </Link>
          </div>
        </div>
      </header>
      {problem && (
        <div className="wrap warn" role="alert">
          {t(problem)}{" "}
          <button onClick={refresh}>
            <RefreshCw size={15} />
            <T>Retry</T>
          </button>
        </div>
      )}
    </>
  );
}
