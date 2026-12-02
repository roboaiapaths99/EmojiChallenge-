import React, { useEffect, useRef } from "react";
import type { GameMode, RoundResult } from "@emoji-face-challenge/shared-types";
import type { EmojiSnapshot } from "../photo/emojiSnapshotCapture";
import "./ResultScreen.css";

interface ResultScreenProps {
  mode: GameMode;
  p1Total: number;
  p2Total: number;
  rounds: RoundResult[];
  emojiPhotos?: EmojiSnapshot[];
  p1Name?: string;
  p2Name?: string;
  onTakePhoto: () => void;
}

export const ResultScreen: React.FC<ResultScreenProps> = ({
  mode,
  p1Total,
  p2Total,
  rounds,
  emojiPhotos = [],
  p1Name,
  p2Name,
  onTakePhoto,
}) => {
  const name1 = p1Name?.trim() || "Player 1";
  const name2 = p2Name?.trim() || "Player 2";
  const winner =
    p1Total > p2Total ? name1 : p2Total > p1Total ? name2 : "TIE";

  const starCount =
    p1Total >= 750 ? 5 : p1Total >= 600 ? 4 : p1Total >= 450 ? 3 : p1Total >= 250 ? 2 : 1;

  const confettiCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    const canvas = confettiCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ["#f59e0b", "#ec4899", "#6366f1", "#10b981", "#3b82f6", "#fbbf24"];
    const particles = Array.from({ length: 75 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * canvas.height * 0.35,
      vx: (Math.random() - 0.5) * 4,
      vy: 2.8 + Math.random() * 4.2,
      w: 7 + Math.random() * 6,
      h: 5 + Math.random() * 5,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.2,
      color: colors[Math.floor(Math.random() * colors.length)],
    }));

    let animId = 0;
    const startedAt = performance.now();
    const DURATION_MS = 3200;

    const render = (now: number) => {
      const elapsed = now - startedAt;
      if (elapsed >= DURATION_MS) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        return;
      }

      const alpha = elapsed > 2200 ? Math.max(0, 1 - (elapsed - 2200) / 1000) : 1;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = alpha;

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.04;
        p.rot += p.vRot;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, []);

  // Deduplicate rounds strictly so only 4 rounds ever display
  const uniqueRounds = React.useMemo(() => {
    const seen = new Set<string>();
    const res: RoundResult[] = [];
    for (const r of rounds) {
      if (!seen.has(r.roundId)) {
        seen.add(r.roundId);
        res.push(r);
      }
    }
    return res.slice(0, 4);
  }, [rounds]);

  return (
    <div className="result-page">
      <canvas
        ref={confettiCanvasRef}
        aria-hidden="true"
        style={{
          position: "fixed",
          inset: 0,
          width: "100%",
          height: "100%",
          pointerEvents: "none",
          zIndex: 50,
        }}
      />
      <header className="result-header">
        <span className="brand-tag">CHALLENGE COMPLETE</span>
        <h1 className="result-title">
          {mode === "single" && p1Name ? `RESULTS: ${p1Name.toUpperCase()}` : "FINAL RESULTS"}
        </h1>
      </header>

      <main className="result-main">
        {mode === "single" ? (
          <section className="result-solo-card">
            <span className="solo-label">{p1Name ? `${p1Name.toUpperCase()}'S SCORE` : "TOTAL SCORE"}</span>
            <div className="solo-score-number">{p1Total}</div>
            <div className="solo-stars">
              {"★".repeat(starCount)}
              {"☆".repeat(5 - starCount)}
            </div>
            <p className="solo-rating-msg">
              {starCount === 5
                ? "UNSTOPPABLE EXPRESSION MASTER!"
                : starCount >= 3
                ? "GREAT FACIAL AGILITY!"
                : "GOOD EFFORT!"}
            </p>
          </section>
        ) : (
          <section className="result-duel-grid">
            <div className={`duel-player-card ${winner === name1 ? "card-winner" : ""}`}>
              <span className="player-pill p1-pill">{name1.toUpperCase()}</span>
              <div className="duel-score-number">{p1Total}</div>
              {winner === name1 && <div className="winner-crown-tag">👑 WINNER!</div>}
            </div>

            <div className="duel-vs-divider">VS</div>

            <div className={`duel-player-card ${winner === name2 ? "card-winner" : ""}`}>
              <span className="player-pill p2-pill">{name2.toUpperCase()}</span>
              <div className="duel-score-number">{p2Total}</div>
              {winner === name2 && <div className="winner-crown-tag">👑 WINNER!</div>}
            </div>
          </section>
        )}

        {/* Round Breakdown Cards (PRD §7.9 & §10.2) */}
        <section className="rounds-summary-card">
          <h3 className="breakdown-title">ROUND BREAKDOWN</h3>
          <div className="rounds-pills-row">
            {uniqueRounds.map((r, i) => (
              <div key={r.roundId} className="round-summary-pill">
                <span className="pill-r-label">ROUND {i + 1}</span>
                <span className="pill-r-target">{r.target || "🎯"}</span>
                <span className="pill-r-score">{r.score} PTS</span>
              </div>
            ))}
          </div>
        </section>

        {/* Emoji Action Photos Strip */}
        {emojiPhotos.length > 0 && (
          <section className="rounds-summary-card" style={{ marginTop: "16px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
              <h3 className="breakdown-title" style={{ margin: 0 }}>
                🎭 YOUR EMOJI MOMENTS ({emojiPhotos.length})
              </h3>
              <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--ink-2)" }}>
                Captured during expression changes!
              </span>
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: `repeat(auto-fit, minmax(130px, 1fr))`,
                gap: "12px",
                maxHeight: "220px",
                overflowY: "auto",
                padding: "4px",
              }}
            >
              {emojiPhotos.map((snap) => (
                <div
                  key={snap.id}
                  style={{
                    position: "relative",
                    borderRadius: "12px",
                    overflow: "hidden",
                    border: "2px solid var(--line-strong)",
                    boxShadow: "0 4px 10px rgba(0,0,0,0.15)",
                    background: "#000",
                    aspectRatio: "1",
                  }}
                >
                  <img
                    src={snap.dataUrl}
                    alt={snap.emojiName}
                    style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                  />
                  <div
                    style={{
                      position: "absolute",
                      bottom: 0,
                      left: 0,
                      right: 0,
                      background: "rgba(15, 23, 42, 0.85)",
                      padding: "4px 6px",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: "11px",
                      color: "#fff",
                      fontWeight: 800,
                    }}
                  >
                    <span>{snap.emoji}</span>
                    <span style={{ color: "#fbbf24" }}>★ {snap.score}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Big Action Button */}
        <div className="result-cta-section">
          <button className="take-photo-btn" onClick={onTakePhoto}>
            📷 TAKE SOUVENIR POSE PHOTO →
          </button>
          <span className="cta-hint">Next: 3-second pose countdown for your official souvenir card</span>
        </div>
      </main>
    </div>
  );
};
