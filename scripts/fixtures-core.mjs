export const id = (n) =>
  "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
export async function seed(db, migrations) {
  await db.exec(`
 create role authenticated; create role anonymous;
 create schema neon_auth; create table neon_auth."user"(id uuid primary key);
 create schema auth;
 create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('swap.member',true),'')::uuid $$;
 grant usage on schema auth to authenticated,anonymous;
 `);
  for (const sql of migrations) await db.exec(sql);
  for (const [i, name] of ["Amina", "Joel", "Ruth"].entries()) {
    await db.query('insert into neon_auth."user" values ($1)', [id(i + 1)]);
    await db.query(
      "insert into profiles(id,display_name,area,accepted_at) values ($1,$2,$3,now())",
      [id(i + 1), name, ["Ntinda", "Kira", "Busega"][i]],
    );
  }
  const items = [
    [
      "iPhone 13 Pro · 128 GB",
      "MacBook Air or a laptop",
      "Phones",
      "Ntinda",
      1450000,
      "Like new",
      "Sierra blue, 88% battery health. Comes with a cable and protective case.",
    ],
    [
      "MacBook Air M1",
      "iPhone 13 Pro",
      "Computers",
      "Kira",
      1600000,
      "Good",
      "8 GB memory and 256 GB SSD. Includes the original charger.",
    ],
    [
      "Green & white sneakers",
      "Leather handbag",
      "Fashion",
      "Makindye",
      140000,
      "New",
      "EU size 42, unworn. Looking for a brown leather bag.",
    ],
    [
      "Mirrorless camera",
      "Game console",
      "Electronics",
      "Bugolobi",
      1150000,
      "Good",
      "With kit lens, strap and an extra battery.",
    ],
    [
      "Wireless headphones",
      "City bicycle",
      "Electronics",
      "Mengo",
      320000,
      "Like new",
      "Black over-ear headphones with a travel case.",
    ],
    [
      "Mustard two-seater sofa",
      "Wireless headphones",
      "Home",
      "Najjera",
      630000,
      "Good",
      "Compact sofa, approximately 1.5 metres wide.",
    ],
    [
      "City bicycle",
      "Two-seater sofa",
      "Sports",
      "Kampala",
      370000,
      "Good",
      "Recently serviced. Comfortable commuter bicycle.",
    ],
    [
      "Leather handbag",
      "Sneakers size 42",
      "Fashion",
      "Busega",
      150000,
      "Like new",
      "Brown bag with a zipped inside pocket.",
    ],
    [
      "PlayStation 5",
      "Mirrorless camera",
      "Electronics",
      "Nakawa",
      1200000,
      "Good",
      "Includes a controller and HDMI cable.",
    ],
  ];
  for (const [i, row] of items.entries())
    await db.query(
      "insert into items(id,owner_id,title,wants,category,area,est_value_ugx,condition,description,created_at) values($1,$2,$3,$4,$5,$6,$7,$8,$9,now()-$10*interval '1 hour')",
      [id(i + 101), id([1, 2, 3, 2, 1, 3, 2, 1, 3][i]), ...row, i + 1],
    );
  await db.exec("update public.profiles set completed_swaps=3");
  return db;
}
const actions = {
  sw_avatar: ["photo"],
  sw_feedback: ["text"],
  sw_live: ["swap", "typing"],
  sw_counter: ["swap", "place", "note", "amount", "payer"],
  sw_operations: ["query", "offset"],
  sw_inspect: ["item"],
  sw_manage: ["action", "subject", "reason", "cap", "verified", "screen"],
  sw_dashboard: [],
  sw_home: [],
  sw_groups: [],
  sw_group: ["action", "group", "user", "name", "description"],
  sw_read_alerts: ["through"],
  sw_moderate: ["report", "action"],
  sw_service_member: [],
  sw_gallery: ["item"],
  sw_save_gallery: [
    "id",
    "title",
    "wants",
    "area",
    "description",
    "category",
    "condition",
    "value",
    "photo",
    "extra",
  ],
  sw_deletion_request: [],
  sw_my_reports: [],
  sw_flag: ["kind", "subject", "reason", "member"],
  sw_catalog: ["after"],
  sw_chain_start: ["first", "second", "third", "place"],
  sw_chain_act: ["chain", "action", "code"],
  sw_chains: [],
  sw_decide: ["swap", "action", "code"],
  sw_propose: ["offer", "want", "place", "note", "amount", "payer"],
  sw_share: ["enabled"],
  get_counterpart_contact: ["swap"],
  sw_member: ["id", "offset"],
  sw_review: ["swap", "stars", "comment"],
  sw_sitemap: [],
  sw_browse: ["term", "area", "category", "offset", "id", "ids", "sort"],
  sw_save_item: [
    "id",
    "title",
    "wants",
    "area",
    "description",
    "category",
    "condition",
    "value",
    "photo",
  ],
  sw_close: ["item"],
  sw_act: ["swap", "action"],
  sw_offer: ["offer", "want", "place", "note"],
  sw_publish_profile: ["name", "area", "phone", "agreed"],
  sw_message: ["swap", "text"],
  sw_report: ["item", "reason"],
  sw_rate: ["swap", "stars"],
};
export async function run(db, who, fn, args = {}) {
  if (!Object.hasOwn(actions, fn) || ![0, 1, 2, 3, 4].includes(who))
    throw new Error("Unknown action");
  const params = actions[fn].map((k) => args["p_" + k] ?? null);
  return db.transaction(async (tx) => {
    await tx.query("select set_config('swap.member',$1,true)", [
      who ? id(who) : "",
    ]);
    await tx.exec(
      who ? "set local role authenticated" : "set local role anonymous",
    );
    return (
      await tx.query(
        "select public." +
          fn +
          "(" +
          params.map((_, i) => "$" + (i + 1)).join(",") +
          ") as data",
        params,
      )
    ).rows[0].data;
  });
}
