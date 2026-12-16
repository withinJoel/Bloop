import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { posix } from "node:path";

// Use Git's exact casing, even on Windows. Never follow a path outside the index.
const files = new Set(
  execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
    .split("\0")
    .filter(Boolean),
);
const pages = new Map();
const folders = new Set();
for (const file of files) {
  for (let dir = posix.dirname(file); dir !== "."; dir = posix.dirname(dir)) {
    folders.add(dir);
  }
  if (!file.endsWith(".md")) continue;
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  const headings = new Set();
  let fenced = false;
  const links = [];
  for (const [index, line] of lines.entries()) {
    if (/^\s*```/.test(line)) fenced = !fenced;
    if (fenced) continue;
    const heading = line.match(/^#{1,6}\s+(.+)/);
    if (heading) {
      const slug = heading[1]
        .trim()
        .toLowerCase()
        .replace(/[^\p{L}\p{N} _-]/gu, "")
        .replaceAll(" ", "-");
      let id = slug;
      for (let i = 1; headings.has(id); i++) id = `${slug}-${i}`;
      headings.add(id);
    }
    for (const match of line.matchAll(/\]\(([^)]+)\)/g)) {
      if (!/^(?:[a-z]+:|\/\/)/i.test(match[1])) {
        links.push({ line: index + 1, href: match[1] });
      }
    }
  }
  pages.set(file, { headings, links });
}

function checkLink(file, href) {
  const [target, fragment] = href.split("#");
  const path = target
    ? posix.join(posix.dirname(file), decodeURIComponent(target))
    : file;
  if (folders.has(path.replace(/\/$/, ""))) return true;
  if (!files.has(path)) return false;
  if (!fragment || !pages.has(path)) return true;
  return pages.get(path).headings.has(decodeURIComponent(fragment));
}

let count = 0;
for (const [file, { links }] of pages) {
  for (const { line, href } of links) {
    count++;
    if (checkLink(file, href)) continue;
    console.error(`${file}:${line} — unresolved local link: ${href}`);
    process.exitCode = 1;
  }
}
console.log(`Checked ${count} local links in ${pages.size} Markdown files.`);
