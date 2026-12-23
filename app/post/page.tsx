"use client";
import { Limit } from "@/components/Safety";
import { useState } from "react";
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
  const router = useRouter();
  const { dashboard, request, refresh } = useMarket(),
    { busy, error, run } = useTask();
  const params = useSearchParams(),
    id = params.get("edit"),
    target = params.get("offer");
  const item = dashboard.items.find((i) => i.id === id && i.status === "open");
  const [photo, setPhoto] = useState<string | null>(item?.photo || null);
  if (id && !item)
    return (
      <div className="empty">This listing is unavailable for editing.</div>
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
          const result = await request<string>("sw_save_item", {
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
      <h1>{id ? "Edit listing" : "Post an item"}</h1>
      <p>
        {id
          ? "Saving changes cancels pending offers for this listing."
          : "Describe what you have and what you’d like in return."}
      </p>
      <Limit />
      <label className="upload">
        {photo ? (
          <img src={photo} alt="Listing preview" />
        ) : (
          <Camera size={30} />
        )}
        <span>
          {photo ? "Replace photo" : "Add a photo"} · JPG, PNG or WebP
        </span>
        <input
          aria-label="Listing photo"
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
        <button className="quiet" type="button" onClick={() => setPhoto(null)}>
          Remove photo
        </button>
      )}
      <label>
        What do you have?
        <input
          name="title"
          defaultValue={item?.title}
          placeholder="e.g. iPhone 12, 128 GB"
          required
          minLength={2}
          maxLength={90}
        />
      </label>
      <label>
        What do you want in return?
        <input
          name="wants"
          defaultValue={item?.wants || ""}
          placeholder="e.g. A laptop or a camera"
          required
          minLength={2}
          maxLength={100}
        />
      </label>
      <div className="split">
        <label>
          Category
          <select name="category" defaultValue={item?.category || ""} required>
            <option disabled value="">
              Choose category
            </option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Condition
          <select name="condition" defaultValue={item?.condition || "Good"}>
            {CONDITION_OPTIONS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="split">
        <label>
          Estimated value (UGX)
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
        Description
        <textarea
          name="description"
          rows={4}
          placeholder="Share useful details and mention any faults."
          maxLength={700}
          defaultValue={item?.description || ""}
        />
      </label>
      <p>
        Keep phone numbers, home addresses and personal documents out of your
        listing.
      </p>
      <Feedback error={error} />
      <button className="btn" disabled={busy}>
        {busy ? "Please wait…" : id ? "Save changes" : "Publish listing"}
      </button>
      <Link className="quiet" href={id ? "/swaps" : "/"}>
        Cancel
      </Link>
    </form>
  );
}
