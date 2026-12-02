// Real API client for Event App communicating with backend on port 3001
export interface SessionUploadResult {
  photoId: string;
  token: string;
  claimUrl: string;
  previewUrl: string;
  emojiPhotosCount?: number;
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/+$/, "");

export async function submitGameSessionAndPhoto(params: {
  sessionId: string;
  mode: "single" | "two";
  p1Score: number;
  p2Score: number;
  finalScore: number;
  rounds: any[];
  playerName?: string;
  players?: Array<{ name: string; mobile?: string; email?: string }>;
  photoBlob: Blob;
  emojiPhotos?: Array<{
    emoji: string;
    name: string;
    roundName?: string;
    score: number;
    blob: Blob;
  }>;
}): Promise<SessionUploadResult> {
  const {
    sessionId,
    mode,
    p1Score,
    p2Score,
    finalScore,
    rounds,
    playerName = "",
    players = [],
    photoBlob,
    emojiPhotos = [],
  } = params;

  const actualPlayerName = playerName.trim() || players[0]?.name || "Player";

  // 1. Create or register session in database
  try {
    await fetch(`${API_BASE}/api/sessions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: sessionId,
        mode,
        playerName: actualPlayerName,
        players,
        p1Score,
        p2Score,
        finalScore,
        rounds,
      }),
    });
  } catch (err) {
    console.warn("Session creation request failed, continuing to upload photo:", err);
  }

  // 2. Upload main souvenir pose photo blob and candid emoji expression photos via FormData
  const formData = new FormData();
  formData.append("photo", photoBlob, `session_${sessionId}.jpg`);
  formData.append("playerName", actualPlayerName);

  if (emojiPhotos && emojiPhotos.length > 0) {
    emojiPhotos.forEach((ep, idx) => {
      formData.append(`emoji_photo_${idx}`, ep.blob, `emoji_${idx}_${encodeURIComponent(ep.name)}.jpg`);
    });
    formData.append(
      "emojiMeta",
      JSON.stringify(
        emojiPhotos.map((ep) => ({
          emoji: ep.emoji,
          name: ep.name,
          roundName: ep.roundName,
          score: ep.score,
        }))
      )
    );
  }

  const response = await fetch(`${API_BASE}/api/sessions/${sessionId}/photo`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to upload photo (${response.status}): ${errorText}`);
  }

  const result = await response.json();
  return {
    photoId: result.photoId,
    token: result.token,
    claimUrl: result.claimUrl,
    previewUrl: result.previewUrl,
    emojiPhotosCount: emojiPhotos.length,
  };
}
