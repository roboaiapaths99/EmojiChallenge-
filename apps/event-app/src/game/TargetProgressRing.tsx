import React from "react";

interface TargetProgressRingProps {
  /** Progress percentage from 0 to 100 toward locking in the target expression. */
  progress: number;
  /** True when the player meets or exceeds the target threshold. */
  isMatching?: boolean;
  /** Outer SVG diameter in pixels. */
  size?: number;
  /** Ring stroke thickness in pixels. */
  strokeWidth?: number;
  className?: string;
  children: React.ReactNode;
}

/**
 * Circular SVG progress ring around a target emoji that fills as the player's
 * live expression approaches and crosses the round threshold.
 */
export const TargetProgressRing: React.FC<TargetProgressRingProps> = ({
  progress,
  isMatching = false,
  size = 164,
  strokeWidth = 8,
  className = "",
  children,
}) => {
  const clamped = Math.max(0, Math.min(100, progress));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - clamped / 100);

  const strokeColor = isMatching
    ? "#10b981"
    : clamped >= 70
      ? "#f59e0b"
      : "#6366f1";

  return (
    <div
      className={`ga-progress-ring ${isMatching ? "is-matching" : ""} ${className}`.trim()}
      style={{ width: size, height: size }}
    >
      <svg
        className="ga-progress-ring-svg"
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        aria-hidden="true"
      >
        <circle
          className="ga-progress-ring-track"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <circle
          className="ga-progress-ring-fill"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={strokeWidth}
          fill="none"
          stroke={strokeColor}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <div className="ga-progress-ring-inner">{children}</div>
    </div>
  );
};
