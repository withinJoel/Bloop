import { droppedFiles, pickedFiles, selectFiles } from "./FileSelection.js";
import { bytes } from "./TransferPanel.js";
import { showLocalThumbnail } from "./Thumbnails.js";
import { MAX_THUMBNAILS } from "./ShareThumbnails.js";

export function mountFileSelection(root, signal, onChange = () => {}) {
  root.innerHTML = `<fieldset class="share-selection">
    <legend>Files to share</legend>
    <p>Drop files or folders anywhere, or choose them below.</p>
    <div class="connection-actions">
      <button class="secondary" type="button" data-files>Choose files</button>
      <button class="secondary" type="button" data-folder hidden>Choose folder</button>
      <button class="text-button" type="button" data-clear hidden>Clear selection</button>
    </div>
    <input type="file" multiple hidden>
    <input type="file" webkitdirectory multiple hidden>
    <p data-selection-status role="status"></p>
    <ul aria-label="Selected files" hidden></ul>
  </fieldset>`;
  const zone = root.querySelector("fieldset");
  const [fileInput, folderInput] = root.querySelectorAll("input");
  const folderButton = root.querySelector("[data-folder]");
  const clear = root.querySelector("[data-clear]");
  const status = root.querySelector("[data-selection-status]");
  const list = root.querySelector("ul");
  let files = [];
  let selecting = false;

  function render() {
    list.replaceChildren(
      ...files.map(({ path }) => {
        const item = document.createElement("li");
        const label = document.createElement("span");
        label.textContent = path;
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "text-button";
        remove.innerHTML =
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
        remove.setAttribute("aria-label", "Remove " + path);
        remove.title = "Remove";
        remove.onclick = () => {
          files = files.filter((entry) => entry.path !== path);
          render();
          root.querySelector("[data-files]").focus();
        };
        item.append(label, remove);
        return item;
      }),
    );
    // After the rows are in the page, so a finished picture has a home.
    files
      .slice(0, MAX_THUMBNAILS)
      .forEach(
        ({ source }, index) =>
          void showLocalThumbnail(list.children[index], source),
      );
    clear.hidden = list.hidden = !files.length;
    const total = files.reduce((sum, { source }) => sum + source.size, 0);
    status.textContent = files.length
      ? `${files.length} selected · ${bytes(total)}`
      : "";
    if (!signal.aborted) onChange(files);
  }

  async function add(read) {
    if (selecting || signal.aborted) return;
    selecting = true;
    zone.disabled = true;
    status.textContent = "Reading the selection…";
    try {
      const added = await read();
      if (signal.aborted) return;
      if (!added.length) throw new Error("Choose a folder containing files.");
      files = selectFiles([...files, ...added]);
      render();
    } catch (error) {
      if (!signal.aborted)
        status.textContent = error.message || "Couldn’t read the selection.";
    } finally {
      selecting = zone.disabled = false;
    }
  }

  root.querySelector("[data-files]").onclick = () => fileInput.click();
  folderButton.hidden = !("webkitdirectory" in folderInput);
  folderButton.onclick = () => folderInput.click();
  clear.onclick = () => {
    files = [];
    render();
    root.querySelector("[data-files]").focus();
  };
  for (const input of [fileInput, folderInput]) {
    input.onchange = () => {
      if (input.files.length) void add(() => pickedFiles(input.files));
      input.value = "";
    };
  }
  signal.addEventListener(
    "abort",
    () => {
      files = [];
      render();
    },
    { once: true },
  );
  return {
    get files() {
      return files;
    },
    get selecting() {
      return selecting;
    },
    // Call inside the drop event: dropped items can only be read then.
    addDrop(data) {
      void add(() => droppedFiles(data, signal));
    },
  };
}
