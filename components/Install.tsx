"use client";
import { useEffect, useState } from "react";
import { Bell, Download } from "lucide-react";
import { service, useServices } from "@/lib/optional";
import { Feedback, useTask } from "./Forms";
import { T, useLanguage } from "./Language";
import { useMarket } from "./Market";
type Prompt = Event & { prompt: () => Promise<void> };
export function Install() {
  const [prompt, save] = useState<Prompt | null>(null),
    [help, setHelp] = useState(false),
    [show, setShow] = useState(false);
  const { demo } = useMarket();
  useEffect(() => {
    if (demo || !("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.register("/sw.js").catch(() => {});
    if (matchMedia("(display-mode: standalone)").matches) return;
    setShow(true);
    function available(e: Event) {
      e.preventDefault();
      save(e as Prompt);
    }
    function installed() {
      setShow(false);
    }
    window.addEventListener("beforeinstallprompt", available);
    window.addEventListener("appinstalled", installed);
    return () => {
      window.removeEventListener("beforeinstallprompt", available);
      window.removeEventListener("appinstalled", installed);
    };
  }, [demo]);
  return show ? (
    <div>
      <button
        type="button"
        className="quiet"
        onClick={() => {
          if (prompt) {
            void prompt.prompt();
            save(null);
          } else setHelp(!help);
        }}
      >
        <Download size={16} />
        <T>Install SwapIt</T>
      </button>
      {help && (
        <p>
          <T>
            Open the browser menu or Share, then choose Install app or Add to
            Home Screen.
          </T>
        </p>
      )}
    </div>
  ) : null;
}
export function PushControl() {
  const { push, pushKey } = useServices(),
    { t } = useLanguage(),
    { busy, error, run } = useTask();
  const [enabled, set] = useState(false),
    [ready, connected] = useState(false);
  useEffect(() => {
    if (
      !push ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      !("Notification" in window)
    )
      return;
    void navigator.serviceWorker.ready
      .then(async (reg) => {
        const device = await reg.pushManager.getSubscription();
        set(!!device);
        connected(true);
      })
      .catch(() => {});
  }, [push]);
  if (!ready) return null;
  return (
    <div className="stack">
      <button
        type="button"
        className="alt"
        disabled={busy}
        onClick={() =>
          void run(async () => {
            if (
              !enabled &&
              (await Notification.requestPermission()) !== "granted"
            )
              throw Error("Notifications are blocked in this browser.");
            const reg = await navigator.serviceWorker.ready;
            if (enabled) {
              const existing = await reg.pushManager.getSubscription();
              if (existing) {
                await service("push", {
                  action: "unsubscribe",
                  subscription: existing.toJSON(),
                });
                await existing.unsubscribe();
              }
              set(false);
            } else {
              const device = await reg.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: pushKey,
              });
              try {
                await service("push", {
                  action: "subscribe",
                  subscription: device.toJSON(),
                });
                set(true);
              } catch (e) {
                await device.unsubscribe();
                throw e;
              }
            }
          })
        }
      >
        <Bell size={17} />
        {t(enabled ? "Turn off device alerts" : "Turn on device alerts")}
      </button>
      <small>
        <T>
          Device alerts show a generic reminder. Disable them on shared phones.
        </T>
      </small>
      <Feedback error={error} />
    </div>
  );
}
