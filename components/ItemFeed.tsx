"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { getNeonClient } from "@/lib/neon";
import type { OpenItem } from "@/lib/types";
import { ItemCard } from "./ItemCard";

export function ItemFeed() {
  const [items, setItems] = useState<OpenItem[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadItems = useCallback(async () => {
    const client = getNeonClient();
    if (!client) {
      setError(
        "Database is not set up yet. Add NEXT_PUBLIC_NEON_AUTH_URL and NEXT_PUBLIC_NEON_DATA_API_URL to your environment."
      );
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { data, error: fetchError } = await client
        .from("items")
        .select(
          "id, title, description, condition, est_value_ugx, wants, area, status, created_at"
        )
        .eq("status", "open")
        .order("created_at", { ascending: false })
        .limit(50);

      if (fetchError) {
        const msg = fetchError.message.toLowerCase();
        if (msg.includes("permission denied") || msg.includes("401")) {
          setError(
            "Items cannot be read yet. Run migrations/001_phase1_neon.sql in Neon to grant read access."
          );
        } else {
          setError("Could not load items right now. Please try again.");
        }
        setItems([]);
      } else {
        setItems((data as OpenItem[]) ?? []);
      }
    } catch {
      setError(
        "Could not reach the server. Check your internet connection and try again."
      );
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const filteredItems = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return items;

    return items.filter((item) => {
      const searchable = [
        item.title,
        item.wants ?? "",
        item.description ?? "",
        item.area ?? "",
        item.condition ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return searchable.includes(term);
    });
  }, [items, query]);

  return (
    <section aria-label="Open items for swap" className="space-y-4">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <label htmlFor="feed-search" className="sr-only">
            Search items, wants, or area
          </label>
          <input
            id="feed-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search phone, fridge, Busega..."
            className="min-h-[44px] w-full rounded-lg border border-line bg-surface px-3.5 text-sm text-ink placeholder:text-muted"
          />
        </div>

        <button
          type="button"
          onClick={loadItems}
          disabled={loading}
          className="min-h-[44px] shrink-0 rounded-lg border border-line bg-surface px-3.5 text-sm font-medium text-ink hover:bg-page disabled:opacity-60"
        >
          Refresh
        </button>
      </div>

      {loading && (
        <div className="rounded-xl border border-line bg-surface p-6 text-center text-sm text-muted">
          Loading open items...
        </div>
      )}

      {!loading && error && (
        <div
          role="alert"
          className="rounded-xl border border-accent bg-surface p-5 text-sm text-ink"
        >
          <p>{error}</p>
          <button
            type="button"
            onClick={loadItems}
            className="mt-3 min-h-[44px] rounded-lg bg-brand px-4 text-sm font-semibold text-white"
          >
            Try again
          </button>
        </div>
      )}

      {!loading && !error && items.length === 0 && (
        <div className="rounded-xl border border-line bg-surface p-6 text-center">
          <p className="text-sm font-medium text-ink">No open items yet.</p>
          <p className="mt-1 text-sm text-muted">
            Post something you have and tell people what you want.
          </p>
          <Link
            href="/post"
            className="mt-4 inline-flex min-h-[44px] items-center rounded-lg bg-brand px-5 text-sm font-semibold text-white"
          >
            Post the first item
          </Link>
        </div>
      )}

      {!loading && !error && items.length > 0 && filteredItems.length === 0 && (
        <div className="rounded-xl border border-line bg-surface p-6 text-center">
          <p className="text-sm font-medium text-ink">
            No items match &ldquo;{query.trim()}&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => setQuery("")}
            className="mt-3 min-h-[44px] rounded-lg border border-line bg-surface px-4 text-sm font-medium text-ink hover:bg-page"
          >
            Clear search
          </button>
        </div>
      )}

      {!loading && !error && filteredItems.length > 0 && (
        <>
          <p className="text-xs text-muted">
            Showing {filteredItems.length}{" "}
            {filteredItems.length === 1 ? "item" : "items"}
            {query.trim() ? ` matching "${query.trim()}"` : " ready to swap"}
          </p>
          <div className="space-y-3">
            {filteredItems.map((item) => (
              <ItemCard key={item.id} item={item} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
