"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { blank, type Dashboard } from "@/lib/types";
import { client, rpc } from "@/lib/neon";
import { previewRequest } from "@/lib/preview";
import { service, useServices } from "@/lib/optional";
import { message } from "@/lib/profile";

type Member = { id: string; name: string };
type Market = {
  user: Member | null;
  canModerate: boolean;
  dashboard: Dashboard;
  ready: boolean;
  problem: string;
  who: number;
  demo: boolean;
  refresh: () => Promise<Dashboard | undefined>;
  signOut: () => Promise<void>;
  switchDemo: (n: number) => void;
  request: <T>(fn: string, args?: Record<string, unknown>) => Promise<T>;
  saved: string[];
  save: (id: string) => void;
};
const Context = createContext<Market | null>(null);
export function useMarket() {
  const value = useContext(Context);
  if (!value) throw Error("Missing market");
  return value;
}
export const actors = ["Guest", "Amina", "Joel", "Ruth"];
export function MarketProvider({
  children,
  demo,
}: {
  children: ReactNode;
  demo: boolean;
}) {
  const router = useRouter();
  const { push } = useServices();
  const canPush = useRef(push);
  canPush.current = push;
  const [user, setUser] = useState<Member | null>(null),
    [dashboard, setDashboard] = useState(blank);
  const [who, setWho] = useState(-1),
    [ready, setReady] = useState(false),
    [problem, setProblem] = useState("");
  const [saved, setSaved] = useState<string[]>([]);
  const revision = useRef(0);
  useEffect(() => {
    try {
      setWho(demo ? Number(sessionStorage.getItem("demo-member") ?? 1) : 0);
    } catch {
      setWho(demo ? 1 : 0);
    }
  }, [demo]);
  const storageKey =
    "swapit:saved:" + (demo ? "demo:" : "") + (user?.id ?? "visitor");
  useEffect(() => {
    try {
      const ids = JSON.parse(localStorage.getItem(storageKey) || "[]");
      setSaved(
        Array.isArray(ids)
          ? ids.filter((id) => typeof id === "string").slice(0, 100)
          : [],
      );
    } catch {
      setSaved([]);
    }
  }, [storageKey]);
  function save(id: string) {
    const ids = saved.includes(id)
      ? saved.filter((x) => x !== id)
      : [id, ...saved].slice(0, 100);
    setSaved(ids);
    try {
      localStorage.setItem(storageKey, JSON.stringify(ids));
    } catch {}
  }
  const request = useCallback(
    async <T,>(fn: string, args: Record<string, unknown> = {}): Promise<T> => {
      if (demo) return previewRequest<T>(who, fn, args);
      const guestRead =
        fn === "sw_browse" || fn === "sw_member" || fn === "sw_gallery";
      if (!guestRead || user) {
        try {
          const result = await rpc<T>(fn, args);
          if (
            canPush.current &&
            [
              "sw_message",
              "sw_propose",
              "sw_counter",
              "sw_decide",
              "sw_group",
              "sw_chain_start",
              "sw_chain_act",
              "sw_manage",
              "sw_flag",
            ].includes(fn)
          )
            void service("push", { action: "deliver" }).catch(() => {});
          return result;
        } catch (e) {
          if (!guestRead) throw e;
        }
      }
      const res = await fetch(
        fn === "sw_member"
          ? "/api/member"
          : fn === "sw_gallery"
            ? "/api/gallery"
            : "/api/feed",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(args),
          signal: AbortSignal.timeout(22000),
        },
      );
      const result = await res.json();
      if (!res.ok) throw Error(result.error || "Unable to load listings.");
      return result.data as T;
    },
    [demo, who, user],
  );
  const load = useCallback(async () => {
    if (who < 0) return;
    const rev = ++revision.current;
    let member: Member | null = null;
    let data = blank,
      error = "";
    try {
      if (demo) member = who ? { id: String(who), name: actors[who] } : null;
      else {
        const result = await client().auth.getSession();
        if (result.error)
          throw Error("Could not check your session. Retry or log in.");
        member = result.data?.user ?? null;
      }
      if (member) {
        data = await request<Dashboard>("sw_home");
      }
    } catch (e) {
      error = message(e);
    }
    if (revision.current !== rev) return;
    setProblem(error);
    setDashboard(data);
    setUser((old) => (old?.id === member?.id ? old : member));
    setReady(true);
    return data;
  }, [demo, who, request]);
  useEffect(() => {
    void load();
    const run = () => void load();
    window.addEventListener("focus", run);
    return () => {
      revision.current++;
      window.removeEventListener("focus", run);
    };
  }, [load]);
  useEffect(() => {
    if (!user) return;
    const timer = setInterval(() => {
      if (!document.hidden) void load();
    }, 30000);
    return () => clearInterval(timer);
  }, [load, user]);
  function switchDemo(n: number) {
    try {
      sessionStorage.setItem("demo-member", String(n));
    } catch {}
    setReady(false);
    setProblem("");
    setDashboard(blank);
    setUser(null);
    setWho(n);
    router.push("/");
  }
  async function signOut() {
    if (demo) return switchDemo(0);
    try {
      const { error } = await client().auth.signOut();
      if (error) throw Error();
      window.location.assign("/");
    } catch {
      setProblem("Could not sign out. Check your connection and retry.");
    }
  }
  return (
    <Context.Provider
      value={{
        user,
        canModerate:
          !!user &&
          ready &&
          !problem &&
          dashboard.moderator === true &&
          dashboard.profile?.status === "active",
        dashboard,
        ready,
        problem,
        who,
        demo,
        refresh: load,
        signOut,
        switchDemo,
        request,
        saved,
        save,
      }}
    >
      {children}
    </Context.Provider>
  );
}
