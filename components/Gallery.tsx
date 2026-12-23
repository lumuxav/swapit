"use client";
import { T, useLanguage } from "@/components/Language";

import { useState, useEffect } from "react";
import { useMarket } from "./Market";
import { Favourite, Photo } from "./ItemCard";
import type { Listing } from "@/lib/types";
export function Gallery({ item }: { item: Listing }) {
  const { t } = useLanguage();

  const { request } = useMarket(),
    [extra, setExtra] = useState<string[]>([]),
    [index, setIndex] = useState(0);
  const [failed, setFailed] = useState(false),
    [retry, more] = useState(0);
  useEffect(() => {
    let live = true;
    setFailed(false);
    request<string[]>("sw_gallery", { p_item: item.id })
      .then((photos) => {
        if (live) setExtra(photos);
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, [item.id, request, retry]);
  const photos = [item.photo, ...extra];
  return (
    <div className="stack">
      <div className="visual large">
        {index && photos[index] ? (
          <img
            className="photo"
            src={photos[index]!}
            alt={item.title + " · " + t("Photo {n}", { n: index + 1 })}
          />
        ) : (
          <Photo item={item} editable />
        )}
        <Favourite id={item.id} />
      </div>
      {extra.length > 0 && (
        <div className="thumbs">
          {photos.map((photo, n) => (
            <button
              key={n}
              aria-label={t("Photo {n}", { n: n + 1 })}
              aria-pressed={n === index}
              onClick={() => setIndex(n)}
            >
              {photo ? <img src={photo} alt="" /> : t("Cover")}
            </button>
          ))}
        </div>
      )}
      {failed && (
        <button className="quiet" onClick={() => more(retry + 1)}>
          <T>Retry loading other photos</T>
        </button>
      )}
    </div>
  );
}
