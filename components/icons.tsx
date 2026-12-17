// Small line icons, drawn here so the app needs no extra packages.
type P = { size?: number };
const base = (size: number) => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true as const,
  focusable: false as const,
});

export const IconChat = ({ size = 22 }: P) => (
  <svg {...base(size)}><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12Z" /></svg>
);
export const IconHistory = ({ size = 22 }: P) => (
  <svg {...base(size)}><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5" /><path d="M3.5 3.8v4.7h4.7" /><path d="M12 7.5V12l3 2" /></svg>
);
export const IconMemory = ({ size = 22 }: P) => (
  <svg {...base(size)}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" /></svg>
);
export const IconSettings = ({ size = 22 }: P) => (
  <svg {...base(size)}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></svg>
);
export const IconMic = ({ size = 22 }: P) => (
  <svg {...base(size)}><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0" /><path d="M12 18v3" /></svg>
);
export const IconStop = ({ size = 20 }: P) => (
  <svg {...base(size)}><rect x="6.5" y="6.5" width="11" height="11" rx="2.5" fill="currentColor" /></svg>
);
export const IconSend = ({ size = 20 }: P) => (
  <svg {...base(size)}><path d="M12 19V5" /><path d="m5.5 11.5 6.5-6.5 6.5 6.5" /></svg>
);

// Landing page icons
export const IconLock = ({ size = 22 }: P) => (
  <svg {...base(size)}><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></svg>
);
export const IconLeaf = ({ size = 22 }: P) => (
  <svg {...base(size)}><path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14" /><path d="M5 19c2-4 5-7 9-9" /></svg>
);
export const IconSpark = ({ size = 22 }: P) => (
  <svg {...base(size)}><path d="M12 3v4M12 17v4M3 12h4M17 12h4" /><path d="m6.3 6.3 2.4 2.4M15.3 15.3l2.4 2.4M17.7 6.3l-2.4 2.4M8.7 15.3l-2.4 2.4" /></svg>
);
export const IconGlobe = ({ size = 22 }: P) => (
  <svg {...base(size)}><circle cx="12" cy="12" r="9" /><path d="M3 12h18" /><path d="M12 3c2.6 2.6 3.8 5.6 3.8 9S14.6 18.4 12 21c-2.600-2.600-3.800-5.600-3.800-9S9.4 5.6 12 3Z" /></svg>
);
export const IconShield = ({ size = 22 }: P) => (
  <svg {...base(size)}><path d="M12 3 5 6v5.5c0 4.4 3 7.6 7 9.5 4-1.9 7-5.1 7-9.5V6l-7-3Z" /><path d="m9 12 2.2 2.2L15.5 10" /></svg>
);
export const IconEar = ({ size = 22 }: P) => (
  <svg {...base(size)}><path d="M7 9a5 5 0 0 1 10 0c0 2.500-1.5 3.5-2.5 4.5S13.5 15 13.5 16.5a2.5 2.5 0 0 1-5 0" /><path d="M10 9a2 2 0 0 1 4 0" /></svg>
);
export const IconMenu = ({ size = 24 }: P) => (
  <svg {...base(size)}><path d="M4 7h16M4 12h16M4 17h16" /></svg>
);
export const IconClose = ({ size = 24 }: P) => (
  <svg {...base(size)}><path d="M6 6l12 12M18 6 6 18" /></svg>
);
export const IconArrow = ({ size = 18 }: P) => (
  <svg {...base(size)}><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg>
);
export const IconMail = ({ size = 22 }: P) => (
  <svg {...base(size)}><rect x="3" y="5.5" width="18" height="13" rx="2.5" /><path d="m4 7.5 8 6 8-6" /></svg>
);
export const IconPhone = ({ size = 22 }: P) => (
  <svg {...base(size)}><path d="M6.5 3.5h3l1.5 4-2 1.3a11 11 0 0 0 5.2 5.2l1.3-2 4 1.5v3a2 2 0 0 1-2.2 2A15.5 15.5 0 0 1 4.5 5.7 2 2 0 0 1 6.5 3.5Z" /></svg>
);

// Starter-card icons
export const IconChatDots = ({ size = 22 }: P) => (
  <svg {...base(size)}><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12Z" /><path d="M8.5 12h.01M12 12h.01M15.5 12h.01" strokeWidth="2.6" /></svg>
);
export const IconLotus = ({ size = 22 }: P) => (
  <svg {...base(size)}><path d="M12 5c2.2 2 3 4.2 3 6.5S13.7 16 12 17c-1.7-1-3-3.2-3-5.5S9.8 7 12 5Z" /><path d="M9 14C6.5 14.2 4.4 13 3 10.5c2.8-.3 4.8.5 6 2" /><path d="M15 14c2.5.2 4.6-1 6-3.5-2.8-.3-4.8.5-6 2" /><path d="M5 18c2.5 1.6 5 2.2 7 2.2s4.5-.6 7-2.2" /></svg>
);
export const IconChecklist = ({ size = 22 }: P) => (
  <svg {...base(size)}><path d="m3.5 6 1.6 1.6L8 4.5" /><path d="m3.5 13 1.6 1.6L8 11.5" /><path d="M11.5 6h9" /><path d="M11.5 13h9" /><path d="M4 19.5h.01" strokeWidth="2.6" /><path d="M11.5 19.5h9" /></svg>
);
export const IconCup = ({ size = 22 }: P) => (
  <svg {...base(size)}><path d="M5 10h11v4.5a4.5 4.5 0 0 1-4.5 4.5h-2A4.5 4.5 0 0 1 5 14.5V10Z" /><path d="M16 11.5h1.2a2.3 2.3 0 0 1 0 4.6H15.6" /><path d="M8 3.5c-.8 1 .8 1.6 0 2.8M11.5 3.5c-.8 1 .8 1.6 0 2.8" /></svg>
);
