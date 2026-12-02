let cachedLogoPromise: Promise<HTMLImageElement | null> | null = null;

/**
 * Loads and caches the Technula brand logo for canvas photo compositing.
 */
export function loadBrandLogo(): Promise<HTMLImageElement | null> {
  if (cachedLogoPromise) return cachedLogoPromise;

  cachedLogoPromise = new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => {
      cachedLogoPromise = null;
      resolve(null);
    };
    img.src = "/technula-logo.png";
  });

  return cachedLogoPromise;
}

/**
 * Draws the Technula logo inside a crisp white rounded pill at the specified top-right box.
 */
export function drawBrandLogoBadge(
  ctx: CanvasRenderingContext2D,
  logo: HTMLImageElement | null,
  x: number,
  y: number,
  maxWidth: number,
  maxHeight: number
): void {
  if (!logo || logo.naturalWidth === 0 || logo.naturalHeight === 0) return;

  const padX = 12;
  const padY = 8;
  const innerW = maxWidth - padX * 2;
  const innerH = maxHeight - padY * 2;
  const scale = Math.min(innerW / logo.naturalWidth, innerH / logo.naturalHeight);
  const drawW = logo.naturalWidth * scale;
  const drawH = logo.naturalHeight * scale;
  const boxW = drawW + padX * 2;
  const boxH = drawH + padY * 2;
  const boxX = x + (maxWidth - boxW);

  ctx.save();
  ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
  ctx.strokeStyle = "rgba(15, 23, 42, 0.18)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(boxX, y, boxW, boxH, 12);
  ctx.fill();
  ctx.stroke();

  ctx.drawImage(logo, boxX + padX, y + padY, drawW, drawH);
  ctx.restore();
}
