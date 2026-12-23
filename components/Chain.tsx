"use client";
import { T } from "@/components/Language";

import { Report } from "@/components/Safety";
import { useState } from "react";
import { useMarket } from "./Market";
import { CodeEntry } from "./Handover";
import { Feedback, useTask } from "./Forms";
import { formatUgx } from "@/lib/format";
import type { Chain } from "@/lib/types";
import Link from "next/link";
export function ChainCard({ c }: { c: Chain }) {
  const { request, refresh } = useMarket(),
    { error, busy, run } = useTask();
  const [code, setCode] = useState("");
  function act(p_action: string) {
    if (
      p_action === "confirm" &&
      !confirm("Have you inspected and received your item?")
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
        <span className="tag">{c.status}</span>
      </div>
      {c.legs.map((l) => (
        <div key={l.member_id} className="leg">
          <Link href={"/member/" + l.member_id}>{l.mine ? "You" : l.name}</Link>{" "}
          give{l.mine ? "" : "s"} {l.give} ({formatUgx(l.value)}) and receive
          {l.mine ? "" : "s"} {l.receive}.
        </div>
      ))}
      <strong>Meet together at {c.place}</strong>
      <Report
        kind="chain"
        subject={c.id}
        people={c.legs}
        accepted={c.status === "accepted"}
      />
      {c.disputed && (
        <div className="safety">Under review. Do not hand over your item.</div>
      )}
      {c.status === "pending" && (
        <>
          <p>
            {c.approvals} of 3 agreed. Items stay open until everyone accepts.
          </p>
          {!c.approved && (
            <button
              className="btn"
              disabled={busy}
              onClick={() => act("accept")}
            >
              Accept 3-way swap
            </button>
          )}
        </>
      )}
      {!c.disputed && c.status === "accepted" && (
        <>
          <p>
            {c.confirmations} of 3 confirmed. Meet all three people in person.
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
          {c.approved ? "Cancel swap" : "Decline"}
        </button>
      )}
      <Feedback error={error} />
    </article>
  );
}
