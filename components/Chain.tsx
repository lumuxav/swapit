"use client";
import { T, useLanguage } from "@/components/Language";

import { Report } from "@/components/Safety";
import { useState } from "react";
import { useMarket } from "./Market";
import { CodeEntry } from "./Handover";
import { Feedback, useTask } from "./Forms";
import { formatUgx } from "@/lib/format";
import type { Chain } from "@/lib/types";
import Link from "next/link";
export function ChainCard({ c }: { c: Chain }) {
  const { t } = useLanguage();

  const { request, refresh } = useMarket(),
    { error, busy, run } = useTask();
  const [code, setCode] = useState("");
  function act(p_action: string) {
    if (
      p_action === "confirm" &&
      !confirm(t("Have you inspected and received your item?"))
    )
      return;
    void run(async () => {
      await request("sw_chain_act", { p_chain: c.id, p_action, p_code: code });
      await refresh();
    });
  }
  return (
    <article className="panel stack">
      <div className="facts">
        <h3>
          <T>3-way swap</T>
        </h3>
        <span className="tag">{t(c.status)}</span>
      </div>
      {c.legs.map((l) => (
        <div key={l.member_id} className="leg">
          <Link href={"/member/" + l.member_id}>
            {l.mine ? t("You") : l.name}
          </Link>{" "}
          {t(l.mine ? "give" : "gives")} {l.give} ({formatUgx(l.value)}){" "}
          {t(l.mine ? "and receive" : "and receives")} {l.receive}.
        </div>
      ))}
      <strong>
        <T>Meet together at</T> {c.place}
      </strong>
      <Report
        kind="chain"
        subject={c.id}
        people={c.legs}
        accepted={c.status === "accepted"}
      />
      {c.disputed && (
        <div className="safety">
          <T>Under review. Do not hand over your item.</T>
        </div>
      )}
      {c.status === "pending" && (
        <>
          <p>
            {t("{n} of 3 agreed. Items stay open until everyone accepts.", {
              n: c.approvals,
            })}
          </p>
          {!c.approved && (
            <button
              className="btn"
              disabled={busy}
              onClick={() => act("accept")}
            >
              <T>Accept 3-way swap</T>
            </button>
          )}
        </>
      )}
      {!c.disputed && c.status === "accepted" && (
        <>
          <p>
            {t("{n} of 3 confirmed. Meet all three people in person.", {
              n: c.confirmations,
            })}
          </p>
          {!c.confirmed && (
            <>
              <CodeEntry code={c.code} value={code} change={setCode} />
              <button
                className="btn"
                disabled={busy || code.length !== 6}
                onClick={() => act("confirm")}
              >
                <T>Confirm handover</T>
              </button>
            </>
          )}
        </>
      )}
      {["pending", "accepted"].includes(c.status) && !c.confirmations && (
        <button className="alt" disabled={busy} onClick={() => act("cancel")}>
          {t(c.approved ? "Cancel swap" : "Decline")}
        </button>
      )}
      <Feedback error={error} />
    </article>
  );
}
