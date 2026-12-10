const themeButton = document.querySelector('#theme');
const themeChoice = document.querySelector('#theme-choice');

function applyTheme(choice) {
  if (choice === 'System') {
    delete document.documentElement.dataset.theme;
  } else {
    document.documentElement.dataset.theme = choice.toLowerCase();
  }
  const isDark = choice === 'Dark' || (choice === 'System' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  themeButton.textContent = isDark ? 'Light theme' : 'Dark theme';
  themeButton.setAttribute('aria-pressed', String(isDark));
  themeChoice.value = choice;
}

themeButton.addEventListener('click', () => {
  applyTheme(themeButton.getAttribute('aria-pressed') === 'true' ? 'Light' : 'Dark');
});
themeChoice.addEventListener('change', () => applyTheme(themeChoice.value));
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  if (themeChoice.value === 'System') {
    applyTheme('System');
  }
});
applyTheme('System');
