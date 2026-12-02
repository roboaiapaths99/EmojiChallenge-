import React, { useState, useEffect, lazy, Suspense } from "react";
import { useCamera } from "./camera/useCamera";
import { useFaceTracking } from "./vision/useFaceTracking";
import { CameraSetup } from "./screens/CameraSetup";
import { AttractScreen } from "./screens/AttractScreen";
import { ModeSelectScreen } from "./screens/ModeSelectScreen";
import { PlayerSetupScreen } from "./screens/PlayerSetupScreen";
import { RulesScreen } from "./screens/RulesScreen";
import { RoundScreen } from "./screens/RoundScreen";
import { SpeedScreen } from "./screens/SpeedScreen";
import { HuntScreen } from "./screens/HuntScreen";
import { ResultScreen } from "./screens/ResultScreen";
import { PhotoScreen } from "./screens/PhotoScreen";
import { QRScreen } from "./screens/QRScreen";
import { ThankYouScreen } from "./screens/ThankYouScreen";
import { DEFAULT_PROFILES } from "@emoji-face-challenge/expression-engine";

const AdminPanel = lazy(() =>
  import("./screens/AdminPanel").then((m) => ({ default: m.AdminPanel }))
);
const CameraPanel = lazy(() =>
  import("./diagnostics/CameraPanel").then((m) => ({ default: m.CameraPanel }))
);
import type { PhotoCompositionResult } from "./photo/photoCompositor";
import type { EmojiSnapshot } from "./photo/emojiSnapshotCapture";
import type { GameMode, RoundResult } from "@emoji-face-challenge/shared-types";
import "./App.css";

export type GameState =
  | "SETUP"
  | "ATTRACT"
  | "MODE_SELECT"
  | "PLAYER_SETUP"
  | "RULES"
  | "ROUND_1"
  | "ROUND_2"
  | "ROUND_3_SPEED"
  | "ROUND_4_HUNT"
  | "RESULT"
  | "PHOTO_CAPTURE"
  | "QR_DISPLAY"
  | "THANK_YOU";

export const App: React.FC = () => {
  const masterVideoRef = React.useRef<HTMLVideoElement | null>(null);
  const camera = useCamera(masterVideoRef);
  // Start directly on ATTRACT screen without camera calibration blocking
  const [gameState, setGameState] = useState<GameState>("ATTRACT");
  const [gameMode, setGameMode] = useState<GameMode>("single");
  const [showDiagnostics, setShowDiagnostics] = useState<boolean>(false);
  const [showAdmin, setShowAdmin] = useState<boolean>(false);

  // Gameplay scoring accumulation
  const [rounds, setRounds] = useState<RoundResult[]>([]);
  const [p1Scores, setP1Scores] = useState<number[]>([0, 0, 0, 0]);
  const [p2Scores, setP2Scores] = useState<number[]>([0, 0, 0, 0]);
  const [emojiPhotos, setEmojiPhotos] = useState<EmojiSnapshot[]>([]);
  const [playerName, setPlayerName] = useState<string>("");
  const [composedPhoto, setComposedPhoto] = useState<PhotoCompositionResult | null>(null);
  const [uploadInfo, setUploadInfo] = useState<any>(undefined);

  React.useEffect(() => {
    if (masterVideoRef.current && camera.stream) {
      masterVideoRef.current.muted = true;
      if (masterVideoRef.current.srcObject !== camera.stream) {
        masterVideoRef.current.srcObject = camera.stream;
      }
      masterVideoRef.current.play().catch((err) => {
        console.warn("Master video play warning:", err);
      });
    }
  }, [camera.stream]);

  // Real-time face tracking pipeline attached to permanent decoding video.
  // Detailed per-frame React state (landmarks/metrics) only syncs when Setup/Diagnostics/Admin need it.
  const syncDetailedVision =
    showDiagnostics ||
    showAdmin ||
    gameState === "SETUP" ||
    gameState === "PLAYER_SETUP";
  const faceTracking = useFaceTracking(
    masterVideoRef,
    gameMode,
    camera.diagnostics.isLive,
    syncDetailedVision
  );

  // Keyboard shortcuts:
  // Ctrl+Shift+D: Toggle operator diagnostics
  // Ctrl+Shift+A: Toggle operator admin panel
  // Escape: Operator emergency escape back to Attract / Setup (PRD §9)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && (e.key === "D" || e.key === "d")) {
        e.preventDefault();
        setShowDiagnostics((prev) => !prev);
      }
      if (e.ctrlKey && e.shiftKey && (e.key === "A" || e.key === "a")) {
        e.preventDefault();
        setShowAdmin((prev) => !prev);
      }
      if (e.ctrlKey && e.shiftKey && (e.key === "F" || e.key === "f")) {
        e.preventDefault();
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch(() => {});
        } else {
          document.exitFullscreen().catch(() => {});
        }
      }
      if (e.key === "Escape") {
        if (gameState !== "SETUP" && gameState !== "ATTRACT") {
          setGameState("ATTRACT");
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [gameState]);

  const lastCoreEmojiIdsRef = React.useRef<Set<string>>(new Set());

  // Unbiased Fisher-Yates shuffle
  const shuffleProfiles = <T,>(items: T[]): T[] => {
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };

  // Random emoji selector ensuring NO duplicate emojis within a game (R1–R4)
  // and avoiding repeating the previous game's R1–R3 emojis for back-to-back players.
  const selectRandomSessionProfiles = (avoidIds: Set<string> = new Set()) => {
    const pickFromPool = (poolIds: string[], usedInGame: Set<string>) => {
      const allInPool = DEFAULT_PROFILES.filter(
        (p) => poolIds.includes(p.id) && !usedInGame.has(p.id)
      );
      const freshPool = allInPool.filter((p) => !avoidIds.has(p.id));
      const candidates = freshPool.length > 0 ? freshPool : allInPool;
      const fallback = DEFAULT_PROFILES.filter((p) => !usedInGame.has(p.id));
      const source = candidates.length > 0 ? candidates : fallback;
      return source[Math.floor(Math.random() * source.length)] || DEFAULT_PROFILES[0];
    };

    const usedInGame = new Set<string>();

    const r1 = pickFromPool(["smile", "surprised", "laugh", "tongue", "heart_eyes"], usedInGame);
    usedInGame.add(r1.id);

    const r2 = pickFromPool(
      ["wink", "angry", "shocked", "pleading", "thinking", "wink_tongue", "surprised"],
      usedInGame
    );
    usedInGame.add(r2.id);

    const remainingForR3 = DEFAULT_PROFILES.filter((p) => !usedInGame.has(p.id));
    const freshForR3 = remainingForR3.filter((p) => !avoidIds.has(p.id));
    const r3Pool = shuffleProfiles(freshForR3.length >= 4 ? freshForR3 : remainingForR3);
    const r3 = r3Pool.slice(0, 4);
    for (const p of r3) usedInGame.add(p.id);

    // Round 4 (Hunt) only shows emojis not already played in Rounds 1–3
    const r4 = shuffleProfiles(DEFAULT_PROFILES.filter((p) => !usedInGame.has(p.id)));

    return { r1, r2, r3, r4 };
  };

  const [sessionProfiles, setSessionProfiles] = useState(() => selectRandomSessionProfiles());

  // Reset scores and roll fresh non-repeating emojis for every new session
  const resetSession = (mode: GameMode) => {
    setGameMode(mode);
    setRounds([]);
    setP1Scores([0, 0, 0, 0]);
    setP2Scores([0, 0, 0, 0]);
    setComposedPhoto(null);
    setUploadInfo(undefined);
    setEmojiPhotos([]);
    setPlayerName("");
    const next = selectRandomSessionProfiles(lastCoreEmojiIdsRef.current);
    lastCoreEmojiIdsRef.current = new Set([
      next.r1.id,
      next.r2.id,
      ...next.r3.map((p) => p.id),
    ]);
    setSessionProfiles(next);
  };

  const p1Total = p1Scores.reduce((a, b) => a + b, 0);
  const p2Total = p2Scores.reduce((a, b) => a + b, 0);

  return (
    <div className="event-app-container">
      {/* 1. SETUP (Operator calibration drawer/mode, not forced on startup) */}
      {gameState === "SETUP" && (
        <CameraSetup
          camera={camera}
          faceTracking={faceTracking}
          currentMode={gameMode}
          onModeChange={setGameMode}
          onReady={() => setGameState("ATTRACT")}
          onOpenDiagnostics={() => setShowDiagnostics(true)}
        />
      )}

      {/* 2. ATTRACT */}
      {gameState === "ATTRACT" && (
        <AttractScreen
          stream={camera.stream}
          onStart={() => {
            if (!camera.stream) {
              camera.requestPermission();
            }
            setGameState("MODE_SELECT");
          }}
          onOpenSettings={() => setGameState("SETUP")}
          onOpenAdmin={() => setShowAdmin(true)}
        />
      )}

      {/* 3. MODE SELECT */}
      {gameState === "MODE_SELECT" && (
        <ModeSelectScreen
          onSelectMode={(mode) => {
            resetSession(mode);
            setGameState("PLAYER_SETUP");
          }}
          onBack={() => setGameState("ATTRACT")}
        />
      )}

      {/* 4. PLAYER SETUP & FRAMING CHECK */}
      {gameState === "PLAYER_SETUP" && (
        <PlayerSetupScreen
          mode={gameMode}
          faceTracking={faceTracking}
          stream={camera.stream}
          onRequestCamera={camera.requestPermission}
          cameraError={camera.error}
          onReady={() => setGameState("RULES")}
          onCancel={() => setGameState("MODE_SELECT")}
        />
      )}

      {/* 6. RULES SCREEN */}
      {gameState === "RULES" && (
        <RulesScreen onStartGame={() => setGameState("ROUND_1")} />
      )}

      {/* 6. ROUND 1: EASY EXPRESSION (7 SECONDS, RANDOMIZED EMOJI) */}
      {gameState === "ROUND_1" && (
        <RoundScreen
          roundNumber={1}
          roundTitle="EASY CHALLENGE"
          durationSeconds={7}
          profile={sessionProfiles.r1}
          mode={gameMode}
          faceTracking={faceTracking}
          stream={camera.stream}
          videoRef={masterVideoRef}
          playerName={playerName}
          onComplete={({ p1Score, p2Score, target, snapshot }) => {
            setP1Scores((prev) => [p1Score, prev[1], prev[2], prev[3]]);
            setP2Scores((prev) => [p2Score, prev[1], prev[2], prev[3]]);
            if (snapshot) {
              setEmojiPhotos((prev) => [...prev, snapshot]);
            }
            setRounds((prev) => [
              ...prev.filter((r) => r.roundId !== "r1"),
              { roundId: "r1", score: p1Score, target, durationMs: 7000 },
            ]);
            setGameState("ROUND_2");
          }}
        />
      )}

      {/* 7. ROUND 2: MEDIUM EXPRESSION (6 SECONDS, RANDOMIZED EMOJI) */}
      {gameState === "ROUND_2" && (
        <RoundScreen
          roundNumber={2}
          roundTitle="EXPRESSIVE CHALLENGE"
          durationSeconds={6}
          profile={sessionProfiles.r2}
          mode={gameMode}
          faceTracking={faceTracking}
          stream={camera.stream}
          videoRef={masterVideoRef}
          playerName={playerName}
          onComplete={({ p1Score, p2Score, target, snapshot }) => {
            setP1Scores((prev) => [prev[0], p1Score, prev[2], prev[3]]);
            setP2Scores((prev) => [prev[0], p2Score, prev[2], prev[3]]);
            if (snapshot) {
              setEmojiPhotos((prev) => [...prev, snapshot]);
            }
            setRounds((prev) => [
              ...prev.filter((r) => r.roundId !== "r2"),
              { roundId: "r2", score: p1Score, target, durationMs: 6000 },
            ]);
            setGameState("ROUND_3_SPEED");
          }}
        />
      )}

      {/* 8. ROUND 3: SPEED CHALLENGE (16 SECONDS TOTAL, 4 SECONDS PER EMOJI) */}
      {gameState === "ROUND_3_SPEED" && (
        <SpeedScreen
          profiles={sessionProfiles.r3}
          perTargetMs={4000}
          mode={gameMode}
          faceTracking={faceTracking}
          stream={camera.stream}
          videoRef={masterVideoRef}
          playerName={playerName}
          onComplete={({ p1Score, p2Score, snapshots }) => {
            setP1Scores((prev) => [prev[0], prev[1], p1Score, prev[3]]);
            setP2Scores((prev) => [prev[0], prev[1], p2Score, prev[3]]);
            if (snapshots && snapshots.length > 0) {
              setEmojiPhotos((prev) => [...prev, ...snapshots]);
            }
            setRounds((prev) => [
              ...prev.filter((r) => r.roundId !== "r3"),
              { roundId: "r3", score: p1Score, target: "⚡ 4x", durationMs: 16000 },
            ]);
            setGameState("ROUND_4_HUNT");
          }}
        />
      )}

      {/* 9. ROUND 4: EMOJI HUNT (18 SECONDS TOTAL, RANDOMIZED CATALOG) */}
      {gameState === "ROUND_4_HUNT" && (
        <HuntScreen
          profiles={sessionProfiles.r4 || DEFAULT_PROFILES}
          durationMs={18000}
          mode={gameMode}
          faceTracking={faceTracking}
          stream={camera.stream}
          videoRef={masterVideoRef}
          playerName={playerName}
          onComplete={({ p1Score, p2Score, snapshots }) => {
            setP1Scores((prev) => [prev[0], prev[1], prev[2], p1Score]);
            setP2Scores((prev) => [prev[0], prev[1], prev[2], p2Score]);
            if (snapshots && snapshots.length > 0) {
              setEmojiPhotos((prev) => [...prev, ...snapshots]);
            }
            setRounds((prev) => [
              ...prev.filter((r) => r.roundId !== "r4"),
              { roundId: "r4", score: p1Score, target: "🔍 HUNT", durationMs: 18000 },
            ]);
            setGameState("RESULT");
          }}
        />
      )}

      {/* 10. RESULT SCREEN */}
      {gameState === "RESULT" && (
        <ResultScreen
          mode={gameMode}
          p1Total={p1Total}
          p2Total={p2Total}
          rounds={rounds}
          emojiPhotos={emojiPhotos}
          p1Name={playerName || "Player 1"}
          p2Name="Player 2"
          onTakePhoto={() => setGameState("PHOTO_CAPTURE")}
        />
      )}

      {/* 11. SOUVENIR PHOTO CAPTURE & COMPOSITOR */}
      {gameState === "PHOTO_CAPTURE" && (
        <PhotoScreen
          mode={gameMode}
          p1Total={p1Total}
          p2Total={p2Total}
          rounds={rounds}
          emojiPhotos={emojiPhotos}
          stream={camera.stream}
          videoRef={masterVideoRef}
          initialPlayerName={playerName || "Challenger"}
          onPhotoReady={(photo, info, pName) => {
            setComposedPhoto(photo);
            setUploadInfo(info);
            if (pName) setPlayerName(pName);
            setGameState("QR_DISPLAY");
          }}
        />
      )}

      {/* 12. QR CODE DISPLAY */}
      {gameState === "QR_DISPLAY" && composedPhoto && (
        <QRScreen
          photo={composedPhoto}
          uploadInfo={uploadInfo}
          emojiPhotos={emojiPhotos}
          playerName={playerName}
          finalScore={Math.max(p1Total, p2Total)}
          onDone={() => setGameState("THANK_YOU")}
        />
      )}

      {/* 13. THANK YOU / RESET LOOP */}
      {gameState === "THANK_YOU" && (
        <ThankYouScreen onComplete={() => setGameState("ATTRACT")} />
      )}

      {/* Global Operator Diagnostics Drawer (Ctrl+Shift+D) */}
      {showDiagnostics && (
        <Suspense fallback={null}>
          <CameraPanel
            diagnostics={camera.diagnostics}
            visionMetrics={faceTracking.metrics}
            devices={camera.devices}
            selectedDeviceId={camera.selectedDeviceId}
            isDisconnected={camera.isDisconnected}
            onSelectDevice={camera.selectDevice}
            onRetry={camera.retryConnection}
            onClose={() => setShowDiagnostics(false)}
          />
        </Suspense>
      )}

      {/* Global Operator Admin Panel (Ctrl+Shift+A) */}
      {showAdmin && (
        <Suspense fallback={null}>
          <AdminPanel
            onClose={() => setShowAdmin(false)}
            faceTracking={faceTracking}
          />
        </Suspense>
      )}


      {/* Persistent global video element for continuous camera and face tracking */}
      <video
        ref={masterVideoRef}
        playsInline
        muted
        autoPlay
        width={640}
        height={480}
        style={{
          position: "fixed",
          top: "-9999px",
          left: "-9999px",
          width: "640px",
          height: "480px",
          opacity: 0.001,
          pointerEvents: "none",
          zIndex: -999,
        }}
      />
    </div>
  );
};

export default App;
