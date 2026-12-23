import test from "node:test";
import assert from "node:assert/strict";
import { setup, run, id } from "../scripts/fixture.mjs";
test("chains lock three listings, invalidate competitors and require all three confirmations", async () => {
  const db = await setup();
  try {
    const list = (who) => run(db, who, "sw_chains");
    const start = () =>
      run(db, 1, "sw_chain_start", {
        p_first: id(101),
        p_second: id(102),
        p_third: id(103),
        p_place: "Main gate",
      });
    assert.equal((await run(db, 1, "sw_catalog", {})).length, 9);
    await assert.rejects(list(0));
    await assert.rejects(
      run(db, 1, "sw_chain_start", {
        p_first: id(101),
        p_second: id(102),
        p_third: id(105),
        p_place: "Main gate",
      }),
    );
    const p_chain = await start();
    await db.query("insert into moderators(member) values($1)", [id(3)]);
    await run(db, 3, "sw_manage", {
      p_subject: id(101),
      p_action: "approve",
      p_reason: "Reviewed this item",
    });
    assert.equal((await list(1))[0].status, "pending");
    const act = (who, p_action, p_code) =>
      run(db, who, "sw_chain_act", { p_chain, p_action, p_code });
    await assert.rejects(start());
    await assert.rejects(act(1, "accept"));
    await act(2, "accept");
    assert.equal((await list(1))[0].status, "pending");
    await act(3, "accept");
    const c = (await list(1))[0];
    assert.equal(c.legs[0].receive, "MacBook Air M1");
    assert.match(c.code, /^\d{6}$/);
    assert.equal((await run(db, 1, "sw_catalog", {})).length, 6);
    await assert.rejects(act(2, "confirm", "bad"));
    await act(1, "confirm", c.code);
    await assert.rejects(act(1, "confirm", c.code));
    await assert.rejects(act(2, "cancel"));
    await act(3, "confirm", c.code);
    assert.equal((await list(2))[0].status, "accepted");
    await act(2, "confirm", c.code);
    assert.equal((await list(3))[0].status, "completed");
    for (const who of [1, 2, 3])
      assert.equal(
        (await run(db, who, "sw_dashboard")).profile.completed_swaps,
        4,
      );
  } finally {
    await db.close();
  }
});
