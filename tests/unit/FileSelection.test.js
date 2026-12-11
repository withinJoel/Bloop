import assert from "node:assert/strict";
import test from "node:test";
import {
  droppedFiles,
  pickedFiles,
  relativePath,
  selectFiles,
} from "../../web/src/transfer/FileSelection.js";

test("relative file paths reject traversal, unsafe components and path aliases", () => {
  assert.equal(relativePath("Photos/cafe\u0301.png"), "Photos/café.png");
  for (const input of [
    "../file",
    "root/../file",
    "root/./file",
    "/root/file",
    "c:/file",
    "root\\file",
    "root//file",
    "root/NUL.txt",
    "root/name. ",
    "root/file\u202e",
    "part/".repeat(32) + "file",
    "é".repeat(129),
  ])
    assert.throws(() => relativePath(input), undefined, input);
  const source = new File(["x"], "letter.txt");
  for (const paths of [
    ["Folder/letter.txt", "folder/LETTER.txt"],
    ["Folder/a.txt", "folder/b.txt"],
    ["Folder", "Folder/letter.txt"],
    ["Folder/letter.txt", "Folder"],
    ["e\u0301.txt", "é.txt"],
  ])
    assert.throws(
      () => selectFiles(paths.map((path) => ({ path, source }))),
      /conflicting/,
    );
});

test("the directory picker and paged folder drop preserve nested file paths", async () => {
  const leaf = (name) => ({
    name,
    isFile: true,
    file: (accept) => accept(new File(["x"], name)),
  });
  const folder = (name, batches) => ({
    name,
    isDirectory: true,
    createReader() {
      const entries = [...batches, []];
      return { readEntries: (accept) => accept(entries.shift()) };
    },
  });
  const root = folder("Root", [
    [leaf("one.txt")],
    [folder("Sub", [[leaf("two.txt")]])],
  ]);
  const data = {
    items: [
      { kind: "file", webkitGetAsEntry: () => root, getAsFile: () => null },
    ],
  };
  const paths = (entries) => entries.map(({ path }) => path);
  assert.deepEqual(paths(await droppedFiles(data)), [
    "Root/one.txt",
    "Root/Sub/two.txt",
  ]);
  const picked = Object.assign(new File(["x"], "two.txt"), {
    webkitRelativePath: "Root/Sub/two.txt",
  });
  assert.deepEqual(paths(pickedFiles([picked])), ["Root/Sub/two.txt"]);
  const malformed = {
    items: [
      {
        ...data.items[0],
        webkitGetAsEntry: () => folder("Root", [[leaf("../escape.txt")]]),
      },
    ],
  };
  await assert.rejects(droppedFiles(malformed));
});
