// Decorative identity marks. The name or track title always appears beside them.
export function Avatar({ name, small }: { name: string; small?: boolean }) {
  const words = name.trim().split(/\s+/);
  const initials = (words[0]?.[0] ?? "") + (words.length > 1 ? words[words.length - 1][0] : "");
  let hash = 0;
  for (const c of name) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  return (
    <span className={`avatar tone-${hash % 7}${small ? " avatar-small" : ""}`} aria-hidden="true">
      {initials.toUpperCase()}
    </span>
  );
}

const tracks: Record<string, [tone: number, path: string]> = {
  ml: [0, "M4 4v16h16M8 15l4-5 3 3 5-7"],
  ai: [6, "M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z"],
  frontend: [1, "M4 5h16v14H4zM4 10h16M10 10v9"],
  backend: [2, "M4 5h16v5H4zM4 14h16v5H4zM8 7.5h.01M8 16.5h.01"],
  java: [3, "M5 10h11v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 11h2a2 2 0 0 1 0 5h-2M9 3v3M12 3v3"],
  dsa: [4, "M12 7v3M12 10l-5 4M12 10l5 4M10 5a2 2 0 1 0 4 0 2 2 0 1 0-4 0M5 16a2 2 0 1 0 4 0 2 2 0 1 0-4 0M15 16a2 2 0 1 0 4 0 2 2 0 1 0-4 0"],
  devops: [5, "M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 11a3.5 3.5 0 0 1 0 7zM12 16v-5M9.8 13L12 10.8l2.2 2.2"],
};

export function TrackMark({ id }: { id: string }) {
  const [tone, path] = tracks[id] ?? [0, "M8 8l-4 4 4 4M16 8l4 4-4 4"];
  return (
    <span className={`track-mark tone-${tone}`} aria-hidden="true">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d={path} />
      </svg>
    </span>
  );
}
