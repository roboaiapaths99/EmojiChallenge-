import React, { useCallback, useEffect, useState, useRef } from "react";
import type { GameMode, RoundResult } from "@emoji-face-challenge/shared-types";
import { composeBrandedPhoto, type PhotoCompositionResult } from "../photo/photoCompositor";
import { submitGameSessionAndPhoto, type SessionUploadResult } from "../api/eventApi";
import type { EmojiSnapshot } from "../photo/emojiSnapshotCapture";
import "./PhotoScreen.css";

interface PhotoScreenProps {
  mode: GameMode;
  p1Total: number;
  p2Total: number;
  rounds: RoundResult[];
  emojiPhotos?: EmojiSnapshot[];
  stream?: MediaStream | null;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  initialPlayerName?: string;
  players?: any[];
  onPhotoReady: (
    photo: PhotoCompositionResult,
    uploadInfo?: SessionUploadResult,
    playerName?: string
  ) => void;
}

export const PhotoScreen: React.FC<PhotoScreenProps> = ({
  mode,
  p1Total,
  p2Total,
  rounds,
  emojiPhotos = [],
  stream,
  videoRef,
  initialPlayerName = "Challenger",
  players = [],
  onPhotoReady,
}) => {
  const [countdown, setCountdown] = useState<number>(3);
  const [playerName, setPlayerName] = useState<string>(initialPlayerName);
  const [flash, setFlash] = useState<boolean>(false);
  const [isComposing, setIsComposing] = useState<boolean>(false);
  const [uploadStatus, setUploadStatus] = useState<string>("");
  const [uploadFailed, setUploadFailed] = useState<boolean>(false);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const pendingPackageRef = useRef<{
    photoResult: PhotoCompositionResult;
    sessionId: string;
    p1ActualName: string;
  } | null>(null);

  // Attach camera stream to local video element
  useEffect(() => {
    if (localVideoRef.current && stream) {
      localVideoRef.current.muted = true;
      localVideoRef.current.srcObject = stream;
      localVideoRef.current.play().catch((err) => {
        console.warn("Could not play camera video on PhotoScreen:", err);
      });
    }
  }, [stream]);

  const onPhotoReadyRef = useRef(onPhotoReady);
  const propsRef = useRef({ mode, p1Total, p2Total, rounds, emojiPhotos });
  const playerNameRef = useRef(playerName);
  const playersRef = useRef(players);

  useEffect(() => {
    onPhotoReadyRef.current = onPhotoReady;
    propsRef.current = { mode, p1Total, p2Total, rounds, emojiPhotos };
    playerNameRef.current = playerName;
    playersRef.current = players;
  }, [onPhotoReady, mode, p1Total, p2Total, rounds, emojiPhotos, playerName, players]);

  const hasCapturedRef = useRef<boolean>(false);
  const isCountingDown = countdown > 0;

  // Countdown timer: reliably decrements once per second, unaffected by parent re-renders
  useEffect(() => {
    if (!isCountingDown) return;

    const timer = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isCountingDown]);

  const uploadPendingPackage = useCallback(async () => {
    const pkg = pendingPackageRef.current;
    if (!pkg) return;

    setUploadFailed(false);
    setIsComposing(true);
    setUploadStatus("Saving souvenir package to server…");

    const {
      mode: currentMode,
      p1Total: currentP1,
      p2Total: currentP2,
      rounds: currentRounds,
      emojiPhotos: currentEmojiPhotos,
    } = propsRef.current;

    try {
      const uploadInfo = await submitGameSessionAndPhoto({
        sessionId: pkg.sessionId,
        mode: currentMode,
        p1Score: currentP1,
        p2Score: currentP2,
        finalScore: Math.max(currentP1, currentP2),
        rounds: currentRounds,
        playerName: pkg.p1ActualName,
        players: playersRef.current,
        photoBlob: pkg.photoResult.blob,
        emojiPhotos: currentEmojiPhotos.map((ep) => ({
          emoji: ep.emoji,
          name: ep.emojiName,
          roundName: ep.roundName,
          score: ep.score,
          blob: ep.blob,
        })),
      });
      console.log("Photo package uploaded successfully:", uploadInfo);
      setTimeout(() => {
        onPhotoReadyRef.current(pkg.photoResult, uploadInfo, pkg.p1ActualName);
      }, 300);
    } catch (uploadErr) {
      console.warn("Backend upload failed:", uploadErr);
      setIsComposing(false);
      setFlash(false);
      setUploadFailed(true);
      setUploadStatus("Upload failed (network hiccup). Retry to generate QR code.");
    }
  }, []);

  // When countdown hits 0, trigger photo capture
  useEffect(() => {
    if (countdown !== 0 || isComposing || hasCapturedRef.current) return;
    hasCapturedRef.current = true;
    setFlash(true);
    setIsComposing(true);

    const runCapture = async () => {
      try {
        const video =
          localVideoRef.current && localVideoRef.current.videoWidth > 0
            ? localVideoRef.current
            : videoRef.current && videoRef.current.videoWidth > 0
            ? videoRef.current
            : localVideoRef.current || videoRef.current;

        if (!video) throw new Error("Video element missing for photo capture");

        setUploadStatus("Composing official souvenir card…");
        const {
          mode: currentMode,
          p1Total: currentP1,
          p2Total: currentP2,
          rounds: currentRounds,
        } = propsRef.current;

        const currentPlayers = playersRef.current;
        const p1ActualName = currentPlayers[0]?.name || playerNameRef.current || "Player 1";
        const p2ActualName = currentPlayers[1]?.name || "Player 2";

        const photoResult = await composeBrandedPhoto({
          video,
          mode: currentMode,
          p1Score: currentP1,
          p2Score: currentP2,
          p1Name: p1ActualName,
          p2Name: p2ActualName,
          rounds: currentRounds,
          eventName: "EMOJI FACE CHALLENGE",
        });

        // Upload photo and emoji photos to backend
        const sessionId = "sess_" + Date.now();
        pendingPackageRef.current = { photoResult, sessionId, p1ActualName };
        await uploadPendingPackage();
      } catch (err) {
        console.error("Failed to compose branded photo:", err);
        setUploadStatus("Failed to take photo. Click RETAKE PHOTO NOW below.");
        setIsComposing(false);
        setFlash(false);
        hasCapturedRef.current = false;
      }
    };

    runCapture();
  }, [countdown, isComposing, videoRef, uploadPendingPackage]);

  return (
    <div className="photo-screen-page">
      {flash && <div className="camera-flash-overlay" />}

      <header className="photo-header">
        <div>
          <span className="brand-tag">SOUVENIR PHOTO MOMENT</span>
          <h2>STRIKE A POSE & SMILE!</h2>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span style={{ fontSize: "14px", fontWeight: 800, color: "var(--ink-2)" }}>PRINT NAME:</span>
          <input
            type="text"
            value={playerName}
            onChange={(e) => {
              setPlayerName(e.target.value);
              if (countdown > 0 && !isComposing) {
                setCountdown(3);
              }
            }}
            placeholder="Your Name"
            style={{
              padding: "8px 16px",
              borderRadius: "9999px",
              border: "2px solid var(--line-strong)",
              fontWeight: 800,
              fontSize: "15px",
              background: "var(--surface)",
              color: "var(--ink)",
              boxShadow: "0 2px 0 var(--line-strong)",
            }}
          />
        </div>
      </header>

      <main className="photo-stage">
        <div className="photo-viewport-box">
          {/* Live Full-Resolution Video Element */}
          <video
            ref={localVideoRef}
            className="photo-live-feed"
            playsInline
            muted
            autoPlay
          />

          {countdown > 0 && (
            <div className="photo-countdown-badge">
              <span className="countdown-digit">{countdown}</span>
              <span className="countdown-pose-msg">STRIKE YOUR BEST POSE!</span>
            </div>
          )}

          {isComposing && (
            <div className="composing-badge">
              <span className="spinner" />
              <span>{uploadStatus || "DEVELOPING SOUVENIR CARD…"}</span>
            </div>
          )}

          {countdown === 0 && !isComposing && (
            <div style={{ zIndex: 10, display: "flex", flexDirection: "column", alignItems: "center", gap: "12px", background: "rgba(15, 23, 42, 0.88)", padding: "22px 32px", borderRadius: "18px", textAlign: "center" }}>
              <span style={{ color: "#ffffff", fontWeight: 700 }}>{uploadStatus || "Ready to capture!"}</span>
              {uploadFailed ? (
                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", justifyContent: "center" }}>
                  <button
                    type="button"
                    onClick={uploadPendingPackage}
                    style={{
                      background: "#6366f1",
                      color: "#ffffff",
                      border: "none",
                      padding: "12px 24px",
                      borderRadius: "9999px",
                      fontWeight: 900,
                      fontSize: "1rem",
                      cursor: "pointer",
                    }}
                  >
                    🔄 RETRY UPLOAD
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const pkg = pendingPackageRef.current;
                      if (pkg) {
                        onPhotoReadyRef.current(pkg.photoResult, undefined, pkg.p1ActualName);
                      }
                    }}
                    style={{
                      background: "rgba(255,255,255,0.14)",
                      color: "#ffffff",
                      border: "1px solid rgba(255,255,255,0.28)",
                      padding: "12px 20px",
                      borderRadius: "9999px",
                      fontWeight: 800,
                      fontSize: "0.95rem",
                      cursor: "pointer",
                    }}
                  >
                    CONTINUE WITHOUT QR →
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setCountdown(3)}
                  style={{
                    background: "#10b981",
                    color: "#ffffff",
                    border: "none",
                    padding: "12px 24px",
                    borderRadius: "9999px",
                    fontWeight: 900,
                    fontSize: "1rem",
                    cursor: "pointer",
                  }}
                >
                  📸 RETAKE PHOTO NOW
                </button>
              )}
            </div>
          )}
        </div>
      </main>

      <footer className="photo-footer">
        <p>Your photo will be framed with your scores & available via QR code!</p>
      </footer>
    </div>
  );
};
