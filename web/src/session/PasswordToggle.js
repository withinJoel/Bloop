import "./PasswordField.css";

// One eye icon. The slash is drawn only while the password is showing.
const EYE_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path class="eye-slash" d="M4 4l16 16"/></svg>`;

// Wraps a password input with a button that shows or hides what was typed.
// The password is hidden again when the form is submitted.
export function mountPasswordToggle(input) {
  const wrapper = document.createElement("div");
  wrapper.className = "password-input";
  input.before(wrapper);
  const button = document.createElement("button");
  button.type = "button";
  button.className = "password-toggle";
  button.setAttribute("aria-label", "Show password");
  button.setAttribute("aria-pressed", "false");
  button.title = "Show password";
  button.innerHTML = EYE_ICON;
  wrapper.append(input, button);
  // A visible password must not be corrected, capitalised or suggested.
  input.spellcheck = false;
  input.autocapitalize = "off";

  function hide() {
    input.type = "password";
    button.setAttribute("aria-pressed", "false");
    button.title = "Show password";
  }

  button.onclick = () => {
    const reveal = input.type === "password";
    input.type = reveal ? "text" : "password";
    button.setAttribute("aria-pressed", String(reveal));
    button.title = reveal ? "Hide password" : "Show password";
    input.focus({ preventScroll: true });
  };
  input.form?.addEventListener("submit", hide);
  return { hide };
}
