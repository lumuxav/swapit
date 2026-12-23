"use client";
import { T, useLanguage } from "@/components/Language";

import { formatUgx } from "@/lib/format";
import { MAX_GAP } from "@/lib/config";
import { meetups } from "@/lib/meetups";
import type { Listing } from "@/lib/types";
import { useId } from "react";
export function Spot({ area }: { area: string | null }) {
  const { t } = useLanguage();

  const id = useId();
  return (
    <label>
      <T>Suggested public meeting spot</T>
      <input
        required
        minLength={3}
        maxLength={100}
        name="place"
        list={id}
        placeholder={t(meetups(area)[0])}
      />
      <datalist id={id}>
        {meetups(area).map((place) => (
          <option value={t(place)} key={place} />
        ))}
      </datalist>
      <small>
        <T>
          Pick a busy entrance in daylight. Agree on the exact place before
          travelling.
        </T>
      </small>
    </label>
  );
}
export function FairValue({
  mine,
  item,
  onAmount,
}: {
  mine?: Listing;
  item: Listing;
  onAmount?: (v: number) => void;
}) {
  const { t } = useLanguage();

  const a = mine?.est_value_ugx || 0,
    b = item.est_value_ugx || 0,
    diff = Math.abs(a - b);
  const large = a && b && diff > MAX_GAP * Math.min(a, b);
  return (
    <div className="stack">
      {!!large && (
        <div className="safety">
          {t(
            "These estimates differ by more than 30%. The gap is {amount}. Compare condition before agreeing.",
            { amount: formatUgx(diff) },
          )}
        </div>
      )}
      <details open={!!large}>
        <summary>
          <T>Optional UGX top-up</T>
        </summary>
        <div className="stack">
          <label>
            <T>Amount (UGX)</T>
            <input
              name="amount"
              onChange={(e) => onAmount?.(Number(e.target.value))}
              type="number"
              min="0"
              max="2000000000"
              defaultValue="0"
              step="1"
            />
          </label>
          <label>
            <T>Who adds money?</T>
            <select name="payer" defaultValue={a > b ? "partner" : "me"}>
              <option value="me">
                <T>I do</T>
              </option>
              <option value="partner">
                <T>The other member</T>
              </option>
            </select>
          </label>
          <small>
            <T>
              SwapIt only records the agreed amount. Never send a deposit.
              Settle in person after inspection.
            </T>
          </small>
        </div>
      </details>
    </div>
  );
}
export function CodeEntry({
  code,
  value,
  change,
}: {
  code: string;
  value: string;
  change: (code: string) => void;
}) {
  return (
    <div className="codeEntry stack">
      <div>
        <T>Shared swap code</T> <strong data-testid="swap-code">{code}</strong>
      </div>
      <label>
        <T>Enter the six-digit swap code</T>
        <input
          value={value}
          inputMode="numeric"
          autoComplete="off"
          placeholder="000000"
          onChange={(e) =>
            change(e.target.value.replace(/\D/g, "").slice(0, 6))
          }
        />
      </label>
      <small>
        <T>
          Compare the code in both apps at the meetup. Only confirm after
          inspecting and receiving your item.
        </T>
      </small>
    </div>
  );
}
