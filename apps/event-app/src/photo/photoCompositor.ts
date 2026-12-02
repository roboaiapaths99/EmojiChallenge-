import type { RoundResult, GameMode } from "@emoji-face-challenge/shared-types";
import { loadBrandLogo, drawBrandLogoBadge } from "./logoLoader";

export interface PhotoCompositionOptions {
  video: HTMLVideoElement;
  mode: GameMode;
  p1Score: number;
  p2Score: number;
  p1Name?: string;
  p2Name?: string;
  rounds: RoundResult[];
  eventName?: string;
}

export interface PhotoCompositionResult {
  dataUrl: string;
  blob: Blob;
  width: number;
  height: number;
}

export async function composeBrandedPhoto(
  options: PhotoCompositionOptions
): Promise<PhotoCompositionResult> {
  const { video, rounds } = options;

  const canvas = document.createElement("canvas");
  // 1080x1350 resolution (4:5 vertical event photo standard)
  const width = 1080;
  const height = 1350;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not get canvas 2d context");

  // 1. Clean light frame background
  ctx.fillStyle = "#FAFAF7";
  ctx.fillRect(0, 0, width, height);

  // 2. Main Photo Frame (with Technula logo at top-right)
  const photoX = 28;
  const photoY = 28;
  const photoW = width - 56;
  const photoH = height - 180;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(photoX, photoY, photoW, photoH, 20);
  ctx.clip();

  // Draw camera frame with natural center crop and natural mirroring
  const vW = video.videoWidth || 1280;
  const vH = video.videoHeight || 720;
  const vAspect = vW / vH;
  const targetAspect = photoW / photoH;

  let sx = 0, sy = 0, sw = vW, sh = vH;
  if (vAspect > targetAspect) {
    sw = vH * targetAspect;
    sx = (vW - sw) / 2;
  } else {
    sh = vW / targetAspect;
    sy = (vH - sh) / 2;
  }

  try {
    if (video && video.videoWidth > 0 && video.readyState >= 2) {
      // Draw mirrored so pose matches what user saw on screen
      ctx.save();
      ctx.translate(photoX + photoW, photoY);
      ctx.scale(-1, 1);
      ctx.drawImage(video, sx, sy, sw, sh, 0, 0, photoW, photoH);
      ctx.restore();
    } else {
      const grad = ctx.createLinearGradient(photoX, photoY, photoX + photoW, photoY + photoH);
      grad.addColorStop(0, "#1e293b");
      grad.addColorStop(1, "#334155");
      ctx.fillStyle = grad;
      ctx.fillRect(photoX, photoY, photoW, photoH);
    }
  } catch (drawErr) {
    console.warn("Could not draw video frame to canvas:", drawErr);
  }
  ctx.restore();

  // Brand logo at top-right of photo
  const brandLogo = await loadBrandLogo();
  drawBrandLogoBadge(ctx, brandLogo, photoX + photoW - 240 - 20, photoY + 20, 240, 72);

  // Photo border
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#111111";
  ctx.beginPath();
  ctx.roundRect(photoX, photoY, photoW, photoH, 20);
  ctx.stroke();

  // 3. Bottom Strip: Only the replicated emojis (no scores, no extra text)
  const stripY = photoY + photoH + 22;
  const stripH = height - stripY - 28;
  const emojis = rounds
    .slice(0, 4)
    .map((r, idx) => (r.target || (idx === 0 ? "😀" : idx === 1 ? "😮" : idx === 2 ? "⚡" : "🔍")).split(" ")[0])
    .filter(Boolean);

  if (emojis.length > 0) {
    const gap = 24;
    const itemSize = Math.min(96, stripH);
    const totalW = emojis.length * itemSize + (emojis.length - 1) * gap;
    const startX = (width - totalW) / 2;
    const centerY = stripY + stripH / 2;

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "68px sans-serif";
    emojis.forEach((em, idx) => {
      const cx = startX + idx * (itemSize + gap) + itemSize / 2;
      ctx.fillText(em, cx, centerY);
    });
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Failed to create JPEG blob"));
          return;
        }
        const dataUrl = canvas.toDataURL("image/jpeg", 0.95);
        resolve({
          dataUrl,
          blob,
          width,
          height,
        });
      },
      "image/jpeg",
      0.95
    );
  });
}
