import React, { useState } from "react";
import { sound } from "../game/soundEffects";

export const MuteButton: React.FC<{
  className?: string;
  style?: React.CSSProperties;
}> = ({ className, style }) => {
  const [isMuted, setIsMuted] = useState<boolean>(() => sound.getMuted());

  const toggle = () => {
    const next = !sound.getMuted();
    sound.setMuted(next);
    setIsMuted(next);
  };

  return (
    <button
      type="button"
      className={className || "ga-skip-btn"}
      onClick={toggle}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        cursor: "pointer",
        ...style,
      }}
      title={isMuted ? "Unmute Game Audio" : "Mute Game Audio"}
      aria-label={isMuted ? "Unmute Audio" : "Mute Audio"}
    >
      <span>{isMuted ? "🔇" : "🔊"}</span>
      <span>{isMuted ? "MUTED" : "SOUND"}</span>
    </button>
  );
};

export default MuteButton;
