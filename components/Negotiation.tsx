"use client";
import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { useMarket } from "./Market";
import { T, useLanguage } from "./Language";
import { Feedback, useTask } from "./Forms";
import type { Swap } from "@/lib/types";

export function Counter({ swap: s }: { swap: Swap }) {
  const { request, refresh } = useMarket(),
    { t } = useLanguage(),
    { busy, error, run } = useTask();
  return (
    <details className="counter">
      <summary>
        <T>Make a counteroffer</T>
      </summary>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          if (!confirm(t("Replace this proposal with your new terms?"))) return;
          void run(async () => {
            await request("sw_counter", {
              p_swap: s.id,
              p_amount: Number(data.get("amount")),
              p_payer: data.get("payer"),
              p_place: data.get("place"),
              p_note: data.get("note"),
            });
            await refresh();
          });
        }}
      >
        <small>
          <T>
            Keep the same items. The other member must accept the new terms.
          </T>
        </small>
        <div className="split">
          <label>
            <T>Amount (UGX)</T>
            <input
              type="number"
              name="amount"
              required
              min={0}
              max={2000000000}
              step={1}
              defaultValue={s.amount}
            />
          </label>
          <label>
            <T>Who adds money?</T>
            <select name="payer" defaultValue={s.iPay ? "me" : "partner"}>
              <option value="me">
                <T>I do</T>
              </option>
              <option value="partner">
                <T>The other member</T>
              </option>
            </select>
          </label>
        </div>
        <label>
          <T>Suggested public meeting spot</T>
          <input
            name="place"
            required
            minLength={3}
            maxLength={100}
            defaultValue={s.place}
          />
        </label>
        <label>
          <T>Message (optional)</T>
          <textarea name="note" maxLength={300} rows={2} />
        </label>
        <Feedback error={error} />
        <button className="btn" disabled={busy}>
          <T>Send counteroffer</T>
        </button>
      </form>
    </details>
  );
}

type Update = { messages: Swap["messages"]; typing: boolean };
export function LiveChat({ swap: s }: { swap: Swap }) {
  const { request, refresh } = useMarket(),
    { t } = useLanguage(),
    { busy, error, run } = useTask();
  const [messages, setMessages] = useState(s.messages),
    [typing, setTyping] = useState(false),
    [text, setText] = useState(""),
    [retry, setRetry] = useState(false);
  const typed = useRef(0),
    box = useRef<HTMLDivElement>(null);
  const last = messages.at(-1)?.id;
  useEffect(() => {
    setMessages((prev) =>
      Number(prev.at(-1)?.id ?? 0) > Number(s.messages.at(-1)?.id ?? 0)
        ? prev
        : s.messages,
    );
  }, [s.messages]);
  useEffect(() => {
    const el = box.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [last]);
  useEffect(() => {
    let closed = false,
      timer: ReturnType<typeof setTimeout>;
    async function poll() {
      if (!document.hidden) {
        const p_typing = typed.current > Date.now() - 2600;
        typed.current = 0;
        try {
          const live = await request<Update | null>("sw_live", {
            p_swap: s.id,
            p_typing,
          });
          if (closed) return;
          if (!live) {
            setTyping(false);
            await refresh();
          } else {
            setMessages((old) =>
              Number(old.at(-1)?.id ?? 0) >
              Number(live.messages.at(-1)?.id ?? 0)
                ? old
                : live.messages,
            );
            setTyping(live.typing);
            setRetry(false);
          }
        } catch {
          if (!closed) {
            setRetry(true);
            setTyping(false);
          }
        }
      }
      if (!closed) timer = setTimeout(poll, 2400);
    }
    void poll();
    return () => {
      closed = true;
      clearTimeout(timer);
    };
  }, [s.id, request, refresh]);
  return (
    <>
      <h4>
        <T>Private messages</T>
      </h4>
      <div className="messages" ref={box} aria-live="polite">
        {messages.length ? (
          messages.map((m) => (
            <p className={m.mine ? "mine" : ""} key={m.id}>
              {m.body}
            </p>
          ))
        ) : (
          <p>
            <T>Agree on a time and meet in a public place.</T>
          </p>
        )}
      </div>
      {typing && (
        <small role="status">{t("{name} is typing…", { name: s.name })}</small>
      )}
      {retry && (
        <small role="status">
          <T>Reconnecting to chat…</T>
        </small>
      )}
      <form
        className="chat"
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            typed.current = 0;
            await request("sw_message", { p_swap: s.id, p_text: text });
            setText("");
            await refresh();
          });
        }}
      >
        <input
          disabled={busy}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            typed.current = e.target.value.trim() ? Date.now() : 0;
          }}
          placeholder={t("Write a message")}
          aria-label={t("Message")}
          required
          maxLength={500}
        />
        <button
          disabled={busy || !text.trim()}
          aria-label={t("Send message")}
          className="btn"
        >
          <Send size={18} />
        </button>
      </form>
      <Feedback error={error} />
    </>
  );
}
