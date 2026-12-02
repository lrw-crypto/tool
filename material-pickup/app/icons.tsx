const paths: Record<string, React.ReactNode> = {
  box: <><path d="m12 2 9 5-9 5-9-5 9-5Z"/><path d="M3 7v10l9 5 9-5V7M12 12v10m-5-17 9 5"/></>,
  scan: <><path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3M7 12h10"/></>,
  time: <><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></>,
  manage: <><path d="M3 8h18M6 8V5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v3m-13 0v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8m-9 4h4"/></>,
  search: <><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 4 4"/></>,
  check: <path d="m5 12 4 4L19 6"/>,
  x: <path d="m6 6 12 12M18 6 6 18"/>,
  plus: <path d="M12 5v14M5 12h14"/>,
  minus: <path d="M5 12h14"/>,
  qr: <><path d="M3 3h6v6H3zm12 0h6v6h-6zM3 15h6v6H3zm12-3h3v3h-3zm3 6h3v3h-3zm-6 0h3v3h-3zm6-3h3m-9-3h-2m2 5v-2M5 12H3m9-6V3"/></>,
  clipboard: <><path d="M8 4H6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2M8 3h8v4H8zm0 9h8m-8 4h6"/></>,
  pin: <><path d="M19 10c0 5-7 10-7 10S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/></>,
  camera: <><path d="M3 7h4l2-3h6l2 3h4v12H3z"/><circle cx="12" cy="13" r="4"/></>,
  image: <><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m3 17 4-4 3 3 4-4 7 7"/></>,
  print: <><path d="M6 8V3h12v5m-12 8H3V8h18v8h-3M6 13h12v8H6zm11-2h1"/></>,
  edit: <><path d="m5 15-1 5 5-1L20 8l-4-4L5 15Zm9-9 4 4"/></>,
  user: <><circle cx="12" cy="8" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/></>,
  info: <><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></>,
  shield: <path d="M12 3 4 6v5c0 5 3 8 8 10 5-2 8-5 8-10V6l-8-3Zm-3 9 2 2 4-4"/>,
  refresh: <><path d="M20 8a8 8 0 1 0 .2 7m-.2-7V4m0 4h-4"/></>,
};

export function Icon({ name, size = 22 }: { name: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
