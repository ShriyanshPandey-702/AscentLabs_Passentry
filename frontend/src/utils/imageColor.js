const colorCache = new Map();

function mixWithWhite(c, whiteRatio) {
  return Math.round(c * (1 - whiteRatio) + 255 * whiteRatio);
}

function darken(c, factor = 0.58) {
  return Math.max(0, Math.round(c * factor));
}

function buildPaletteFromRgb(r, g, b) {
  const topR = mixWithWhite(r, 0.88);
  const topG = mixWithWhite(g, 0.88);
  const topB = mixWithWhite(b, 0.88);

  const botR = mixWithWhite(r, 0.74);
  const botG = mixWithWhite(g, 0.74);
  const botB = mixWithWhite(b, 0.74);

  return {
    wash: `linear-gradient(160deg, rgb(${topR}, ${topG}, ${topB}) 0%, rgb(${botR}, ${botG}, ${botB}) 100%)`,
    borderColor: `rgba(${r}, ${g}, ${b}, 0.48)`,
    eyebrowColor: `rgb(${darken(r)}, ${darken(g)}, ${darken(b)})`,
  };
}

export function extractPastelPaletteFromImage(imageUrl) {
  if (!imageUrl || typeof window === "undefined") {
    return Promise.resolve(null);
  }
  if (colorCache.has(imageUrl)) {
    return Promise.resolve(colorCache.get(imageUrl));
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";

    img.onload = () => {
      try {
        const size = 16;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return resolve(null);

        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let totalWeight = 0;

        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3];
          if (a < 128) continue;

          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];

          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const luma = 0.299 * r + 0.587 * g + 0.114 * b;
          const saturation = max === 0 ? 0 : (max - min) / max;

          // Ignore near-black / near-white shadows & highlights unless nothing else exists
          if (luma < 22 || luma > 240) continue;

          // Favor vibrant colors from spotlights/posters
          const weight = 0.2 + saturation * 2.5;
          rSum += r * weight;
          gSum += g * weight;
          bSum += b * weight;
          totalWeight += weight;
        }

        if (totalWeight === 0) {
          colorCache.set(imageUrl, null);
          return resolve(null);
        }

        const palette = buildPaletteFromRgb(
          Math.round(rSum / totalWeight),
          Math.round(gSum / totalWeight),
          Math.round(bSum / totalWeight)
        );
        colorCache.set(imageUrl, palette);
        resolve(palette);
      } catch {
        // Canvas tainted by CORS on external host without CORS headers
        colorCache.set(imageUrl, null);
        resolve(null);
      }
    };

    img.onerror = () => {
      colorCache.set(imageUrl, null);
      resolve(null);
    };

    img.src = imageUrl;
  });
}
