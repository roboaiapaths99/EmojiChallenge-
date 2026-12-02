import html
from typing import Optional, Dict, Any


def render_claim_html(
    token: str,
    photo: Optional[Dict[str, Any]],
    session: Optional[Dict[str, Any]],
    preview_url: str,
    host: str,
    scheme: str = "http"
) -> str:
    """
    Renders a stunning, mobile-responsive event claim & lead capture page.
    When users scan the QR code on their phone, they land here, see previews of their
    Branded Souvenir Pose Card and candid Emoji Change photos, enter Name, Mobile, and Email,
    and download all high-resolution photographs.
    """
    if not photo:
        return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Photo Expired | Emoji Face Challenge</title>
  <style>
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    body {{ font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0f172a; color: #f8fafc; display: flex; align-items: center; justify-content: center; min-height: 100vh; padding: 20px; }}
    .card {{ background: #1e293b; border: 2px solid #334155; border-radius: 20px; padding: 36px 28px; text-align: center; max-width: 440px; width: 100%; box-shadow: 0 20px 40px rgba(0,0,0,0.5); }}
    .icon {{ font-size: 64px; margin-bottom: 16px; display: block; }}
    h1 {{ font-size: 24px; font-weight: 800; margin-bottom: 12px; color: #f8fafc; }}
    p {{ color: #94a3b8; font-size: 15px; line-height: 1.5; }}
  </style>
</head>
<body>
  <div class="card">
    <span class="icon">⌛</span>
    <h1>Photo Expired or Not Found</h1>
    <p>This QR code link has expired or is invalid. Please visit the event kiosk to take a new challenge!</p>
  </div>
</body>
</html>"""

    # Extract session metrics
    mode_text = "Single Player"
    final_score = 0
    player_name = ""
    rounds_summary = ""
    if session:
        mode = session.get("mode", "single")
        mode_text = "1-Player Solo" if mode == "single" else "2-Player Battle"
        final_score = int(session.get("finalScore", session.get("p1Score", 0)))
        player_name = html.escape(str(session.get("playerName", "")))
        rounds = session.get("rounds", [])
        if rounds:
            rounds_summary = " • ".join([f"R{i+1}: {r.get('score', 0)} pts" for i, r in enumerate(rounds)])

    safe_token = html.escape(token, quote=True)
    safe_preview_url = html.escape(preview_url, quote=True)
    stars = "★★★★★" if final_score >= 700 else "★★★★☆" if final_score >= 500 else "★★★☆☆"
    emoji_photos = photo.get("emojiPhotos", [])
    has_emoji_photos = len(emoji_photos) > 0

    # Render emoji photo cards HTML
    emoji_cards_html = ""
    for idx, ep in enumerate(emoji_photos):
        ep_preview = html.escape(str(ep.get("previewUrl", f"/uploads/{ep.get('storageKey', '')}")), quote=True)
        ep_emoji = html.escape(str(ep.get("emoji", "😀")))
        ep_name = html.escape(str(ep.get("name", "Emoji")), quote=True)
        ep_score = int(ep.get("score", 0))
        emoji_cards_html += f"""
        <div class="emoji-snap-item">
          <img src="{ep_preview}" alt="{ep_name}" class="emoji-snap-img" />
          <a
            href="/api/photos/token/{safe_token}/emoji/{idx}"
            download="emoji-{idx + 1}.jpg"
            class="emoji-snap-save"
            title="Save photo"
            aria-label="Save {ep_name}"
          >⬇ Save</a>
          <div class="emoji-snap-badge">
            <span>{ep_emoji} {ep_name}</span>
            <span class="emoji-snap-score">★ {ep_score}</span>
          </div>
        </div>
        """

    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>Claim Your Photos | Emoji Face Challenge</title>
  <style>
    * {{ box-sizing: border-box; margin: 0; padding: 0; }}
    body {{
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", sans-serif;
      background: linear-gradient(135deg, #090d16 0%, #111827 50%, #1e1b4b 100%);
      color: #f8fafc;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 16px 16px 40px;
    }}

    .container {{
      width: 100%;
      max-width: 480px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }}

    /* Header */
    .header {{
      text-align: center;
      padding: 12px 0 8px;
    }}
    .brand-pill {{
      display: inline-block;
      background: linear-gradient(90deg, #f59e0b, #ec4899);
      color: #ffffff;
      font-size: 11px;
      font-weight: 900;
      letter-spacing: 0.08em;
      padding: 5px 14px;
      border-radius: 9999px;
      text-transform: uppercase;
      box-shadow: 0 4px 12px rgba(245, 158, 11, 0.35);
      margin-bottom: 8px;
    }}
    .title {{
      font-size: 26px;
      font-weight: 900;
      letter-spacing: -0.02em;
      color: #ffffff;
      text-shadow: 0 2px 8px rgba(0,0,0,0.4);
    }}
    .subtitle {{
      font-size: 13px;
      color: #94a3b8;
      margin-top: 4px;
    }}

    /* Card styling */
    .card {{
      background: rgba(30, 41, 59, 0.75);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 20px;
      padding: 18px;
      box-shadow: 0 16px 32px rgba(0, 0, 0, 0.45);
    }}

    /* Photo Frame Preview */
    .photo-preview-wrap {{
      position: relative;
      border-radius: 14px;
      overflow: hidden;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.6);
      border: 2px solid rgba(255, 255, 255, 0.15);
      background: #000;
    }}
    .photo-img {{
      width: 100%;
      height: auto;
      display: block;
      transition: transform 0.3s ease;
    }}
    .photo-badge {{
      position: absolute;
      bottom: 12px;
      left: 12px;
      right: 12px;
      background: rgba(15, 23, 42, 0.92);
      backdrop-filter: blur(8px);
      border: 1px solid rgba(255, 255, 255, 0.2);
      border-radius: 10px;
      padding: 10px 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }}
    .badge-score {{
      font-size: 20px;
      font-weight: 900;
      color: #fbbf24;
    }}
    .badge-stars {{
      font-size: 16px;
      color: #f59e0b;
      letter-spacing: 2px;
    }}

    /* Emoji Action Photos Section */
    .emoji-section-title {{
      font-size: 16px;
      font-weight: 800;
      color: #ffffff;
      margin-bottom: 10px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }}
    .emoji-grid {{
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 10px;
    }}
    .emoji-snap-item {{
      position: relative;
      border-radius: 12px;
      overflow: hidden;
      border: 1.5px solid rgba(255, 255, 255, 0.18);
      background: #0f172a;
      aspect-ratio: 1;
    }}
    .emoji-snap-img {{
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }}
    .emoji-snap-badge {{
      position: absolute;
      bottom: 0;
      left: 0;
      right: 0;
      background: rgba(15, 23, 42, 0.88);
      padding: 6px 8px;
      font-size: 11px;
      color: #ffffff;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-weight: 800;
    }}
    .emoji-snap-score {{
      color: #fbbf24;
    }}
    .emoji-snap-save {{
      position: absolute;
      top: 8px;
      right: 8px;
      background: rgba(15, 23, 42, 0.85);
      color: #ffffff;
      border: 1px solid rgba(255, 255, 255, 0.25);
      border-radius: 9999px;
      padding: 4px 10px;
      font-size: 11px;
      font-weight: 800;
      text-decoration: none;
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
    }}

    /* Form Section */
    .form-title {{
      font-size: 18px;
      font-weight: 800;
      color: #ffffff;
      margin-bottom: 4px;
      display: flex;
      align-items: center;
      gap: 8px;
    }}
    .form-desc {{
      font-size: 13px;
      color: #94a3b8;
      margin-bottom: 16px;
    }}
    .form-group {{
      margin-bottom: 12px;
    }}
    .form-label {{
      display: block;
      font-size: 12px;
      font-weight: 700;
      color: #cbd5e1;
      margin-bottom: 6px;
      letter-spacing: 0.02em;
    }}
    .form-input {{
      width: 100%;
      background: rgba(15, 23, 42, 0.85);
      border: 1.5px solid #334155;
      border-radius: 10px;
      padding: 13px 14px;
      color: #ffffff;
      font-size: 15px;
      font-weight: 600;
      outline: none;
      transition: border-color 0.2s, box-shadow 0.2s;
    }}
    .form-input:focus {{
      border-color: #6366f1;
      box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.25);
    }}
    .form-input::placeholder {{
      color: #64748b;
      font-weight: 400;
    }}

    /* Buttons */
    .submit-btn {{
      width: 100%;
      background: linear-gradient(135deg, #10b981 0%, #059669 100%);
      color: #ffffff;
      border: none;
      border-radius: 12px;
      padding: 16px;
      font-size: 16px;
      font-weight: 900;
      letter-spacing: 0.02em;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      box-shadow: 0 6px 20px rgba(16, 185, 129, 0.4);
      margin-top: 8px;
      transition: transform 0.15s, box-shadow 0.15s;
    }}
    .submit-btn:active {{
      transform: scale(0.98);
    }}
    .submit-btn:disabled {{
      opacity: 0.6;
      cursor: not-allowed;
    }}

    .btn-zip {{
      background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
      box-shadow: 0 4px 14px rgba(245, 158, 11, 0.4);
    }}

    /* Success Card */
    .success-card {{
      display: none;
      text-align: center;
      padding: 24px 16px;
    }}
    .success-icon {{
      font-size: 54px;
      margin-bottom: 12px;
      display: inline-block;
      animation: pop 0.4s ease-out;
    }}
    @keyframes pop {{
      0% {{ transform: scale(0.4); }}
      80% {{ transform: scale(1.15); }}
      100% {{ transform: scale(1); }}
    }}
    .success-title {{
      font-size: 22px;
      font-weight: 900;
      color: #10b981;
      margin-bottom: 6px;
    }}
    .success-subtitle {{
      font-size: 14px;
      color: #cbd5e1;
      margin-bottom: 20px;
    }}
    .btn-whatsapp {{
      background: #25d366;
      color: #ffffff;
      border: none;
      border-radius: 12px;
      padding: 14px 20px;
      font-size: 15px;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      text-decoration: none;
      width: 100%;
      box-shadow: 0 4px 12px rgba(37, 211, 102, 0.35);
      margin-top: 10px;
    }}

    .footer {{
      text-align: center;
      font-size: 11px;
      color: #64748b;
      margin-top: 8px;
    }}
  </style>
</head>
<body>
  <div class="container">
    <!-- Header -->
    <header class="header">
      <span class="brand-pill">✨ OFFICIAL EVENT SOUVENIR</span>
      <h1 class="title">Emoji Face Challenge</h1>
      <p class="subtitle">Challenger: <b>{player_name}</b> • Score: <b>{final_score} PTS</b></p>
    </header>

    <!-- Main Souvenir Pose Card Preview -->
    <div class="card">
      <div class="photo-preview-wrap">
        <img src="{safe_preview_url}" alt="Your Souvenir Photograph" class="photo-img" id="souvenirImg" />
        <div class="photo-badge">
          <div>
            <div class="badge-score">{final_score} PTS</div>
            <div style="font-size: 11px; color: #94a3b8; font-weight: 600;">{mode_text} • {player_name}</div>
          </div>
          <div class="badge-stars">{stars}</div>
        </div>
      </div>
    </div>

    <!-- Candid Emoji Change Photos Preview -->
    {f'''
    <div class="card">
      <div class="emoji-section-title">
        <span>🎭 Your Emoji Change Photos ({len(emoji_photos)})</span>
        <span style="font-size: 11px; color: #94a3b8; font-weight: 600;">Candid expressions</span>
      </div>
      <div class="emoji-grid">
        {emoji_cards_html}
      </div>
    </div>
    ''' if has_emoji_photos else ''}

    <!-- Instant Download Actions (No details required) -->
    <div class="card">
      <h2 class="form-title">📥 Save Your Photos</h2>
      <p class="form-desc">Save all your photos straight to your phone Gallery, or download them all together in one PDF.</p>

      <div style="display: flex; flex-direction: column; gap: 10px; width: 100%;">
        <button
          type="button"
          id="saveGalleryBtn"
          class="submit-btn"
        >
          📲 Save All Photos to Gallery ({1 + len(emoji_photos)} Photos)
        </button>
        <a
          id="downloadPdfLink"
          href="/api/photos/token/{safe_token}/download-pdf"
          download="emoji-face-challenge-photos.pdf"
          class="submit-btn btn-zip"
          style="text-decoration: none;"
        >
          📄 Download All Photos (1 PDF)
        </a>
        <a id="whatsappShareBtn" href="#" target="_blank" class="btn-whatsapp">
          💬 Share Score on WhatsApp
        </a>
      </div>
    </div>

    <footer class="footer">
      Powered by Emoji Face Challenge • Secure Event Souvenir Portal
    </footer>
  </div>

  <script>
    const saveGalleryBtn = document.getElementById("saveGalleryBtn");
    const whatsappShareBtn = document.getElementById("whatsappShareBtn");
    const finalScore = {final_score};
    const token = "{safe_token}";
    const emojiCount = {len(emoji_photos)};

    const shareText = encodeURIComponent(
      "I scored " + finalScore + " PTS in the Emoji Face Challenge! Check out my official souvenir photo: " + window.location.href
    );
    whatsappShareBtn.href = "https://api.whatsapp.com/send?text=" + shareText;

    function triggerDownload(url, filename) {{
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }}

    saveGalleryBtn.addEventListener("click", async () => {{
      const originalText = saveGalleryBtn.innerHTML;
      saveGalleryBtn.disabled = true;
      saveGalleryBtn.innerHTML = "<span>⏳ Preparing photos...</span>";

      const photoUrls = [
        {{ url: "/api/photos/token/" + encodeURIComponent(token) + "/download", name: "emoji-pose-card.jpg" }}
      ];
      for (let i = 0; i < emojiCount; i++) {{
        photoUrls.push({{
          url: "/api/photos/token/" + encodeURIComponent(token) + "/emoji/" + i,
          name: "emoji-snap-" + (i + 1) + ".jpg"
        }});
      }}

      try {{
        const files = [];
        for (const item of photoUrls) {{
          const res = await fetch(item.url);
          if (res.ok) {{
            const blob = await res.blob();
            files.push(new File([blob], item.name, {{ type: "image/jpeg" }}));
          }}
        }}

        // Use native mobile Share Sheet ("Save X Images" straight to iOS/Android Gallery) when supported
        if (files.length > 0 && navigator.canShare && navigator.canShare({{ files }})) {{
          await navigator.share({{
            files,
            title: "Emoji Face Challenge Photos"
          }});
          saveGalleryBtn.innerHTML = "✓ Saved / Shared!";
          setTimeout(() => {{
            saveGalleryBtn.disabled = false;
            saveGalleryBtn.innerHTML = originalText;
          }}, 2500);
          return;
        }}
      }} catch (err) {{
        // If user cancelled native share sheet, don't force fallback downloads
        if (err && err.name === "AbortError") {{
          saveGalleryBtn.disabled = false;
          saveGalleryBtn.innerHTML = originalText;
          return;
        }}
      }}

      // Fallback (Desktop or browsers without multi-file Web Share): download each JPG sequentially
      for (let i = 0; i < photoUrls.length; i++) {{
        triggerDownload(photoUrls[i].url, photoUrls[i].name);
        if (i < photoUrls.length - 1) {{
          await new Promise((r) => setTimeout(r, 400));
        }}
      }}

      saveGalleryBtn.disabled = false;
      saveGalleryBtn.innerHTML = originalText;
    }});
  </script>
</body>
</html>"""
