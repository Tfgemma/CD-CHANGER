import { FC } from "react";

type P = { size?: number; color?: string };

export const PlayIcon: FC<P> = ({ size = 40, color = "currentColor" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
    <path d="M7 4.6v14.8c0 .9 1 1.5 1.8 1l11.6-7.4c.7-.4.7-1.5 0-1.9L8.8 3.6C8 3.1 7 3.7 7 4.6z" />
  </svg>
);

export const PauseIcon: FC<P> = ({ size = 40, color = "currentColor" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
    <rect x="5.5" y="4" width="4.6" height="16" rx="1.4" />
    <rect x="13.9" y="4" width="4.6" height="16" rx="1.4" />
  </svg>
);

export const NextIcon: FC<P> = ({ size = 36, color = "currentColor" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
    <path d="M2.5 6.2v11.6c0 .8.9 1.3 1.6.8l8.2-5.8c.6-.4.6-1.2 0-1.6L4.1 5.4c-.7-.5-1.6 0-1.6.8z" />
    <path d="M11.5 6.2v11.6c0 .8.9 1.3 1.6.8l8.2-5.8c.6-.4.6-1.2 0-1.6l-8.2-5.8c-.7-.5-1.6 0-1.6.8z" />
  </svg>
);

export const PrevIcon: FC<P> = ({ size = 36, color = "currentColor" }) => (
  <div style={{ transform: "scaleX(-1)", display: "flex" }}>
    <NextIcon size={size} color={color} />
  </div>
);

export const HeartIcon: FC<P & { filled?: boolean }> = ({
  size = 28,
  color = "currentColor",
  filled,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill={filled ? color : "none"}
    stroke={color}
    strokeWidth={2}
    strokeLinejoin="round"
  >
    <path d="M12 20.3s-7.8-4.6-9.2-9.6C1.9 7.3 4 4.2 7.3 4.2c2 0 3.5 1.1 4.7 2.8 1.2-1.7 2.7-2.8 4.7-2.8 3.3 0 5.4 3.1 4.5 6.5-1.4 5-9.2 9.6-9.2 9.6z" />
  </svg>
);

export const ShuffleIcon: FC<P> = ({ size = 26, color = "currentColor" }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth={2.2}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M3 6.5h3.2c2 0 3.2 1 4.3 2.7l3 5.6c1.1 1.7 2.3 2.7 4.3 2.7H21" />
    <path d="M3 17.5h3.2c1.4 0 2.4-.5 3.2-1.4" />
    <path d="M14.3 7.9c.8-.9 1.8-1.4 3.2-1.4H21" />
    <path d="M18.5 4l2.5 2.5L18.5 9" />
    <path d="M18.5 15l2.5 2.5-2.5 2.5" />
  </svg>
);

export const RepeatIcon: FC<P & { one?: boolean }> = ({
  size = 26,
  color = "currentColor",
  one,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke={color}
    strokeWidth={2.2}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M4 11V9.5A3.5 3.5 0 0 1 7.5 6H20" />
    <path d="M17 3l3 3-3 3" />
    <path d="M20 13v1.5a3.5 3.5 0 0 1-3.5 3.5H4" />
    <path d="M7 21l-3-3 3-3" />
    {one && (
      <text
        x="12"
        y="14.6"
        textAnchor="middle"
        fontSize="7.5"
        fontWeight="800"
        fill={color}
        stroke="none"
        fontFamily="Inter, sans-serif"
      >
        1
      </text>
    )}
  </svg>
);

export const NoteIcon: FC<P> = ({ size = 96, color = "currentColor" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
    <path d="M19 3.5v11.2a3.3 3.3 0 1 1-1.8-2.9V7.4l-8 1.9v7.4a3.3 3.3 0 1 1-1.8-2.9V6.6c0-.5.3-.9.8-1l9.6-2.3c.6-.1 1.2.3 1.2.9z" />
  </svg>
);
