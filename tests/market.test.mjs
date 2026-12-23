import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { setup, id, run } from "../scripts/fixture.mjs";
let db;
before(async () => {
  db = await setup();
});
after(async () => {
  await db?.close();
});
const call = (who, fn, args) => run(db, who, "sw_" + fn, args);
const browse = (opts) =>
  call(0, "browse", {
    p_area: "",
    p_term: "",
    p_category: "",
    p_offset: 0,
    p_sort: "new",
    ...opts,
  });
const offer = (who, a, b) =>
  call(who, "offer", {
    p_offer: id(a),
    p_want: id(b),
    p_place: "Acacia Mall entrance",
    p_note: "",
  });
const act = async (who, swap, action) =>
  call(who, "decide", {
    p_swap: swap,
    p_action: action,
    p_code:
      action === "confirm"
        ? (await call(who, "dashboard")).swaps.find((s) => s.id === swap)?.code
        : null,
  });
test("anonymous search and pagination do not expose private data", async () => {
  const found = await browse({ p_term: "iphone" });
  assert.equal(found.length, 2);
  for (const key of ["owner_id", "phone", "email"])
    assert.equal(key in found[0], false);
  assert.equal((await browse({ p_area: "kira" })).length, 1);
  assert.equal((await browse({ p_ids: [id(108)] }))[0].id, id(108));
  assert.equal((await browse({ p_offset: 8 })).length, 1);
  await assert.rejects(call(0, "dashboard"), /permission denied/);
  await assert.rejects(offer(0, 101, 102), /permission denied/);
  await assert.rejects(
    db.transaction(async (t) => {
      await t.exec(
        "set local role authenticated; update items set status='swapped'",
      );
    }),
    /permission denied/,
  );
});
test("two-party reservation, competing offers, private chat and completion", async () => {
  await assert.rejects(offer(1, 101, 105));
  await assert.rejects(offer(3, 101, 102));
  const swap = await offer(1, 101, 102);
  await assert.rejects(offer(2, 102, 101));
  const rival = await offer(3, 103, 102);
  await assert.rejects(act(1, swap, "accept"));
  await assert.rejects(act(3, swap, "accept"));
  const msg = (who) =>
    call(who, "message", { p_swap: swap, p_text: "Meet at noon?" });
  await assert.rejects(msg(1));
  await act(2, swap, "accept");
  assert.equal(
    (await call(3, "dashboard")).swaps.find((s) => s.id === rival).status,
    "declined",
  );
  await assert.rejects(act(2, rival, "accept"));
  assert.equal((await browse({ p_id: id(101) })).length, 0);
  await assert.rejects(msg(3));
  await msg(1);
  assert.equal(
    (await call(2, "dashboard")).swaps.find((s) => s.id === swap).messages[0]
      .body,
    "Meet at noon?",
  );
  assert.equal(
    (await call(3, "dashboard")).swaps.some((s) => s.id === swap),
    false,
  );
  const code = (await call(1, "dashboard")).swaps.find(
    (s) => s.id === swap,
  ).code;
  assert.match(code, /^\d{6}$/);
  await assert.rejects(
    call(1, "act", { p_swap: swap, p_action: "confirm" }),
    /permission denied/,
  );
  await assert.rejects(
    call(2, "decide", { p_swap: swap, p_action: "confirm", p_code: "wrong" }),
  );
  await act(1, swap, "confirm");
  await act(1, swap, "confirm");
  await assert.rejects(act(1, swap, "cancel"));
  assert.equal((await call(1, "dashboard")).swaps[0].status, "accepted");
  await act(2, swap, "confirm");
  assert.equal((await call(1, "dashboard")).swaps[0].status, "completed");
  await call(1, "rate", { p_swap: swap, p_stars: 5 });
  await assert.rejects(call(1, "rate", { p_swap: swap, p_stars: 4 }));
  assert.equal((await browse({ p_id: id(104) }))[0].rating, 5);
});
test("cancellation reopens; edits and closes belong to owner and void pending offers", async () => {
  const s = await offer(1, 105, 107);
  await act(2, s, "accept");
  await act(1, s, "cancel");
  const second = await offer(2, 107, 105);
  await assert.rejects(call(3, "close", { p_item: id(107) }));
  const listing = {
    p_id: id(107),
    p_title: "Blue bike",
    p_area: "Kampala",
    p_condition: "Good",
    p_category: "Sports",
    p_wants: "Headphones",
    p_description: "new brakes",
    p_value: 250000,
  };
  await assert.rejects(call(1, "save_item", listing));
  await call(2, "save_item", listing);
  await assert.rejects(act(1, second, "accept"));
  await call(1, "report", { p_item: id(107), p_reason: "wrong category" });
  await call(2, "close", { p_item: id(107) });
  assert.equal((await browse({ p_id: id(107) })).length, 0);
});
test("profile, photo limits and search beyond first 50", async () => {
  await call(1, "publish_profile", {
    p_name: "Amina",
    p_area: "Kira",
    p_phone: "+256700000000",
    p_agreed: true,
  });
  const listing = {
    p_title: "Rare ukulele",
    p_wants: "Flute",
    p_area: "Kira",
    p_condition: "Fair",
    p_category: "Other",
    p_description: "",
    p_value: 120000,
  };
  await assert.rejects(
    call(1, "save_item", { ...listing, p_photo: "not a JPEG" }),
  );
  await call(1, "save_item", listing);
  await db.exec(
    "insert into items(title,owner_id) select 'A listing', '" +
      id(3) +
      "' from generate_series(1,60)",
  );
  assert.equal((await browse({ p_term: "ukulele" })).length, 1);
  assert.equal((await browse({})).length, 13);
});
test("public profile never reveals phone or auth ID, only participants can review once", async () => {
  const member = await call(1, "dashboard");
  assert.equal(member.profile.completed_swaps, 4);
  const p_id = member.profile.public_id;
  const lookup = () => call(0, "member", { p_id, p_offset: 0 });
  assert.notEqual(p_id, id(1));
  assert.equal(await call(0, "member", { p_id: id(1), p_offset: 0 }), null);
  const p_swap = member.swaps.find((s) => s.status === "completed").id;
  const review = (who, p_comment) =>
    call(who, "review", { p_swap, p_stars: 4, p_comment });
  await assert.rejects(review(3, "Great"));
  await assert.rejects(review(2, "Call 0770 123 456"));
  await review(2, "Great");
  await assert.rejects(review(2, "Again"));
  const m = await lookup();
  assert.equal(m.avg_rating, 4);
  assert.deepEqual(m.reviews, [{ stars: 4, comment: "Great" }]);
  assert.ok(
    !JSON.stringify(m).includes(id(1)) &&
      !JSON.stringify(m).includes("256700000000"),
  );
  assert.equal(
    m.items.every((i) => i.member_id === p_id),
    true,
  );
});
test("top-up payer and contact are restricted to consenting accepted partners", async () => {
  const p_swap = await call(1, "propose", {
    p_offer: id(108),
    p_want: id(103),
    p_place: "Busy market",
    p_note: "",
    p_amount: 10000,
    p_payer: "me",
  });
  const row = async (who) =>
    (await call(who, "dashboard")).swaps.find((s) => s.id === p_swap);
  await call(1, "share", { p_enabled: true });
  assert.equal((await row(3)).contact, null);
  await act(3, p_swap, "accept");
  assert.equal((await row(3)).contact, "+256700000000");
  assert.equal((await row(1)).amount, 10000);
  assert.equal((await row(3)).iPay, false);
  assert.equal(await run(db, 2, "get_counterpart_contact", { p_swap }), null);
  await call(1, "share", { p_enabled: false });
  assert.equal((await row(3)).contact, null);
  await act(3, p_swap, "cancel");
});
