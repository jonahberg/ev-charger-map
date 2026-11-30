/** Sun, moon and screen, for Light, Dark and System: the theme choices in the command menu. */
export function SchemeIcon({ value }: { value: string }) {
  const common = {
    "aria-hidden": true,
    viewBox: "0 0 16 16",
    className: "size-4",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.5,
  } as const;
  if (value === "light") {
    return (
      <svg {...common} strokeLinecap="round">
        <circle cx="8" cy="8" r="3" />
        <path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1" />
      </svg>
    );
  }
  if (value === "dark") {
    return (
      <svg {...common} strokeLinejoin="round">
        <path d="M13.5 9.5A5.75 5.75 0 0 1 6.5 2.5a5.75 5.75 0 1 0 7 7z" />
      </svg>
    );
  }
  return (
    <svg {...common} strokeLinejoin="round">
      <rect x="1.75" y="2.75" width="12.5" height="8.5" />
      <path d="M5.5 13.75h5M8 11.25v2.5" />
    </svg>
  );
}
