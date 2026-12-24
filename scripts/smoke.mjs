// Run against a fresh, isolated preview build. Never touches real member data.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
});
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
page.setDefaultTimeout(15000);
const errors = [];
page.on("pageerror", (err) => errors.push(err.message));
page.on("dialog", (d) => d.accept());
page.on("console", (msg) => {
  if (msg.type() === "error") console.log(msg.text().slice(0, 160));
});
const button = (name) => page.getByRole("button", { name, exact: true });
const link = (name) => page.getByRole("link", { name, exact: true });
const see = async (text) =>
  page.getByText(text, { exact: true }).first().waitFor();
const change = async (label) => {
  await page.getByLabel("Demo member").selectOption({ label });
  await page.waitForURL("**/");
  await page.locator(".card").first().waitFor();
  await page.getByRole("navigation").getByText("My swaps").click();
};
try {
  await page.goto("http://127.0.0.1:3100/");
  await page.getByText(/Sample listings only/).waitFor({ timeout: 3000 });
  await page.locator(".card").first().waitFor({ timeout: 30000 });
  await page.locator('.brand img[alt="SwapIt"]').evaluate((img) => img.decode());
  assert.equal(await page.locator(".card").count(), 9);
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 950 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "horizontal page overflow at " + width,
    );
  }
  await page.setViewportSize({ width: 390, height: 844 });
  // Only the sample moderator should see the toolbar or the report queue.
  assert.equal(await link("Admin dashboard").count(), 0);
  await page.goto("http://127.0.0.1:3100/admin");
  await see("Moderator access required.");
  await link("Explore").click();
  await page.getByText("MacBook Air M1", { exact: true }).first().click();
  await page.getByText("Report listing", { exact: true }).click();
  await page.getByLabel("Reason").fill("Description needs checking");
  await button("Send report").click();
  await see("Report submitted for review.");
  await change("Ruth");
  await see("Administrator");
  await link("Admin dashboard").click();
  await see("Description needs checking");
  await page
    .locator(".opsStats")
    .getByText(/Registered users/)
    .waitFor();
  await button("Trading rules").click();
  await button("Save trading rules").waitFor();
  await button("Accounts").click();
  await button("Suspend account").first().waitFor();
  await button("Inventory").click();
  await page.getByText("Inspect listing", { exact: true }).first().click();
  await page.locator(".inspect").first().waitFor({ state: "attached" });
  await button("Reports").click();
  await button("Disputes 0").click();
  await see("No reports in this category");
  await button("Listings 1").click();
  await button("Dismiss").click();
  await see("No open reports");
  await link("Ruth").click();
  await page
    .locator("main")
    .getByRole("link", { name: "Admin dashboard" })
    .click();
  await see("No open reports");
  await link("Back to marketplace").click();
  await change("Amina");
  await link("Amina").waitFor();
  assert.equal(await link("Admin dashboard").count(), 0);
  await link("Explore").click();
  console.log("Moderator-only toolbar, report review and role change passed");
  await button("Luganda").first().click();
  await see("Ebituukana");
  await link("Amina").click();
  await see("Ebinkwatako");
  await page.locator("main a[href='/privacy']").first().click();
  await see("Ebisigala nga bya kyama");
  await page.reload();
  await see("Okutereka n’okusazaamu ebikukwatako");
  await link("Teekako ekintu").click();
  await page
    .locator("select[name=category]")
    .selectOption({ label: "Amasimu" });
  await page.locator("input[name=title]").fill("Essimu ya Amina");
  await button("English").first().click();
  await see("Post an item");
  assert.equal(
    await page.locator("select[name=category]").inputValue(),
    "Phones",
  );
  assert.equal(
    await page.locator("input[name=title]").inputValue(),
    "Essimu ya Amina",
  );
  console.log(
    "Luganda privacy, saved preference and translated form values passed",
  );
  await link("Matches").click();
  await see("Direct swap");
  await page
    .getByLabel("What you have")
    .selectOption({ label: "Wireless headphones" });
  await see("3-way swap");
  await page
    .getByLabel("Suggested public meeting spot")
    .first()
    .fill("Busy mall entrance");
  await button("Propose 3-way swap").first().click();
  await page.waitForURL("**/swaps");
  await see("3-way swap");
  await change("Joel");
  await button("Accept 3-way swap").click();
  await page.getByText(/2 of 3 agreed/).waitFor();
  await button("Luganda").click();
  await page.getByText(/Abakkirizza bali 2 ku 3/).waitFor();
  await button("English").click();
  await change("Ruth");
  await button("Accept 3-way swap").click();
  await page.getByText(/0 of 3 confirmed/).waitFor();
  for (const member of ["Ruth", "Joel", "Amina"]) {
    if (member !== "Ruth") await change(member);
    await page
      .getByLabel("Enter the six-digit swap code")
      .fill(await page.getByTestId("swap-code").innerText());
    await button("Confirm handover").click();
    await button("Confirm handover").waitFor({ state: "detached" });
  }
  await see("No active proposals");
  console.log("Language switch and full three-way cycle passed");
  await link("Amina").click();
  await link("View public profile").click();
  await page
    .getByText(/Completed swaps/)
    .first()
    .waitFor();
  await link("Edit profile").click();
  await link("Groups").click();
  await page.getByText("+ Create a group", { exact: true }).click();
  await page.getByLabel("Group name").fill("Demo traders");
  await button("Create group").click();
  await see("Demo traders");
  await change("Joel");
  await link("Joel").click();
  await link("Groups").click();
  await button("Request to join").click();
  await see("Waiting for approval");
  await change("Amina");
  await link("Alerts").click();
  await page.getByText("New request to join Demo traders").click();
  await button("Approve").click();
  await see("2 members");
  console.log("Public profile, group request, alert and approval passed");
  await link("Amina").click();
  await page.getByText("Preview future plans").click();
  await see("Free");
  await page
    .getByLabel("Feedback for the SwapIt team")
    .fill("Please add more categories");
  await button("Send feedback").click();
  await see("Thanks for helping us improve SwapIt.");
  const [profilePicker] = await Promise.all([
    page.waitForEvent("filechooser"),
    button("Add profile photo").click(),
  ]);
  await profilePicker.setFiles("public/examples.webp");
  await button("Remove photo").waitFor();
  await button("Remove photo").click();
  await button("Add profile photo").waitFor();
  await page.getByLabel("Public name").fill("Amina Demo");
  await button("Save profile").click();
  await see("Profile saved.");
  await link("Explore").click();
  await page.getByLabel("Filter by area").fill("Kira");
  await see("Search results");
  await page.locator(".card").first().waitFor();
  assert.equal(await page.locator(".card").count(), 1);
  await button("Reset").click();
  await button("Computers").click();
  await see("MacBook Air M1");
  await button("Save listing").first().click();
  await link("Saved").click();
  await see("MacBook Air M1");
  await page.getByText("MacBook Air M1", { exact: true }).first().click();
  await page
    .getByLabel("Suggested public meeting spot")
    .fill("Acacia Mall entrance");
  await button("Send proposal").click();
  await see("Awaiting a reply");
  console.log("Search category, saved item, detail and offer passed");
  await change("Joel");
  for (const [next, amount] of [
    ["Amina", "5000"],
    ["Joel", "2000"],
  ]) {
    await page.getByText("Make a counteroffer", { exact: true }).click();
    await page.locator(".counter input[name=amount]").fill(amount);
    await button("Send counteroffer").click();
    await see("Awaiting a reply");
    await change(next);
    await see("Counteroffer");
  }
  console.log("Two rounds of counteroffers passed");
  await button("Accept").click();
  await see("Private messages");
  await page.getByPlaceholder("Write a message").fill("Meet at noon?");
  await button("Send message").click();
  await see("Meet at noon?");
  await page
    .getByLabel("Enter the six-digit swap code")
    .fill(await page.getByTestId("swap-code").innerText());
  await button("Confirm handover").click();
  await see("Waiting for Amina Demo to confirm the exchange.");
  await change("Amina");
  await see("Meet at noon?");
  await page
    .getByLabel("Enter the six-digit swap code")
    .fill(await page.getByTestId("swap-code").innerText());
  await button("Confirm handover").click();
  await see("No active proposals");
  await button("History").click();
  await button("Rate 5 stars").click();
  await page.getByLabel("Public review (optional)").fill("Quick and fair.");
  await button("Publish rating").click();
  await see("You rated this swap 5/5.");
  console.log("Reservation, chat, handover by both parties and rating passed");
  await link("Post item").click();
  await page.getByLabel("What do you have?").fill("Test radio");
  await page.getByLabel("What do you want in return?").fill("A desk");
  await page.locator("select[name=category]").selectOption("Electronics");
  await page.locator("input[name=value]").fill("20,000");
  const choose = async (name, files) => {
    const [picker] = await Promise.all([
      page.waitForEvent("filechooser"),
      button(name).click(),
    ]);
    await picker.setFiles(files);
  };
  const sample = "public/examples.webp";
  await choose("Add photos", {
    name: "broken.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from("invalid"),
  });
  await page.locator(".upload [role=alert]").waitFor();
  await button("Publish listing").click();
  assert.equal(await page.locator(".upload:focus").count(), 1);
  await button("Continue without a photo").click();
  await button("Publish listing").click();
  await link("Add photos").waitFor();
  const edit = await link("Add photos").getAttribute("href");
  const radio = page.locator(".card").filter({ hasText: "Test radio" });
  await change("Joel");
  await link("Explore").click();
  await radio.waitFor();
  assert.equal(await radio.locator(".addPhotos").count(), 0);
  await radio.getByText("Test radio").click();
  await see("Report listing");
  assert.equal(await link("Add photos").count(), 0);
  await change("Amina");
  const own = page.locator(".listing").filter({ hasText: "Test radio" });
  await own.locator(".addPhotos").waitFor();
  assert.equal(await own.locator(".addPhotos").getAttribute("href"), edit);
  await link("Explore").click();
  await radio.getByRole("link", { name: "Add photos" }).click();
  await page.waitForURL("**" + edit);
  await choose("Add photos", [sample, sample]);
  await see("2 of 4 photos");
  await choose("Add more photos", [sample, sample, sample]);
  await see("Choose up to four photos in total.");
  await button("Keep current photos").click();
  await choose("Add more photos", [sample, sample]);
  await see("4 of 4 photos");
  await button("Remove photo 4").click();
  await button("Remove photo 3").click();
  await choose("Replace photo", sample);
  await button("Save changes").click();
  await button("Photo 2").click();
  await button("View full screen").click();
  await see("2 / 2");
  await button("Next").click();
  await see("1 / 2");
  await page.keyboard.press("Escape");
  await see("Test radio");
  await page.reload();
  await page.locator(".visual.large img.photo").waitFor();
  assert.ok(
    await page
      .locator(".visual.large img.photo")
      .evaluate((img) => img.naturalWidth > 0),
  );
  assert.equal(await link("Add photos").count(), 0);
  await link("Edit listing").click();
  await page.getByLabel("What do you have?").fill("Radio with batteries");
  assert.equal(await page.locator("input[name=value]").inputValue(), "20000");
  await button("Remove photo 2").waitFor();
  await button("Save changes").click();
  await see("Radio with batteries");
  await link("Manage offers").click();
  await page
    .locator(".listing")
    .filter({ hasText: "Radio with batteries" })
    .getByText("Close")
    .click();
  await page.getByText("Radio with batteries").waitFor({ state: "detached" });
  console.log("Photo compression, publishing, editing and closing passed");
  assert.deepEqual(errors, []);
} catch (e) {
  console.log(errors, (await page.locator("body").innerText()).slice(0, 1100));
  throw e;
} finally {
  await browser.close();
}
