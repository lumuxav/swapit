"use client";
import { T, useLanguage } from "@/components/Language";

import { Limit } from "@/components/Safety";
import { service, useServices } from "@/lib/optional";
import { formatUgx } from "@/lib/format";
import { useState, useEffect } from "react";
import { Area, Feedback, Private, useTask } from "@/components/Forms";
import { useMarket } from "@/components/Market";
import { categories, CONDITION_OPTIONS } from "@/lib/types";
import { Camera } from "lucide-react";
import { compress } from "@/lib/photo";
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
  const [extra, setExtra] = useState<string[]>([]),
    [loading, setLoading] = useState(!!id),
    [estimate, setEstimate] = useState("");
  useEffect(() => {
    if (!id) return;
    let active = true;
    void request<string[]>("sw_gallery", { p_item: id })
      .then((p) => {
        if (active) {
          setExtra(p);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active)
          void run(async () => {
            throw Error(
              "Reload the page to retrieve your existing photos before editing.",
            );
          });
      });
    return () => {
      active = false;
    };
  }, [id, request]);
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
          if (loading) throw Error("Wait for your existing photos to load.");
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
          await refresh();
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
      <Limit />
      <label className="upload">
        {photo ? (
          <img src={photo} alt={t("Listing preview")} />
        ) : (
          <Camera size={30} />
        )}
        <span>
          {t(photo ? "Replace photo" : "Add a photo")} <T>· JPG, PNG or WebP</T>
        </span>
        <input
          aria-label={t("Listing photo")}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void run(async () => setPhoto(await compress(file)));
          }}
        />
      </label>
      {photo && (
        <button
          className="quiet"
          type="button"
          onClick={() => {
            setPhoto(null);
            setExtra([]);
          }}
        >
          <T>Remove photo</T>
        </button>
      )}
      {photo && (
        <>
          <div className="thumbs">
            {extra.map((src, i) => (
              <button
                type="button"
                key={i}
                onClick={() => setExtra(extra.filter((_, n) => n !== i))}
                aria-label={t("Remove photo {n}", { n: i + 2 })}
              >
                <img src={src} alt="" />
                <span>
                  <T>Remove</T>
                </span>
              </button>
            ))}
          </div>
          {extra.length < 3 && (
            <label>
              <T>Add more photos (up to four total)</T>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                disabled={loading || busy}
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  e.target.value = "";
                  void run(async () => {
                    if (files.length + extra.length > 3)
                      throw Error("Choose up to four photos in total.");
                    const next = [...extra];
                    for (const f of files) next.push(await compress(f));
                    setExtra(next);
                  });
                }}
              />
            </label>
          )}
        </>
      )}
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
            disabled={busy}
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
      <button className="btn" disabled={busy || loading}>
        {t(busy ? "Please wait…" : id ? "Save changes" : "Publish listing")}
      </button>
      <Link className="quiet" href={id ? "/swaps" : "/"}>
        <T>Cancel</T>
      </Link>
    </form>
  );
}
