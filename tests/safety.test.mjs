import test from "node:test";
import assert from "node:assert/strict";
import { setup, run, id } from "../scripts/fixture.mjs";
test("fresh accounts cannot bypass the limit and three distinct reports hide listings", async () => {
  const db = await setup();
  try {
    const offer = () =>
      run(db, 1, "sw_offer", {
        p_offer: id(101),
        p_want: id(102),
        p_place: "Mall entrance",
        p_note: "",
      });
    await db.query("update profiles set completed_swaps=0 where id=$1", [
      id(1),
    ]);
    await assert.rejects(offer(), /300,000/);
    await db.query(
      "update items set est_value_ugx=300000 where id in ($1,$2)",
      [id(101), id(102)],
    );
    const p_swap = await offer();
    await run(db, 2, "sw_decide", { p_swap, p_action: "accept" });
    await assert.rejects(
      run(db, 1, "sw_message", { p_swap, p_text: "Message me on WhatsApp" }),
      /sharing/,
    );
    await assert.rejects(run(db, 1, "sw_deletion_request"), /handovers/);
    const flag = (who, p_kind, p_subject) =>
      run(db, who, "sw_flag", {
        p_kind,
        p_subject,
        p_reason: "Misleading details",
      });
    await assert.rejects(flag(3, "swap", p_swap));
    await flag(2, "swap", p_swap);
    const own = async () => await run(db, 1, "sw_dashboard");
    assert.equal((await own()).swaps[0].disputed, true);
    await assert.rejects(
      run(db, 1, "sw_decide", {
        p_swap,
        p_action: "confirm",
        p_code: (await own()).swaps[0].code,
      }),
      /review/,
    );
    await flag(2, "item", id(105));
    await flag(3, "item", id(105));
    assert.equal((await own()).profile.status, "active");
    await db.query('insert into neon_auth."user" values ($1)', [id(4)]);
    await db.query(
      "insert into profiles(id,display_name,area,accepted_at) values($1,'Test','Kira',now())",
      [id(4)],
    );
    await flag(4, "member", (await own()).profile.public_id);
    assert.equal((await own()).profile.status, "frozen");
    assert.equal(
      (await own()).items.some((i) => i.status === "open"),
      false,
    );
    await assert.rejects(
      run(db, 1, "sw_save_item", {
        p_title: "Radio",
        p_wants: "Book",
        p_area: "Kira",
        p_category: "Other",
        p_condition: "Good",
        p_value: 25000,
      }),
      /paused/,
    );
    assert.deepEqual(await run(db, 1, "sw_my_reports"), []);
    await run(db, 3, "sw_deletion_request");
    assert.ok((await run(db, 3, "sw_dashboard")).profile.deletion_requested_at);
  } finally {
    await db.close();
  }
});
