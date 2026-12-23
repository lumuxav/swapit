import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { setup, run, id } from "../scripts/fixture.mjs";
let db;
before(async () => {
  db = await setup();
  await db.query("insert into moderators(member) values($1)", [id(3)]);
});
after(async () => await db.close());
const call = (who, name, data) => run(db, who, "sw_" + name, data);
const manage = (p_action, p_subject, other = {}) =>
  call(3, "manage", {
    p_action,
    p_subject,
    p_reason: "Checked during pilot",
    ...other,
  });
const overview = () => call(3, "operations", { p_offset: 0, p_query: "" });
const item = {
  p_title: "Projector",
  p_area: "Kira",
  p_wants: "Desk",
  p_value: 65000,
  p_description: "Works",
  p_category: "Electronics",
  p_condition: "Good",
};
const proposal = {
  p_offer: id(101),
  p_want: id(102),
  p_place: "Kira entrance",
  p_note: "Swap",
  p_payer: "partner",
  p_amount: 1000,
};
test("only recipients can counter and old terms can no longer be accepted", async () => {
  const p_swap = await call(1, "propose", proposal);
  const counter = {
    p_swap,
    p_place: "New entrance",
    p_note: "Later",
    p_amount: 2000,
    p_payer: "me",
  };
  await assert.rejects(call(1, "counter", counter));
  await assert.rejects(call(3, "counter", counter));
  await assert.rejects(call(2, "counter", { ...counter, p_amount: -1 }));
  const next = await call(2, "counter", counter);
  await assert.rejects(call(2, "decide", { p_swap, p_action: "accept" }));
  await assert.rejects(call(2, "counter", counter));
  const current = (await call(1, "home")).swaps.find((s) => s.id === next);
  assert.ok(current.counter && !current.outgoing && !current.iPay);
  assert.equal(current.amount, 2000);
  await call(1, "decide", { p_swap: next, p_action: "accept" });
  const live = (who, p_typing = false) =>
    call(who, "live", { p_swap: next, p_typing });
  await live(2, true);
  assert.ok((await live(1)).typing);
  assert.equal(await live(3), null);
  await call(2, "message", { p_swap: next, p_text: "Here" });
  assert.equal((await live(1)).typing, false);
  assert.equal((await live(1)).messages[0].body, "Here");
  await call(1, "decide", { p_swap: next, p_action: "cancel" });
  assert.equal(await live(1), null);
});
test("a configurable cap still applies unless each starter has both checks and the option is enabled", async () => {
  await db.exec("update profiles set completed_swaps=0");
  const config = { p_verified: true, p_cap: 200000, p_screen: false };
  await assert.rejects(
    call(1, "manage", { ...config, p_action: "settings", p_reason: "please" }),
  );
  await manage("settings", null, config);
  await db.exec("update profiles set verification_level=3");
  await assert.rejects(call(1, "propose", proposal), /limit/);
  await db.exec("update profiles set phone_verified_at=now()");
  const p_swap = await call(1, "propose", proposal);
  await call(1, "decide", { p_swap, p_action: "cancel" });
  await manage("settings", null, { ...config, p_verified: false });
  await assert.rejects(call(1, "propose", proposal), /limit/);
  assert.equal((await call(1, "home")).policy.cap, 200000);
});
test("staff review, duplicate detection, suspension, reinstatement and audit", async () => {
  const visible = async (id) => (await call(0, "sitemap")).includes(id);
  await assert.rejects(call(1, "operations", {}));
  await assert.rejects(call(0, "operations", {}));
  const p_item = await call(1, "save_item", {
    ...item,
    p_description: "Send a deposit",
  });
  const list = () =>
    call(0, "browse", {
      p_id: p_item,
      p_area: "",
      p_term: "",
      p_category: "",
      p_offset: 0,
      p_sort: "new",
    });
  assert.equal((await list()).length, 0);
  await assert.rejects(
    call(1, "save_item", { ...item, p_description: "Send a deposit" }),
    /already listed/,
  );
  assert.equal((await overview()).stats.reviews, 1);
  await assert.rejects(call(2, "inspect", { p_item }));
  assert.equal((await call(3, "inspect", { p_item })).title, "Projector");
  assert.equal(await visible(p_item), false);
  await manage("approve", p_item);
  assert.equal(await visible(p_item), true);
  assert.equal((await list()).length, 1);
  await manage("remove", p_item);
  assert.equal(await visible(p_item), false);
  assert.equal((await list()).length, 0);
  const member = (await call(1, "home")).profile.public_id;
  await manage("suspend", member);
  await assert.rejects(manage("relist", p_item));
  await manage("restore", member);
  assert.equal((await list()).length, 0);
  await manage("relist", p_item);
  assert.equal((await list()).length, 1);
  await assert.rejects(
    manage("suspend", (await call(3, "home")).profile.public_id),
  );
  assert.ok((await overview()).history.length >= 5);
  await manage("settings", null, {
    p_verified: false,
    p_screen: true,
    p_cap: 300000,
  });
  const id2 = await call(2, "save_item", item);
  await call(2, "close", { p_item: id2 });
});
test("profile photo and feedback visibility", async () => {
  const p_id = (await call(1, "home")).profile.public_id;
  await assert.rejects(
    call(1, "avatar", { p_photo: "https://untrusted.invalid" }),
  );
  const p_photo = "data:image/jpeg;base64,/9j/AAAA";
  await call(1, "avatar", { p_photo });
  assert.equal(
    (await call(0, "member", { p_id, p_offset: 0 })).avatar,
    p_photo,
  );
  await call(1, "avatar", { p_photo: null });
  await call(1, "feedback", { p_text: "Very helpful" });
  await assert.rejects(call(1, "feedback", { p_text: "Repeated" }));
  assert.equal((await overview()).feedback[0].body, "Very helpful");
});
