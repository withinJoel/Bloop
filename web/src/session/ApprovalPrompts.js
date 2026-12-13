import "./ApprovalPrompts.css";

// Material icons (Apache 2.0), filled, drawn with currentColor.
const ICONS = {
  file: "M6 2c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V8l-6-6H6zm7 7V3.5L18.5 9H13z",
  person:
    "M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z",
};

// The sender chooses the picture, so its description stays generic.
const PREVIEW_ALT = {
  image: "Image preview from the sender",
  video: "Video frame preview from the sender",
  pdf: "First page preview from the sender",
};

let promptCount = 0;

function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

/**
 * Decision prompts: a centred pill near the top of the screen, like the
 * "someone wants to join" notice in a video call. Each prompt has a main
 * Allow / Don’t allow pair and an optional "More options" area below it.
 * The stack lives in the top layer, so no panel can cover it.
 */
export function mountApprovalPrompts(
  root,
  { signal, restoreFocus = () => {} },
) {
  const stack = document.createElement("div");
  stack.className = "prompt-stack";
  stack.setAttribute("role", "region");
  stack.setAttribute("aria-label", "Requests waiting for a decision");
  const announcer = document.createElement("p");
  announcer.className = "visually-hidden";
  announcer.setAttribute("role", "status");
  const popoverSupported = typeof stack.showPopover === "function";
  if (popoverSupported) stack.setAttribute("popover", "manual");
  else stack.hidden = true;
  // First in the document, so keyboard users reach it before the rest of the page.
  root.prepend(stack, announcer);

  const prompts = new Set();

  function sync() {
    const any = prompts.size > 0;
    if (!popoverSupported) {
      stack.hidden = !any;
      return;
    }
    const open = stack.matches(":popover-open");
    if (any && !open) stack.showPopover();
    else if (!any && open) stack.hidePopover();
  }

  function announce(text) {
    announcer.textContent = "";
    setTimeout(() => {
      if (!signal.aborted) announcer.textContent = text;
    }, 50);
  }

  function show(config) {
    if (signal.aborted) return undefined;
    const id = `prompt-${++promptCount}`;
    const pill = document.createElement("section");
    pill.className = "prompt-pill";
    pill.dataset.kind = config.kind;
    pill.setAttribute("role", "group");
    pill.setAttribute("aria-labelledby", `${id}-title ${id}-detail`);
    pill.innerHTML = `<div class="prompt-main">
      <span class="prompt-icon" aria-hidden="true"></span>
      <div class="prompt-text">
        <p class="prompt-title" id="${id}-title"><bdi class="prompt-name"></bdi> <span class="prompt-message"></span></p>
        <p class="prompt-detail" id="${id}-detail"></p>
      </div>
    </div>
    <figure class="prompt-preview" hidden>
      <img alt="" decoding="async">
      <figcaption>Preview from the sender. It may not match the file.</figcaption>
    </figure>
    <div class="prompt-actions">
      <button type="button" class="prompt-more" aria-expanded="false" aria-controls="${id}-options" hidden>More options<span class="prompt-chevron" aria-hidden="true"></span></button>
      <button type="button" class="prompt-deny"></button>
      <button type="button" class="primary prompt-allow"></button>
    </div>
    <div class="prompt-options slide" id="${id}-options" inert><div></div></div>`;

    const icon = pill.querySelector(".prompt-icon");
    if (config.iconUrl) {
      const image = new Image();
      image.alt = "";
      image.src = config.iconUrl;
      icon.append(image);
    } else
      icon.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[config.icon] ?? ICONS.person}"/></svg>`;

    const name = pill.querySelector(".prompt-name");
    const message = pill.querySelector(".prompt-message");
    const detail = pill.querySelector(".prompt-detail");
    const more = pill.querySelector(".prompt-more");
    const deny = pill.querySelector(".prompt-deny");
    const allow = pill.querySelector(".prompt-allow");
    const options = pill.querySelector(".prompt-options");
    const previewBox = pill.querySelector(".prompt-preview");
    const previewImage = previewBox.querySelector("img");
    let previewShown;
    let previewUrl;

    // Names and file names come from other devices, so they are only ever text.
    setText(name, config.name);
    setText(message, config.message);
    setText(detail, config.detail ?? "");
    detail.title = config.detail ?? "";
    setText(deny, config.denyLabel);
    setText(allow, config.allowLabel);
    if (config.denyAriaLabel)
      deny.setAttribute("aria-label", config.denyAriaLabel);
    if (config.allowAriaLabel)
      allow.setAttribute("aria-label", config.allowAriaLabel);

    if (config.options) {
      options.firstElementChild.append(config.options);
      more.hidden = false;
      more.onclick = () => {
        const open = !options.hasAttribute("data-open");
        options.toggleAttribute("data-open", open);
        options.inert = !open;
        more.setAttribute("aria-expanded", String(open));
      };
    }
    allow.onclick = () => config.onAllow?.();
    deny.onclick = () => config.onDeny?.();

    // The picture comes from the other device, so it is only ever an image
    // from a Blob URL. The URL is released when the prompt goes away.
    function revokePreview() {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      previewUrl = undefined;
    }
    function showPreview(preview) {
      if (!preview?.blob || preview === previewShown) return;
      revokePreview();
      previewShown = preview;
      previewUrl = URL.createObjectURL(preview.blob);
      previewImage.src = previewUrl;
      previewImage.width = preview.width;
      previewImage.height = preview.height;
      previewImage.alt = PREVIEW_ALT[preview.kind] ?? "Preview from the sender";
      previewBox.hidden = false;
    }
    showPreview(config.preview);

    const handle = {
      update(next) {
        if (next.name !== undefined) setText(name, next.name);
        if (next.preview !== undefined) showPreview(next.preview);
        if (next.detail !== undefined) {
          setText(detail, next.detail);
          detail.title = next.detail;
        }
      },
      setBusy(busy) {
        allow.disabled = deny.disabled = busy;
      },
      revoke: revokePreview,
      remove() {
        if (!prompts.delete(handle)) return;
        revokePreview();
        const hadFocus = pill.contains(document.activeElement);
        pill.remove();
        sync();
        if (hadFocus) restoreFocus();
      },
    };
    prompts.add(handle);
    stack.append(pill);
    sync();
    announce(
      [config.name, config.message, config.detail].filter(Boolean).join(" "),
    );
    return handle;
  }

  signal.addEventListener(
    "abort",
    () => {
      for (const handle of prompts) handle.revoke();
      prompts.clear();
      if (popoverSupported && stack.matches(":popover-open"))
        stack.hidePopover();
      stack.remove();
      announcer.remove();
    },
    { once: true },
  );

  return { show };
}
