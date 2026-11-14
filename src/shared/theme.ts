export type ThemePreference = "light" | "dark" | "system";
export const themeStorageKey = "aya-iyan:theme:v1";
export const themeChangeEvent = "aya-iyan:theme-change";
export const themeSetEvent = "aya-iyan:theme-set";

export function parseThemePreference(value: unknown): ThemePreference {
  return value === "light" || value === "dark" ? value : "system";
}

export const themeBootstrapScript = `(() => {
  const root = document.documentElement;
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const parse = value => value === 'light' || value === 'dark' ? value : 'system';
  const read = () => { try { return parse(localStorage.getItem('${themeStorageKey}')); } catch { return 'system'; } };
  let preference = read();
  const apply = () => {
    root.dataset.themePreference = preference;
    root.dataset.theme = preference === 'system' ? (media.matches ? 'dark' : 'light') : preference;
    window.dispatchEvent(new Event('${themeChangeEvent}'));
  };
  window.addEventListener('${themeSetEvent}', event => {
    preference = parse(event.detail);
    try { localStorage.setItem('${themeStorageKey}', preference); } catch {}
    apply();
  });
  window.addEventListener('storage', event => {
    if (event.key === '${themeStorageKey}' || event.key === null) { preference = read(); apply(); }
  });
  media.addEventListener('change', apply);
  apply();
})();`;
