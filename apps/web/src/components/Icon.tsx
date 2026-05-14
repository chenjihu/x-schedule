import type { SVGProps } from "react";

export type IconName =
  | "overview"
  | "jobs"
  | "runs"
  | "access"
  | "audit"
  | "refresh"
  | "alert"
  | "team"
  | "clock"
  | "activity"
  | "check";

interface IconProps extends SVGProps<SVGSVGElement> {
  name: IconName;
}

const iconPaths: Record<IconName, JSX.Element> = {
  overview: (
    <>
      <path d="M4 4h7v7H4z" />
      <path d="M13 4h7v4h-7z" />
      <path d="M13 10h7v10h-7z" />
      <path d="M4 13h7v7H4z" />
    </>
  ),
  jobs: (
    <>
      <path d="M4 7.5 12 4l8 3.5L12 11z" />
      <path d="M4 12.5 12 16l8-3.5" />
      <path d="M4 17.5 12 21l8-3.5" />
      <path d="M4 7.5v10" />
      <path d="M20 7.5v10" />
      <path d="M12 11v10" />
    </>
  ),
  runs: (
    <>
      <path d="M5 19V9" />
      <path d="M12 19V5" />
      <path d="M19 19v-7" />
      <path d="M3 19h18" />
    </>
  ),
  access: (
    <>
      <path d="M12 3 5 6v5c0 5 3.5 8.5 7 10 3.5-1.5 7-5 7-10V6z" />
      <path d="m9.5 12 1.8 1.8L15 10.2" />
    </>
  ),
  audit: (
    <>
      <path d="M8 3.5h6l4 4V20a1 1 0 0 1-1 1H8a2 2 0 0 1-2-2V5.5a2 2 0 0 1 2-2Z" />
      <path d="M14 3.5V8h4" />
      <path d="M9 12h6" />
      <path d="M9 16h6" />
    </>
  ),
  refresh: (
    <>
      <path d="M20 6v5h-5" />
      <path d="M4 18v-5h5" />
      <path d="M6.6 9A7 7 0 0 1 18 6" />
      <path d="M17.4 15A7 7 0 0 1 6 18" />
    </>
  ),
  alert: (
    <>
      <path d="M12 4 3.5 19h17Z" />
      <path d="M12 9v4.5" />
      <path d="M12 17h.01" />
    </>
  ),
  team: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2" />
      <path d="M9.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" />
      <path d="M20.5 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M15.5 3.3a4 4 0 0 1 0 7.4" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5v5l3 1.8" />
    </>
  ),
  activity: (
    <>
      <path d="M3 13h4l2.2-5 4.1 9 2.2-5H21" />
    </>
  ),
  check: (
    <>
      <path d="m5 12 4.2 4L19 7" />
    </>
  )
};

export function Icon({ name, className, ...props }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      className={`ui-icon ${className ?? ""}`.trim()}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
      {...props}
    >
      {iconPaths[name]}
    </svg>
  );
}
