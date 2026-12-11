import { fileName, requireValue } from "./FileFrame.js";

export const MAX_FILES = 1000;
export const MAX_CATALOG_BYTES = 1024 * 1024;
const MAX_ENTRIES = MAX_FILES * 2;
const MAX_PATH_BYTES = 1024;
const MAX_DEPTH = 32;
const encoder = new TextEncoder();

export function catalogEntryBytes(path, size) {
  return encoder.encode(JSON.stringify({ path, size })).length + 1;
}

export function relativePath(value) {
  requireValue(typeof value === "string", "Invalid relative file path.");
  const parts = value.split("/");
  requireValue(parts.length <= MAX_DEPTH, "Folder nesting is too deep.");
  const path = parts.map(fileName).join("/");
  requireValue(
    encoder.encode(path).length <= MAX_PATH_BYTES,
    "File path is too long.",
  );
  return path;
}

export class PathSet {
  #files = new Set();
  #folders = new Map();

  add(value) {
    const path = relativePath(value);
    const parts = path.split("/");
    const key = path.toLowerCase();
    requireValue(
      !this.#files.has(key) && !this.#folders.has(key),
      "The selection has conflicting file paths.",
    );
    const parents = [];
    for (let depth = 1; depth < parts.length; depth++) {
      const folder = parts.slice(0, depth).join("/");
      const folderKey = folder.toLowerCase();
      requireValue(
        !this.#files.has(folderKey) &&
          (!this.#folders.has(folderKey) ||
            this.#folders.get(folderKey) === folder),
        "The selection has conflicting file paths.",
      );
      parents.push([folderKey, folder]);
    }
    for (const [folderKey, folder] of parents)
      this.#folders.set(folderKey, folder);
    this.#files.add(key);
    return path;
  }
}

export function selectFiles(files) {
  requireValue(files.length <= MAX_FILES, "Choose up to 1,000 files.");
  const paths = new PathSet();
  let bytes = 2;
  return Array.from(files, ({ source, path }) => {
    const normalized = paths.add(path);
    bytes += catalogEntryBytes(normalized, source.size);
    requireValue(
      bytes <= MAX_CATALOG_BYTES,
      "Choose fewer files or shorter paths.",
    );
    return { source, path: normalized };
  });
}

export function pickedFiles(files) {
  requireValue(files.length <= MAX_FILES, "Choose up to 1,000 files.");
  return selectFiles(
    Array.from(files, (source) => ({
      source,
      path: source.webkitRelativePath || source.name,
    })),
  );
}

export async function droppedFiles(data, signal) {
  requireValue(
    (data.items?.length ?? 0) <= MAX_ENTRIES,
    "This drop contains too many items.",
  );
  const roots = Array.from(data.items ?? [])
    .filter((item) => item.kind === "file")
    .map((item) => ({
      entry: item.webkitGetAsEntry?.(),
      source: item.getAsFile(),
    }));
  if (!roots.some(({ entry }) => entry)) return pickedFiles(data.files);
  const files = [];
  let entries = 0;
  async function walk(entry, parent = "") {
    signal?.throwIfAborted();
    requireValue(
      ++entries <= MAX_ENTRIES,
      "This drop contains too many folder entries.",
    );
    const path = relativePath(parent + fileName(entry.name));
    if (entry.isDirectory) {
      const reader = entry.createReader();
      for (;;) {
        signal?.throwIfAborted();
        const children = await new Promise((resolve, reject) =>
          reader.readEntries(resolve, reject),
        );
        if (!children.length) return;
        for (const child of children) await walk(child, path + "/");
      }
    }
    requireValue(entry.isFile, "Couldn’t read this drop.");
    add(
      await new Promise((resolve, reject) => entry.file(resolve, reject)),
      path,
    );
  }
  function add(source, path) {
    signal?.throwIfAborted();
    requireValue(
      source && files.length < MAX_FILES,
      "Choose up to 1,000 readable files.",
    );
    files.push({ source, path });
  }
  for (const { entry, source } of roots) {
    if (entry) await walk(entry);
    else add(source, source?.name);
  }
  return selectFiles(files);
}
