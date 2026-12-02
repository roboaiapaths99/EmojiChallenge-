import { loadBrandLogo, drawBrandLogoBadge } from "./logoLoader";

export interface EmojiSnapshot {
  id: string;
  roundName: string;
  emoji: string;
  emojiName: string;
  score: number;
  dataUrl: string;
  blob: Blob;
  timestamp: number;
}

/**
 * Captures a crisp, branded snapshot from the camera video element
 * during emoji expression matching.
 */
export async function captureEmojiSnapshot(params: {
  video: HTMLVideoElement;
  emoji: string;
  emojiName: string;
  roundName: string;
  score: number;
  playerName?: string;
}): Promise<EmojiSnapshot> {
  const { video, emoji, emojiName, roundName, score } = params;

  const canvas = document.createElement("canvas");
  const width = 800;
  const height = 800;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not acquire 2D canvas context");

  // Fill dark background
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(0, 0, width, height);

  // 1. Draw centered camera frame (mirrored)
  const vW = video.videoWidth || 1280;
  const vH = video.videoHeight || 720;
  const vAspect = vW / vH;
  const targetAspect = 1; // square 1:1

  let sx = 0, sy = 0, sw = vW, sh = vH;
  if (vAspect > targetAspect) {
    sw = vH * targetAspect;
    sx = (vW - sw) / 2;
  } else {
    sh = vW / targetAspect;
    sy = (vH - sh) / 2;
  }

  try {
    if (video.videoWidth > 0 && video.readyState >= 2) {
      ctx.save();
      // Mirror image horizontally so it matches what player saw
      ctx.translate(width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(video, sx, sy, sw, sh, 0, 0, width, height);
      ctx.restore();
    }
  } catch (err) {
    console.warn("Could not capture video frame:", err);
  }

  // 2. Top-Right: Technula brand logo badge
  const brandLogo = await loadBrandLogo();
  drawBrandLogoBadge(ctx, brandLogo, width - 220 - 24, 24, 220, 62);

  // 3. Top-Left: Only the replicated emoji (no scores, no text overlays)
  ctx.font = "84px -apple-system, sans-serif";
  ctx.fillText(emoji, 28, 102);

  // 4. Clean subtle outer border
  ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, width - 6, height - 6);

  // Convert to Blob and DataURL
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Failed to generate emoji snapshot blob"));
          return;
        }
        const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
        resolve({
          id: `snap_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          roundName,
          emoji,
          emojiName,
          score: Math.round(score),
          dataUrl,
          blob,
          timestamp: Date.now(),
        });
      },
      "image/jpeg",
      0.92
    );
  });
}

/**
 * Triggers a direct browser file download for a dataURL or Blob.
 */
export function downloadFile(source: string | Blob, filename: string): void {
  const url = typeof source === "string" ? source : URL.createObjectURL(source);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  if (typeof source !== "string") {
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
}
