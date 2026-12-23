export type ThemeMode = 'light' | 'dark' | 'auto';

const STORAGE_KEY = 'famgath-theme-mode';

function resolveTheme(mode: ThemeMode): 'light' | 'dark' {
  if (mode === 'auto') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return mode;
}

export function applyTheme(mode: ThemeMode) {
  const resolved = resolveTheme(mode);
  const root = document.documentElement;
  root.setAttribute('data-theme', resolved);
  root.setAttribute('data-theme-mode', mode);
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // ignore storage errors
  }

  document.querySelectorAll<HTMLButtonElement>('[data-theme-btn]').forEach((btn) => {
    const active = btn.dataset.themeBtn === mode;
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    btn.dataset.active = active ? 'true' : 'false';
  });
}

export function initThemeSwitcher() {
  let saved: ThemeMode = 'auto';
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'auto') {
      saved = raw;
    }
  } catch {
    saved = 'auto';
  }

  // If page requests default dark (e.g., admin studio first visit) and user hasn't picked explicitly
  const pageDefault = document.documentElement.dataset.defaultTheme as ThemeMode | undefined;
  let hasStored = false;
  try {
    hasStored = Boolean(localStorage.getItem(STORAGE_KEY));
  } catch {
    hasStored = false;
  }
  if (!hasStored && pageDefault) {
    saved = pageDefault;
  }

  applyTheme(saved);

  document.querySelectorAll<HTMLButtonElement>('[data-theme-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.themeBtn as ThemeMode | undefined;
      if (next === 'light' || next === 'dark' || next === 'auto') {
        applyTheme(next);
      }
    });
  });

  const media = window.matchMedia('(prefers-color-scheme: dark)');
  media.addEventListener('change', () => {
    const currentMode = document.documentElement.getAttribute('data-theme-mode') as ThemeMode | null;
    if (currentMode === 'auto') {
      applyTheme('auto');
    }
  });
}
