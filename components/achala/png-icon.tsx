/* eslint-disable @next/next/no-img-element */

export type PngIconName =
  | "calendar"
  | "calendar-check"
  | "calendar-clock"
  | "check-circle"
  | "ticket"
  | "users"
  | "shield-check"
  | "logout"
  | "dashboard"
  | "chart"
  | "sliders"
  | "search"
  | "chevron-down"
  | "ban"
  | "plus"
  | "minus"
  | "copy"
  | "map-pin"
  | "clock"
  | "arrow-right"
  | "sparkles";

type Props = {
  name: PngIconName;
  size?: number;
  className?: string;
};

export default function PngIcon({ name, size = 20, className = "" }: Props) {
  return (
    <img
      className={`png-icon ${className}`.trim()}
      src={`/icons/achala/${name}.png`}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      decoding="async"
      draggable={false}
    />
  );
}
