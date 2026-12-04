export type IconName = "hero" | "monster" | "map" | "settings" | "library" | "adventures" | "plus" | "back";
const paths: Record<IconName, string> = {
  hero: "M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM4 21v-2a8 8 0 0 1 16 0v2",
  monster: "M5 8 3 3l6 3a9 9 0 0 1 6 0l6-3-2 5v8l-4 5H9l-4-5V8ZM8 12h1m6 0h1m-6 5h4",
  map: "m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2V5Zm6-2v16m6-14v16",
  settings: "m9 3-.8 3-2.8 1L3 6l-2 4 2.5 2-.3 3L1 17l3 4 3-1 2.5 1L10 24h4l.5-3 2.5-1 3 1 3-4-2.2-2-.3-3L23 10l-2-4-2.4 1-2.8-1L15 3H9Zm3 6a4 4 0 1 1 0 8 4 4 0 0 1 0-8Z",
  library: "M4 3h4v18H4V3Zm6 0h4v18h-4V3Zm6 2 4-1 4 16-4 1-4-16Z",
  adventures: "M4 5h6l2 2h8v13H4V5Zm4 7h8m-8 4h5",
  plus: "M12 5v14M5 12h14", back: "m10 5-7 7 7 7M3 12h18",
};
export function Icon({ name, className = "" }: { name: IconName; className?: string }) {
  return <svg className={className} width="22" height="22" viewBox="0 0 24 26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}
