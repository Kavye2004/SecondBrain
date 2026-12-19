// Only a public preference belongs in persistent storage. Drafts stay session-scoped.
export const themeKey = "secondbrain:theme:v1";
export const themes = ["dusk", "aurora", "ember"] as const;
export type Theme = typeof themes[number];

export function themeName(value: unknown): Theme {
  return themes.find(name => name === value) ?? "dusk";
}

// A static, allow-listed initializer runs before the body can paint. It interpolates
// build-time constants only. Storage can be unavailable in private browsing.
export const themeBoot = `(()=>{try{
  const v=localStorage.getItem(${JSON.stringify(themeKey)});
  if(${JSON.stringify(themes)}.includes(v))document.documentElement.dataset.theme=v;
}catch{}})()`;
