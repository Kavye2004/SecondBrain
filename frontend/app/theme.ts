export const themeKey = "secondbrain:theme:v1";
export const themes = ["light","dark"] as const;
export type Theme = typeof themes[number];

export function themeName(value:unknown):Theme {
  return value==="dark"||value==="dusk"||value==="aurora"||value==="ember"?"dark":"light";
}

export const themeBoot = `(()=>{try{
 const v=localStorage.getItem(${JSON.stringify(themeKey)});
 document.documentElement.dataset.theme=["dark","dusk","aurora","ember"].includes(v)?"dark":"light";
}catch{}})()`;
