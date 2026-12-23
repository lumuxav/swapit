"use client";
import { T, useLanguage } from "@/components/Language";

import { useState, useEffect, useRef } from "react";
import { Maximize2, X, ChevronLeft, ChevronRight } from "lucide-react";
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
  const photos = [item.photo, ...extra].filter((p): p is string => !!p);
  const viewer = useRef<HTMLDialogElement>(null);
  const shift = (d: number) =>
    setIndex((i) => (i + photos.length + d) % photos.length);
  return (
    <div className="stack">
      <div className="visual large">
        {photos[index] ? (
          <img
            className="photo"
            src={photos[index]!}
            alt={item.title + " · " + t("Photo {n}", { n: index + 1 })}
          />
        ) : (
          <Photo item={item} editable />
        )}
        {photos[index] && (
          <button
            className="zoom"
            aria-label={t("View full screen")}
            onClick={() => viewer.current?.showModal()}
          >
            <Maximize2 size={19} />
          </button>
        )}
        <Favourite id={item.id} />
      </div>
      {photos[index] && (
        <dialog
          className="lightbox"
          aria-label={item.title}
          ref={viewer}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") shift(1);
            if (e.key === "ArrowLeft") shift(-1);
          }}
        >
          <div>
            <button
              onClick={() => viewer.current?.close()}
              aria-label={t("Close")}
            >
              <X />
            </button>
            <img src={photos[index]} alt={item.title} />
            <div className="facts">
              {photos.length > 1 && (
                <button aria-label={t("Previous")} onClick={() => shift(-1)}>
                  <ChevronLeft />
                </button>
              )}
              <span aria-live="polite">
                {index + 1} / {photos.length}
              </span>
              {photos.length > 1 && (
                <button aria-label={t("Next")} onClick={() => shift(1)}>
                  <ChevronRight />
                </button>
              )}
            </div>
          </div>
        </dialog>
      )}
      {photos.length > 1 && (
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
