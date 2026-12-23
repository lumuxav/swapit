import test from "node:test";
import assert from "node:assert/strict";
import { setup, run, id } from "../scripts/fixture.mjs";
test("group admin approves privately, alerts are scoped, only moderators review reports", async () => {
  const db = await setup();
  try {
    const home = (who) => run(db, who, "sw_home");
    const groups = (who) => run(db, who, "sw_groups");
    const action = (who, p_action, p_group, p_user) =>
      run(db, who, "sw_group", {
        p_name: "Kira traders",
        p_action,
        p_group,
        p_user,
      });
    await action(1, "create");
    const g = (await groups(1))[0].id;
    await action(2, "join", g);
    const profile = (await home(2)).profile;
    assert.equal((await groups(3))[0].requests, null);
    assert.equal((await home(3)).alerts.length, 0);
    await assert.rejects(action(3, "approve", g, profile.public_id));
    await action(1, "approve", g, profile.public_id);
    const alert = (await home(2)).alerts[0];
    assert.equal(alert.seen, false);
    await run(db, 2, "sw_read_alerts", { p_through: alert.id });
    assert.equal((await home(2)).alerts[0].seen, true);
    const args = {
      p_term: "",
      p_category: "",
      p_area: "",
      p_offset: 0,
      p_id: id(101),
      p_sort: "new",
    };
    assert.equal((await run(db, 2, "sw_browse", args))[0].shared_group, true);
    assert.equal((await run(db, 0, "sw_browse", args))[0].shared_group, false);
    await assert.rejects(run(db, 1, "sw_moderate", { p_action: "list" }));
    await run(db, 2, "sw_report", {
      p_item: id(101),
      p_reason: "Wrong description",
    });
    await db.query("insert into moderators values($1)", [id(3)]);
    assert.equal((await home(3)).moderator, true);
    assert.equal((await home(2)).moderator, false);
    await assert.rejects(run(db, 0, "sw_moderate", { p_action: "list" }));
    const queue = await run(db, 3, "sw_moderate", { p_action: "list" });
    assert.equal(queue.length, 1);
    assert.deepEqual(
      await run(db, 3, "sw_moderate", {
        p_action: "dismiss",
        p_report: queue[0].id,
      }),
      [],
    );
    const item = {
      p_title: "Clock",
      p_wants: "Ring",
      p_area: "Kira",
      p_category: "Home",
      p_condition: "Good",
      p_value: 20000,
      p_photo: null,
    };
    const p_extra = ["data:image/jpeg;base64,/9j/AA=="];
    await assert.rejects(
      run(db, 1, "sw_save_gallery", {
        ...item,
        p_extra: ["https://invalid.test"],
      }),
    );
    const p_item = await run(db, 1, "sw_save_gallery", { ...item, p_extra });
    assert.deepEqual(await run(db, 0, "sw_gallery", { p_item }), p_extra);
    await run(db, 1, "sw_close", { p_item });
    assert.deepEqual(await run(db, 0, "sw_gallery", { p_item }), []);
  } finally {
    await db.close();
  }
});
