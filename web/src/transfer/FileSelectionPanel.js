import { droppedFiles, pickedFiles, selectFiles } from "./FileSelection.js";

export function mountFileSelection(root, signal, onChange = () => {}) {
  root.innerHTML = `<fieldset class="share-selection">
    <legend>Files to share</legend>
    <p>Drop files or folders here, or choose them below.</p>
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
  let dragDepth = 0;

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
    clear.hidden = list.hidden = !files.length;
    status.textContent = files.length ? `${files.length} selected` : "";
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
  function carriesFiles(event) {
    return Array.from(event.dataTransfer.types).includes("Files");
  }
  zone.ondragenter = (event) => {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    dragDepth++;
    zone.dataset.dragging = "";
  };
  zone.ondragover = (event) => {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  };
  zone.ondragleave = () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (!dragDepth) delete zone.dataset.dragging;
  };
  zone.ondrop = (event) => {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    dragDepth = 0;
    delete zone.dataset.dragging;
    void add(() => droppedFiles(event.dataTransfer, signal));
  };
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
  };
}
