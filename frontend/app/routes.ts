export const paths = {
  filter: "/library", projects: "/projects", collections: "/collections", search: "/search", chat: "/chat", map: "/brain-map", settings: "/settings",
};
export type View = keyof typeof paths;

export function validId(value: string) {
  return /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
}

// Accept only app paths, never a supplied origin, query, fragment or encoded separator.
export function destination(path: unknown) {
  if (typeof path === "string") {
    if (Object.values(paths).includes(path)) return path;
    const parts = path.split("/");
    if (parts.length === 3 && !parts[0] && ["library","chat"].includes(parts[1]) && validId(parts[2])) return path;
  }
  return paths.filter;
}

export function route(path: string) {
  const [,section,id = ""] = path.split("/");
  const view = (Object.keys(paths) as View[]).find(key => paths[key] === "/" + section) ?? "filter";
  return {view, id: id.toLowerCase()};
}

export function detail(view: "filter" | "chat", id: string) {
  return paths[view] + (validId(id) ? "/" + id : "");
}
