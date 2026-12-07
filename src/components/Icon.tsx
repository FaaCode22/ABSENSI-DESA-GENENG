"use client";

import type { SVGProps } from "react";

export type IconName =
  | "home"
  | "chart"
  | "users"
  | "menu"
  | "calendar"
  | "check"
  | "clock"
  | "warning"
  | "layout"
  | "pin"
  | "trending-up"
  | "search"
  | "logout"
  | "close"
  | "chevron-down";

const PATHS: Record<IconName, React.ReactNode> = {
  home: <><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /><path d="M9.5 21v-6h5v6" /></>,
  chart: <><path d="M4 20V10" /><path d="M10 20V4" /><path d="M16 20v-7" /><path d="M22 20H2" /></>,
  users: <><circle cx="9" cy="8" r="3.2" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16.5 5.2a3.2 3.2 0 0 1 0 5.6" /><path d="M18 14.2a6.5 6.5 0 0 1 3.5 5.8" /></>,
  menu: <><path d="M4 7h16" /><path d="M4 12h16" /><path d="M4 17h16" /></>,
  calendar: <><rect x="3.5" y="5" width="17" height="15.5" rx="2" /><path d="M8 3v4M16 3v4M3.5 10h17" /></>,
  check: <><path d="m4.5 12.5 4.5 4.5L19.5 6.5" /></>,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  warning: <><path d="M12 3.5 21 19.5H3L12 3.5Z" /><path d="M12 10v4" /><path d="M12 17h.01" /></>,
  layout: <><rect x="3.5" y="4" width="17" height="16" rx="2" /><path d="M3.5 9.5h17" /><path d="M9.5 9.5V20" /></>,
  pin: <><path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11Z" /><circle cx="12" cy="10" r="2.5" /></>,
  "trending-up": <><path d="m3.5 16.5 5.5-5.5 4 4 7.5-8" /><path d="M15 7h6v6" /></>,
  search: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></>,
  logout: <><path d="M14 4h4.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H15" /><path d="M10 8 6 12l4 4" /><path d="M6 12h9" /></>,
  close: <><path d="m6 6 12 12" /><path d="m18 6-12 12" /></>,
  "chevron-down": <><path d="m6 9.5 6 6 6-6" /></>,
};

export default function Icon({ name, size = 20, className, ...rest }: { name: IconName; size?: number; className?: string } & Omit<SVGProps<SVGSVGElement>, "name">) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {PATHS[name]}
    </svg>
  );
}
