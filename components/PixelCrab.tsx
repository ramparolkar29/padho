import type { ReactNode } from "react";

const MAP = [
  "................",
  ".C............C.",
  "CCC..........CCC",
  "CCC..CCCCCC..CCC",
  ".C..CCCCCCCC..C.",
  "....CCWCCWCC....",
  "....CCCCCCCC....",
  "...CCCCCCCCCC...",
  "...CC.CCCC.CC...",
  "..CC..CCCC..CC..",
  "....CC....CC....",
];

export function PixelCrab({
  color = "#e0613e",
  size = 34,
  className,
}: {
  color?: string;
  size?: number;
  className?: string;
}) {
  const cells: ReactNode[] = [];
  MAP.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      if (ch === ".") return;
      cells.push(
        <rect
          key={`${x}-${y}`}
          x={x}
          y={y}
          width={1.03}
          height={1.03}
          fill={ch === "W" ? "#ffffff" : color}
        />
      );
    });
  });
  return (
    <svg
      viewBox="0 0 16 11"
      width={size}
      height={(size * 11) / 16}
      className={className}
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {cells}
    </svg>
  );
}
