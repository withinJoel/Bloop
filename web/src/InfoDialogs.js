import janeUrl from "./Mascot.png";
import { attachScene } from "./HelpScenes.js";
import { helpTopics } from "./HelpTopics.js";
import { version } from "./Version.json";
import "./InfoDialogs.css";

// The version is the same one the profile shows: Version.json, which the
// Version workflow bumps on every push to main.
const PORTFOLIO_URL = "https://joeljolly.vercel.app";
const TAGLINE = "Made with too much love and one very small cloud named Jane.";
const CLOSE_ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>';

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function createDialog(id, title, closeLabel) {
  const dialog = make("dialog", "info-dialog");
  dialog.id = id;
  dialog.setAttribute("aria-labelledby", `${id}-title`);
  const handle = make("div", "sheet-handle");
  handle.setAttribute("aria-hidden", "true");
  const heading = make("div", "profile-heading");
  const titleNode = make("h2", "", title);
  titleNode.id = `${id}-title`;
  const close = make("button", "icon-button");
  close.type = "button";
  close.setAttribute("aria-label", closeLabel);
  close.innerHTML = CLOSE_ICON;
  close.addEventListener("click", () => dialog.close());
  heading.append(titleNode, close);
  const body = make("div", "info-body");
  dialog.append(handle, heading, body);
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  document.body.append(dialog);
  return { dialog, body };
}

function accordion(items) {
  const list = make("div", "help-list");
  for (const [question, answer, scene, alternatives] of items) {
    const details = make("details");
    details.append(make("summary", "", question));
    for (const paragraph of answer.split("\n\n"))
      details.append(make("p", "", paragraph));
    if (alternatives) {
      const choices = make("ul", "help-alternatives");
      for (const [name, description] of alternatives) {
        const item = make("li");
        item.append(make("strong", "", name), " · ", description);
        choices.append(item);
      }
      details.append(make("h4", "", "What other tools offer"), choices);
    }
    attachScene(details, scene);
    list.append(details);
  }
  return list;
}

function buildHelp() {
  const { dialog, body } = createDialog("help-dialog", "Help", "Close help");
  const search = make("input", "help-search");
  search.type = "search";
  search.placeholder = "Search all FAQs";
  search.setAttribute("aria-label", search.placeholder);
  const topics = make("nav", "help-topics");
  topics.setAttribute("aria-label", "Help topics");
  const picker = make("select", "help-picker");
  picker.setAttribute("aria-label", "Choose a topic");
  const content = make("div", "help-content");
  const status = make("div", "help-status");
  status.setAttribute("role", "status");
  const empty = make("div", "help-empty");
  const jane = make("img");
  jane.src = janeUrl;
  jane.alt = "";
  jane.width = 88;
  jane.height = 88;
  const reset = make("button", "secondary", "Clear search");
  reset.type = "button";
  reset.onclick = () => {
    search.value = "";
    refresh();
    search.focus();
  };
  empty.append(
    jane,
    make(
      "p",
      "",
      "I even looked under the sofa. Try “link”, “camera” or “download”.",
    ),
    reset,
  );
  const next = make("button", "secondary help-next");
  next.type = "button";
  let current = 0;

  const sections = helpTopics.map(({ title, intro, items }, index) => {
    const number = String(index + 1).padStart(2, "0");
    const button = make("button");
    button.type = "button";
    button.append(make("span", "", number), title);
    button.onclick = () => choose(index);
    topics.append(button);
    picker.append(new Option(number + "  " + title, String(index)));
    const section = make("section", "help-section");
    const heading = make("h3", "", title);
    heading.tabIndex = -1;
    const list = accordion(items);
    section.append(
      make("div", "help-step", `Topic ${index + 1} of ${helpTopics.length}`),
      heading,
      make("p", "info-intro", intro),
      list,
    );
    const answers = items.map(
      ([question, answer, , alternatives = []], position) => ({
        node: list.children[position],
        text: normalize(
          [title, question, answer, ...alternatives.flat()].join(" "),
        ),
      }),
    );
    return { section, heading, button, answers };
  });

  function normalize(text) {
    return text.toLowerCase().replace(/[’']/g, "").trim();
  }

  function refresh() {
    const query = normalize(search.value);
    const words = query.split(/\s+/);
    let count = 0;
    sections.forEach(({ section, button, answers }, index) => {
      const active = current === index;
      if (active && !query) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
      let matches = 0;
      for (const { node, text } of answers) {
        const visible = query
          ? words.every((word) => text.includes(word))
          : active;
        node.hidden = !visible;
        if (!visible) node.open = false;
        else matches++;
      }
      section.hidden = !matches;
      count += matches;
    });
    empty.hidden = count > 0;
    status.textContent = !query
      ? ""
      : count
        ? `${count} ${count === 1 ? "answer" : "answers"}`
        : "No answers found";
    picker.value = query ? "" : String(current);
    next.hidden = Boolean(query) || current === sections.length - 1;
    next.textContent = next.hidden
      ? ""
      : "Next · " + helpTopics[current + 1].title + " →";
    content.scrollTop = 0;
  }

  function choose(index) {
    current = index;
    search.value = "";
    refresh();
    sections[current].heading.focus();
  }

  const placeholder = new Option("Browse topics", "");
  placeholder.disabled = true;
  picker.prepend(placeholder);
  picker.onchange = () => choose(Number(picker.value));
  search.oninput = refresh;
  next.onclick = () => choose(current + 1);
  content.append(
    status,
    empty,
    ...sections.map(({ section }) => section),
    next,
  );
  body.append(search, topics, picker, content);
  dialog.addEventListener("close", () => {
    for (const item of dialog.querySelectorAll("details[open]"))
      item.open = false;
    current = 0;
    search.value = "";
    refresh();
  });
  refresh();
  return dialog;
}

function buildAbout() {
  const { dialog, body } = createDialog(
    "about-dialog",
    "About Bloop",
    "Close about",
  );
  body.classList.add("about-body");
  const art = make("div", "about-art");
  const jane = make("img");
  jane.src = janeUrl;
  jane.width = 120;
  jane.height = 120;
  jane.alt = "";
  art.append(jane);
  const author = make("a", "", "Joel Jolly");
  author.href = PORTFOLIO_URL;
  author.target = "_blank";
  author.rel = "noopener noreferrer";
  const by = make("p", "about-by");
  by.append("Developed by ", author);
  body.append(
    art,
    by,
    make("p", "about-line", TAGLINE),
    make("p", "about-version", `Version: ${version}`),
  );
  return dialog;
}

let helpDialog;
let aboutDialog;

function show(dialog) {
  if (dialog.open) return;
  dialog.showModal();
  dialog.scrollTop = 0;
}

export function openHelp() {
  helpDialog ??= buildHelp();
  show(helpDialog);
}

export function openAbout() {
  aboutDialog ??= buildAbout();
  show(aboutDialog);
}
