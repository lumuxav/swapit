import { expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { words, translator, translateAlert } from "../lib/luganda";
import { formatPostedDate } from "../lib/format";
import { categories, CONDITION_OPTIONS } from "../lib/types";

const en = translator(false);
const lg = translator(true);

it("preserves numbers, names and group names when translating", () => {
  const group = "Ntinda {group} & Kira";
  expect(translateAlert("Approved for " + group, lg)).toBe(
    "Okkiriziddwa mu " + group,
  );
  expect(translateAlert("New request to join " + group, en)).toBe(
    "New request to join " + group,
  );
  expect(translateAlert("Swap accepted", lg)).toBe(
    "Okusaba okuwanyisiganya kukkiriziddwa",
  );
  expect(
    lg("{name} adds {amount} at handover", {
      name: "Ada {amount}",
      amount: "UGX 40,000",
    }),
  ).toBe("Ada {amount} agattako UGX 40,000 nga muwanyisiganya");
  expect(lg("constructor")).toBe("constructor");
  expect(formatPostedDate(new Date().toISOString(), lg)).toBe("Leero");
});

it("keeps each translation's placeholders and all category/condition labels", () => {
  const slots = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
  for (const [key, copy] of Object.entries(words)) {
    expect(slots(copy), key).toEqual(slots(key));
    expect(copy.trim(), key).not.toBe("");
  }
  for (const key of [...categories, ...CONDITION_OPTIONS])
    expect(Object.hasOwn(words, key), key).toBe(true);
});

it("covers static interface strings and marketplace validation messages", () => {
  const missing = new Set<string>();
  function check(key: string) {
    if (!Object.hasOwn(words, key)) missing.add(key);
  }
  function checkLabel(node?: ts.Expression) {
    if (!node) return;
    if (ts.isStringLiteral(node)) check(node.text);
    if (ts.isConditionalExpression(node)) {
      checkLabel(node.whenTrue);
      checkLabel(node.whenFalse);
    }
  }
  for (const dir of ["app", "components"]) {
    for (const file of readdirSync(dir, {
      recursive: true,
      encoding: "utf8",
    })) {
      if (!file.endsWith(".tsx")) continue;
      const path = join(dir, file);
      const root = ts.createSourceFile(
        path,
        readFileSync(path, "utf8"),
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TSX,
      );
      function visit(node: ts.Node) {
        if (
          ts.isJsxText(node) &&
          ts.isJsxElement(node.parent) &&
          node.parent.openingElement.tagName.getText() === "T"
        ) {
          check(node.getText().trim().replace(/\s+/g, " "));
        }
        if (ts.isCallExpression(node) && node.expression.getText() === "t")
          checkLabel(node.arguments[0]);
        ts.forEachChild(node, visit);
      }
      visit(root);
    }
  }
  for (const file of readdirSync("migrations").filter((f) =>
    f.endsWith(".sql"),
  )) {
    const sql = readFileSync(join("migrations", file), "utf8");
    for (const m of sql.matchAll(/raise exception '([^']+)'/gi)) check(m[1]);
  }
  expect([...missing]).toEqual([]);
});
