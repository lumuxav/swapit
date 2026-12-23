"use client";
import { T, useLanguage } from "@/components/Language";

import { useState, useEffect } from "react";
import { Private, Feedback, useTask } from "@/components/Forms";
import { useMarket } from "@/components/Market";
import Link from "next/link";
type Group = {
  id: string;
  name: string;
  description: string;
  size: number;
  membership: string | null;
  admin: boolean;
  requests: { id: string; name: string }[] | null;
};
export default function Groups() {
  return (
    <Private profile>
      <Directory />
    </Private>
  );
}
function Directory() {
  const { t } = useLanguage();

  const { request, refresh } = useMarket(),
    { busy, error, run } = useTask();
  const [groups, setGroups] = useState<Group[] | null>(null),
    [term, search] = useState("");
  async function load() {
    setGroups(await request<Group[]>("sw_groups"));
  }
  useEffect(() => {
    void run(load);
  }, [request]);
  function act(
    p_action: string,
    p_group: string | null = null,
    p_user: string | null = null,
    form?: HTMLFormElement,
  ) {
    const data = form && new FormData(form);
    void run(async () => {
      await request("sw_group", {
        p_action,
        p_group,
        p_user,
        p_name: data?.get("name") || null,
        p_description: data?.get("description") || null,
      });
      form?.reset();
      await load();
      await refresh();
    });
  }
  return (
    <div className="formPage stack">
      <h1>
        <T>Swap groups</T>
      </h1>
      <p>
        <T>
          Join a community to see which listings come from fellow members.
          Listings remain public. A group admin reviews every request.
        </T>
      </p>
      <details className="panel">
        <summary>
          <T>+ Create a group</T>
        </summary>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            act("create", null, null, e.currentTarget);
          }}
        >
          <label>
            <T>Group name</T>
            <input name="name" required minLength={3} maxLength={50} />
          </label>
          <label>
            <T>Who is it for?</T>
            <textarea name="description" maxLength={200} />
          </label>
          <button className="btn" disabled={busy}>
            <T>Create group</T>
          </button>
        </form>
      </details>
      <input
        aria-label={t("Find a group")}
        placeholder={t("Find a group")}
        value={term}
        onChange={(e) => search(e.target.value)}
      />
      <Feedback error={error} />
      {groups === null && !error && (
        <p>
          <T>Loading groups…</T>
        </p>
      )}
      {groups?.length === 0 && (
        <div className="empty">
          <T>No groups yet. Create a group for your campus or neighbourhood.</T>
        </div>
      )}
      {groups
        ?.filter((g) =>
          g.name.toLowerCase().includes(term.trim().toLowerCase()),
        )
        .map((g) => (
          <article className="panel stack" key={g.id}>
            <div className="facts">
              <h2>{g.name}</h2>
              <span className="tag">
                {t(g.size === 1 ? "{n} member" : "{n} members", { n: g.size })}
              </span>
            </div>
            <p>{g.description}</p>
            {g.admin ? (
              <>
                <strong>
                  {t("Group admin · {n} requests", {
                    n: g.requests?.length ?? 0,
                  })}
                </strong>
                {g.requests?.map((u) => (
                  <div className="facts" key={u.id}>
                    <Link href={"/member/" + u.id}>{u.name}</Link>
                    <button
                      disabled={busy}
                      className="btn"
                      onClick={() => act("approve", g.id, u.id)}
                    >
                      <T>Approve</T>
                    </button>
                    <button
                      className="alt"
                      disabled={busy}
                      onClick={() => act("decline", g.id, u.id)}
                    >
                      <T>Decline</T>
                    </button>
                  </div>
                ))}
              </>
            ) : g.membership === "declined" ? (
              <p>
                <T>Request declined</T>
              </p>
            ) : g.membership ? (
              <>
                <p>
                  {t(
                    g.membership === "approved"
                      ? "Member"
                      : "Waiting for approval",
                  )}
                </p>
                <button
                  className="alt"
                  disabled={busy}
                  onClick={() => act("leave", g.id)}
                >
                  {t(
                    g.membership === "approved"
                      ? "Leave group"
                      : "Withdraw request",
                  )}
                </button>
              </>
            ) : (
              <button
                disabled={busy}
                className="btn"
                onClick={() => act("join", g.id)}
              >
                <T>Request to join</T>
              </button>
            )}
          </article>
        ))}
    </div>
  );
}
