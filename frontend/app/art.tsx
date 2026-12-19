const paths: Record<string, string> = {
  sparkle: "M10 3q0 9 8 10-8 1-8 9-1-8-8-9 7-1 8-10ZM19 2v6m-3-3h6",
  expand: "M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5",
  shrink: "M9 4v5H4m11-5v5h5m0 6h-5v5m-6 0v-5H4",
  copy: "M8 8h12v13H8zM16 5V3H4v13h1",
  check: "m4 12 5 5L20 6",
  edit: "M4 16 16 4a2.83 2.83 0 0 1 4 4L8 20l-5 1ZM14 6l4 4",
  calendar: "M4 5h16v16H4zM8 3v4m8-4v4M4 10h16",
  timer: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2",
  send: "M12 20V4m-7 7 7-7 7 7",
  down: "M5 9l7 7 7-7",
  theme: "M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z",
  explorer: "M3 4h18v16H3zM10 4v16",
  folder: "M3 5h7l2 3h9v11H3z",
  chevron: "M9 6l6 6-6 6",
  filter: "M4 4v16M8 4v16M12 5l5-1 4 15-5 1z",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6",
  chat: "M21 11a9 8 0 0 1-12 8l-6 2 1.6-5A9 8 0 1 1 21 11ZM8 10h8m-8 4h5",
  map: "M15 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M8 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0M22 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0M6 15l5-7m2 0 5 7m-10 3h8",
  plus: "M12 4v16M4 12h16", close: "M6 6l12 12M18 6 6 18",
  refresh: "M20 10a8 8 0 1 0-1 7M20 4v6h-6",
  grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  list: "M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11",
  text: "M5 3h14v13l-5 5H5zM14 21v-5h5M9 8h6m-6 4h4",
  article: "M10 14l4-4m-5-1 4-4a4.25 4.25 0 0 1 6 6l-4 4M9 9l-4 4a4.25 4.25 0 0 0 6 6l4-4",
  pdf: "M5 2h9l5 5v15H5zM14 2v6h5M9 13h6m-6 4h4",
  image: "M3 4h18v16H3zM3 17l6-6 5 5 3-3 4 4M16 8h.1",
  audio: "M3 10v4m4-8v12m5-15v18m5-13v8m4-6v4",
  arrow: "M6 18 18 6M7 6h11v11",
};

export function Icon({ name }: { name: string }) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[name] ?? paths.text} />
  </svg>;
}
