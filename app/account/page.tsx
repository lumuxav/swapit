"use client";
import { T } from "@/components/Language";

import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Area, Feedback, Private, useTask } from "@/components/Forms";
import { useMarket } from "@/components/Market";
import { nextPath, normalizePhone } from "@/lib/profile";
import { Verification } from "@/components/Verification";
import { AccountSafety } from "@/components/Safety";
import { Pilot, Portrait } from "@/components/Pilot";
import Link from "next/link";
export default function Account() {
  return (
    <Private>
      <Profile />
      <Verification />
      <Pilot />
      <AccountSafety />
    </Private>
  );
}
function Profile() {
  const {
      dashboard: { profile },
      canModerate,
      user,
      signOut,
      request,
      refresh,
      demo,
    } = useMarket(),
    { error, busy, run } = useTask();
  const [saved, setSaved] = useState(false);
  return (
    <form
      className="panel narrow stack"
      onChange={() => setSaved(false)}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        void run(async () => {
          const phone = normalizePhone(String(data.get("phone") ?? ""));
          if (phone && !/^\+256\d{9}$/.test(phone))
            throw Error("Enter a Ugandan phone number such as 07XX XXX XXX.");
          await request("sw_publish_profile", {
            p_name: data.get("name"),
            p_area: data.get("area"),
            p_phone: phone,
            p_agreed: data.has("agree"),
          });
          if (!demo)
            await request("sw_share", {
              p_enabled: !!phone && data.has("share"),
            });
          await refresh();
          setSaved(true);
          const next = new URLSearchParams(location.search).get("next");
          if (next) location.assign(nextPath(next));
        });
      }}
    >
      <div className="facts">
        <h1>
          <T>My profile</T>
        </h1>
        {canModerate && (
          <span className="badge">
            <ShieldCheck size={16} aria-hidden="true" />
            <T>Administrator</T>
          </span>
        )}
      </div>
      {canModerate && (
        <Link className="btn" href="/admin">
          <T>Admin dashboard</T>
        </Link>
      )}
      <div className="facts">
        <Link className="alt" href="/groups">
          <T>Groups</T>
        </Link>
        <Link className="alt" href="/alerts">
          <T>Alerts</T>
        </Link>
      </div>
      <Portrait />
      {profile?.status === "frozen" && (
        <div role="status" className="safety">
          <T>Trading is paused while your account is under review.</T>
        </div>
      )}
      {profile?.accepted_at &&
        profile.public_id &&
        profile.status === "active" && (
          <Link className="alt" href={"/member/" + profile.public_id}>
            <T>View public profile</T>
          </Link>
        )}
      <p>
        <T>
          Your name, general area, swap count and ratings will appear on your
          public profile. Leave out personal contact details.
        </T>
      </p>
      <label>
        <T>Public name</T>
        <input
          name="name"
          required
          minLength={2}
          maxLength={50}
          defaultValue={profile?.display_name || user?.name}
        />
      </label>
      <Area value={profile?.area} />
      {!demo && (
        <label>
          <T>Private phone (optional)</T>
          <input
            name="phone"
            type="tel"
            autoComplete="tel"
            defaultValue={profile?.phone || ""}
            placeholder="07XX XXX XXX"
          />
        </label>
      )}
      {!demo && (
        <label className="check">
          <input
            type="checkbox"
            name="share"
            defaultChecked={!!profile?.share_phone}
          />
          <T>
            Allow my accepted and completed swap partners to see this number and
            contact me on WhatsApp. I can turn this off here.
          </T>
        </label>
      )}
      <label className="check">
        <input
          type="checkbox"
          name="agree"
          defaultChecked={!!profile?.accepted_at}
          required
        />
        <span>
          <T>I am at least 18 and agree to the</T>{" "}
          <Link href="/privacy">
            <T>privacy and safety terms</T>
          </Link>
          .
        </span>
      </label>
      <Feedback error={error} />
      {saved && (
        <p role="status">
          <T>Profile saved.</T>
        </p>
      )}
      <button className="btn" disabled={busy}>
        <T>Save profile</T>
      </button>
      <Link className="alt" href="/swaps">
        <T>Manage my listings and offers</T>
      </Link>
      <button type="button" className="quiet" onClick={signOut}>
        <T>Log out</T>
      </button>
    </form>
  );
}
