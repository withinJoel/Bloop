import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { comparison } from "../../web/src/HelpComparison.js";

test("README and Help show the same apps, features and support marks", async () => {
  const readme = await readFile(
    new URL("../../README.md", import.meta.url),
    "utf8",
  );
  const lines = readme.split(/\r?\n/);
  const start = lines.findIndex((line) =>
    line.startsWith("| Feature | Bloop |"),
  );
  assert.ok(start >= 0, "Missing README comparison table");
  const cells = (line) =>
    line
      .split("|")
      .slice(1, -1)
      .map((cell) => cell.trim());
  assert.deepEqual(cells(lines[start]), ["Feature", ...comparison.apps]);
  const end = lines.indexOf("", start);
  assert.deepEqual(
    lines.slice(start + 2, end).map(cells),
    comparison.rows.map(([feature, marks]) => [feature, ...marks]),
  );
});
