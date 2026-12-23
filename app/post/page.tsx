"use client";
import { T, useLanguage } from "@/components/Language";

import { Limit } from "@/components/Safety";
import { service, useServices } from "@/lib/optional";
import { formatUgx } from "@/lib/format";
import { useState, useEffect, useRef } from "react";
import { Area, Feedback, Private, useTask } from "@/components/Forms";
import { useMarket } from "@/components/Market";
import { categories, CONDITION_OPTIONS } from "@/lib/types";
import { Camera } from "lucide-react";
import { compress, photoTypes } from "@/lib/photo";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
export default function Post() {
  const search = useSearchParams();
  return (
    <Private profile>
      <Editor key={search.toString()} />
    </Private>
  );
}
function PhotoButton({
  mode,
  disabled,
  onPick,
}: {
  mode: "add" | "more" | "replace";
  disabled: boolean;
  onPick: (files: File[]) => void;
}) {
  const { t } = useLanguage();
  const picker = useRef<HTMLInputElement>(null);
  const label = t(
    mode === "add"
      ? "Add photos"
      : mode === "more"
        ? "Add more photos"
        : "Replace photo",
  );
  return (
    <>
      <button
        type="button"
        className={mode === "replace" ? "alt" : "btn"}
        disabled={disabled}
        onClick={() => picker.current?.click()}
      >
        <Camera size={19} aria-hidden /> {label}
      </button>
      <input
        hidden
        ref={picker}
        type="file"
        accept={photoTypes}
        multiple={mode !== "replace"}
        disabled={disabled}
        aria-label={mode === "more" ? label : t("Listing photo")}
        onChange={(e) => {
          const files = Array.from(e.currentTarget.files || []);
          e.currentTarget.value = "";
          if (files.length) onPick(files);
        }}
      />
    </>
  );
}
function Editor() {
  const { t } = useLanguage();
  const router = useRouter();
  const { dashboard, request, refresh } = useMarket(),
    { busy, error, run } = useTask();
  const params = useSearchParams(),
    id = params.get("edit"),
    target = params.get("offer");
  const item = dashboard.items.find((i) => i.id === id && i.status === "open");
  const [photo, setPhoto] = useState<string | null>(item?.photo || null);
  const services = useServices();
  const {
    busy: preparing,
    error: photoError,
    run: prepare,
    clearError,
  } = useTask();
  const photoPanel = useRef<HTMLDivElement>(null);
  const [extra, setExtra] = useState<string[]>([]),
    [loading, setLoading] = useState(!!id),
    [loadError, setLoadError] = useState(false),
    [estimate, setEstimate] = useState("");
  useEffect(() => {
    if (!id) return;
    let active = true;
    void request<string[]>("sw_gallery", { p_item: id })
      .then((p) => {
        if (active) {
          setLoadError(false);
          setExtra(p);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoadError(true);
      });
    return () => {
      active = false;
    };
  }, [id, request]);
  const locked = busy || preparing || loading;
  function pick(files: File[], replace = false) {
    if (locked) return;
    void prepare(async () => {
      if (files.length + extra.length + (photo && !replace ? 1 : 0) > 4)
        throw Error("Choose up to four photos in total.");
      // Finish the batch before changing any of the current previews.
      const ready: string[] = [];
      for (const file of files) ready.push(await compress(file));
      if (!photo || replace) setPhoto(ready.shift()!);
      setExtra([...extra, ...ready]);
    });
  }
  if (id && !item)
    return (
      <div className="empty">
        <T>This listing is unavailable for editing.</T>
      </div>
    );
  return (
    <form
      className="panel formPage stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (locked) return;
        if (photoError) {
          photoPanel.current?.focus();
          return;
        }
        const data = new FormData(e.currentTarget);
        void run(async () => {
          const value = String(data.get("value")).replace(/[,\s]/g, "");
          if (
            !/^\d+$/.test(value) ||
            Number(value) < 1 ||
            Number(value) > 2000000000
          )
            throw Error(
              "Enter a positive whole number up to UGX 2,000,000,000.",
            );
          const photos = await Promise.all(
            extra.map(async (photo) =>
              services.photos && photo.startsWith("data:")
                ? (await service("photo", { photo })).path
                : photo,
            ),
          );
          const result = await request<string>("sw_save_gallery", {
            p_extra: photos,
            p_id: id,
            p_title: data.get("title"),
            p_wants: data.get("wants"),
            p_area: data.get("area"),
            p_description: data.get("description"),
            p_category: data.get("category"),
            p_condition: data.get("condition"),
            p_value: Number(value),
            p_photo: photo,
          });
          const saved = await refresh();
          if (
            saved?.items.some((i) => i.id === result && i.status === "review")
          ) {
            router.replace("/swaps");
            return;
          }
          router.replace(
            "/item/" +
              (target && /^[0-9a-f-]{36}$/i.test(target)
                ? target + "?offer=" + result
                : result),
          );
        });
      }}
    >
      <h1>{t(id ? "Edit listing" : "Post an item")}</h1>
      <p>
        {t(
          id
            ? "Saving changes cancels pending offers for this listing."
            : "Describe what you have and what you’d like in return.",
        )}
      </p>
      <div
        className="upload"
        ref={photoPanel}
        tabIndex={-1}
        role="group"
        aria-label={t("Listing photos")}
        aria-busy={preparing}
      >
        {photo && <img src={photo} alt={t("Listing preview")} />}
        {extra.length > 0 && (
          <div className="thumbs">
            {extra.map((src, i) => (
              <button
                type="button"
                key={i}
                disabled={locked}
                onClick={() => {
                  setExtra(extra.filter((_, n) => n !== i));
                  clearError();
                }}
                aria-label={t("Remove photo {n}", { n: i + 2 })}
              >
                <img src={src} alt="" />
                <span>
                  <T>Remove</T>
                </span>
              </button>
            ))}
          </div>
        )}
        <div className="actions">
          {(!photo || extra.length < 3) && (
            <PhotoButton
              mode={photo ? "more" : "add"}
              disabled={locked}
              onPick={pick}
            />
          )}
          {photo && (
            <PhotoButton
              mode="replace"
              disabled={locked}
              onPick={(files) => pick(files, true)}
            />
          )}
        </div>
        {loadError ? (
          <Feedback error="Reload the page to retrieve your existing photos before editing." />
        ) : (
          <small role="status">
            {preparing
              ? t("Preparing photos…")
              : loading
                ? t("Loading photos…")
                : photo
                  ? t("{count} of 4 photos", { count: 1 + extra.length })
                  : t("Up to 4 photos · JPG, PNG, WebP or AVIF · 12 MB each")}
          </small>
        )}
        {photo && (
          <button
            className="quiet"
            type="button"
            disabled={locked}
            onClick={() => {
              setPhoto(null);
              setExtra([]);
              clearError();
            }}
          >
            {t(extra.length ? "Remove all photos" : "Remove photo")}
          </button>
        )}
        {photoError && (
          <>
            <Feedback error={photoError} />
            <button type="button" className="quiet" onClick={clearError}>
              {t(photo ? "Keep current photos" : "Continue without a photo")}
            </button>
          </>
        )}
      </div>
      <Limit />
      <label>
        <T>What do you have?</T>
        <input
          name="title"
          defaultValue={item?.title}
          placeholder={t("e.g. iPhone 12, 128 GB")}
          required
          minLength={2}
          maxLength={90}
        />
      </label>
      <label>
        <T>What do you want in return?</T>
        <input
          name="wants"
          defaultValue={item?.wants || ""}
          placeholder={t("e.g. A laptop or a camera")}
          required
          minLength={2}
          maxLength={100}
        />
      </label>
      <div className="split">
        <label>
          <T>Category</T>
          <select name="category" defaultValue={item?.category || ""} required>
            <option disabled value="">
              <T>Choose category</T>
            </option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {t(c)}
              </option>
            ))}
          </select>
        </label>
        <label>
          <T>Condition</T>
          <select name="condition" defaultValue={item?.condition || "Good"}>
            {CONDITION_OPTIONS.map((c) => (
              <option key={c} value={c}>
                {t(c)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="split">
        <label>
          <T>Estimated value (UGX)</T>
          <input
            inputMode="numeric"
            name="value"
            defaultValue={item?.est_value_ugx ?? ""}
            placeholder="450,000"
            maxLength={15}
            required
          />
        </label>
        <Area value={item?.area || dashboard.profile?.area} />
      </div>
      <label>
        <T>Description</T>
        <textarea
          name="description"
          rows={4}
          placeholder={t("Share useful details and mention any faults.")}
          maxLength={700}
          defaultValue={item?.description || ""}
        />
      </label>
      {services.value && (
        <>
          <small>
            <T>
              For an optional AI estimate, share just the title, category and
              condition with Anthropic. Estimates can be wrong.
            </T>
          </small>
          <button
            className="alt"
            type="button"
            disabled={busy || preparing}
            onClick={(e) => {
              const form = new FormData(e.currentTarget.form!);
              void run(async () => {
                setEstimate("");
                const r = await service("value", {
                  title: form.get("title"),
                  condition: form.get("condition"),
                  category: form.get("category"),
                });
                setEstimate(formatUgx(r.low) + " – " + formatUgx(r.high));
              });
            }}
          >
            <T>Suggest a UGX range</T>
          </button>
          {estimate && (
            <p role="status">
              <T>Rough estimate ·</T> {estimate}
            </p>
          )}
        </>
      )}
      <p>
        <T>
          Keep phone numbers, home addresses and personal documents out of your
          listing.
        </T>
      </p>
      <Feedback error={error} />
      <button className="btn" disabled={locked}>
        {t(busy ? "Please wait…" : id ? "Save changes" : "Publish listing")}
      </button>
      <Link className="quiet" href={id ? "/swaps" : "/"}>
        <T>Cancel</T>
      </Link>
    </form>
  );
}
