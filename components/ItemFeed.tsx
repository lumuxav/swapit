"use client";
import { T } from "@/components/Language";

import { useEffect, useState } from "react";
import {
  Search,
  MapPin,
  LayoutGrid,
  Smartphone,
  Laptop,
  Headphones,
  Shirt,
  Armchair,
  Bike,
  Shapes,
  ArrowUpDown,
  RefreshCw,
  X,
  Heart,
} from "lucide-react";
import {
  type Listing,
  browseArgs,
  categories,
  SUGGESTED_AREAS,
} from "@/lib/types";
import { ItemCard, Sample } from "./ItemCard";
import { message } from "@/lib/profile";
import { useMarket } from "./Market";
import { useLanguage, Switch } from "./Language";
import Link from "next/link";

const icons = [
  LayoutGrid,
  Smartphone,
  Laptop,
  Headphones,
  Shirt,
  Armchair,
  Bike,
  Shapes,
];
export function ItemFeed({ bookmarks = false }: { bookmarks?: boolean }) {
  const { t } = useLanguage();
  const { ready, request, saved, refresh } = useMarket();
  const [term, setTerm] = useState(""),
    [area, setArea] = useState(""),
    [category, setCategory] = useState(""),
    [sort, setSort] = useState("new");
  const [page, setPage] = useState(0),
    [key, setKey] = useState(0);
  const [items, setItems] = useState<Listing[]>([]),
    [busy, setBusy] = useState(true),
    [err, setErr] = useState("");
  const ids = bookmarks ? saved.join(",") : "";
  useEffect(() => {
    if (!ready) return;
    let ignore = false;
    setBusy(true);
    setErr("");
    const timer = setTimeout(
      async () => {
        try {
          const rows =
            bookmarks && !ids
              ? []
              : await request<Listing[]>("sw_browse", {
                  ...browseArgs,
                  p_category: category,
                  p_ids: bookmarks ? ids.split(",") : null,
                  p_offset: page * 12,
                  p_term: term.trim(),
                  p_area: area.trim(),
                  p_sort: sort,
                });
          if (!ignore) setItems(rows);
        } catch (e) {
          if (!ignore) {
            setErr(message(e));
            setItems([]);
          }
        } finally {
          if (!ignore) setBusy(false);
        }
      },
      term || area ? 250 : 0,
    );
    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [ready, term, area, category, sort, page, key, request, bookmarks, ids]);
  function clear() {
    setPage(0);
    setTerm("");
    setArea("");
    setCategory("");
  }
  function flip(n: number) {
    setPage(n);
    document.getElementById("explore")?.scrollIntoView({ behavior: "smooth" });
  }
  return (
    <div className="home">
      {!bookmarks && (
        <>
          <section className="hero">
            <div className="intro">
              <div className="overline">
                <i /> {t("UGANDA’S SWAP MARKET")} <Switch />
              </div>
              <h1>
                <T>Swap more.</T>{" "}
                <em>
                  <T>Spend less.</T>
                </em>
              </h1>
              <p>
                <T>Trade what you have for what you want, close to home.</T>
              </p>
              <form
                className="search"
                onSubmit={(e) => {
                  e.preventDefault();
                  setKey((n) => n + 1);
                  setPage(0);
                  document
                    .getElementById("explore")
                    ?.scrollIntoView({ behavior: "smooth" });
                }}
              >
                <label>
                  <Search size={20} />
                  <input
                    type="search"
                    placeholder={t("Search items or wants")}
                    aria-label={t("Search items and wants")}
                    value={term}
                    maxLength={100}
                    onChange={(e) => {
                      setPage(0);
                      setTerm(e.target.value);
                    }}
                  />
                </label>
                <label className="where">
                  <MapPin size={19} />
                  <input
                    aria-label={t("Filter by area")}
                    placeholder={t("All areas")}
                    value={area}
                    list="places"
                    onChange={(e) => {
                      setPage(0);
                      setArea(e.target.value);
                    }}
                    maxLength={60}
                  />
                </label>
                <datalist id="places">
                  {SUGGESTED_AREAS.map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </datalist>
                <button className="btn" aria-label={t("Search listings")}>
                  <Search size={19} />
                  <span>
                    <T>Search</T>
                  </span>
                </button>
              </form>
            </div>
            <div className="collage" aria-hidden>
              <div className="polaroid first">
                <Sample index={4} />
              </div>
              <div className="polaroid second">
                <Sample index={3} />
              </div>
              <span className="sticker">
                <img src="/swapit-192.png" alt="" width="64" height="64" />
              </span>
              <svg
                viewBox="0 0 402 250"
                fill="none"
                strokeLinecap="round"
                strokeWidth="4"
              >
                <path
                  d="M31 48L11 31M43 34L37 13M20 64L4 60M357 198L374 213M347 211L353 230M370 187L390 190"
                  stroke="var(--accent)"
                />
                <path
                  d="M110 211Q153 255 220 216M197 211L222 215 213 237"
                  stroke="var(--green)"
                />
              </svg>
            </div>
          </section>
          <div className="pills" aria-label={t("Categories")}>
            {["", ...categories].map((c, i) => {
              const Icon = icons[i];
              return (
                <button
                  key={c}
                  aria-pressed={category === c}
                  className={category === c ? "selected" : ""}
                  onClick={() => {
                    setCategory(c);
                    setPage(0);
                  }}
                >
                  <Icon size={17} />
                  {t(c || "All items")}
                </button>
              );
            })}
          </div>
        </>
      )}
      <section id="explore">
        <div className="sectionhead">
          <h2>
            {t(
              bookmarks
                ? "Saved items"
                : area || term
                  ? "Search results"
                  : category || "Latest listings",
            )}
          </h2>
          <div className="actions">
            {(category || term || area) && (
              <button className="clear" onClick={clear}>
                <X size={16} />
                <T>Reset</T>
              </button>
            )}
            <button
              className="refresh"
              aria-label={t("Refresh listings")}
              onClick={() => {
                setKey((n) => n + 1);
                void refresh();
              }}
            >
              <RefreshCw size={16} />
            </button>
            <label className="sort">
              <ArrowUpDown size={15} />
              <select
                aria-label={t("Sort listings")}
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(0);
                }}
              >
                <option value="new">
                  <T>Newest first</T>
                </option>
                <option value="low">
                  <T>Lowest value</T>
                </option>
                <option value="high">
                  <T>Highest value</T>
                </option>
              </select>
            </label>
          </div>
        </div>
        {bookmarks && (
          <p className="sub">
            <T>Available listings saved on this device.</T>
          </p>
        )}
        {busy ? (
          <div
            className="grid"
            role="status"
            aria-label={t("Loading listings")}
          >
            {[1, 2, 3, 4].map((n) => (
              <div className="skeleton" key={n} />
            ))}
          </div>
        ) : err ? (
          <div className="empty" role="alert">
            <p>{t(err)}</p>
            <button className="btn" onClick={() => setKey((n) => n + 1)}>
              <T>Try again</T>
            </button>
          </div>
        ) : items.length ? (
          <div className="grid">
            {items.slice(0, 12).map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </div>
        ) : (
          <div className="empty">
            {bookmarks ? (
              <>
                <Heart />
                <h3>
                  <T>No saved items available</T>
                </h3>
                <Link className="btn" href="/">
                  <T>Explore listings</T>
                </Link>
              </>
            ) : term || category || area ? (
              <>
                <h3>
                  <T>No matching listings</T>
                </h3>
                <button className="btn" onClick={clear}>
                  <T>Show all items</T>
                </button>
              </>
            ) : (
              <>
                <h3>
                  <T>No open listings yet</T>
                </h3>
                <Link className="btn" href="/post">
                  <T>Post an item</T>
                </Link>
              </>
            )}
          </div>
        )}
        {(page > 0 || items.length > 12) && (
          <div className="pager">
            <button disabled={!page} onClick={() => flip(page - 1)}>
              <T>Previous</T>
            </button>
            <T>Page</T> {page + 1}
            <button
              disabled={items.length <= 12}
              onClick={() => flip(page + 1)}
            >
              <T>Next</T>
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
