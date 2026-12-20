const cache = new Map<string, { hex: string; rgb: string }>();

export function hexToRgbString(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '212, 155, 75';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some(Number.isNaN)) return '212, 155, 75';
  return `${r}, ${g}, ${b}`;
}

export function extractAccentColor(
  imageUrl: string,
  fallbackHex = '#D49B4B',
): Promise<{ hex: string; rgb: string }> {
  if (!imageUrl) {
    return Promise.resolve({ hex: fallbackHex, rgb: hexToRgbString(fallbackHex) });
  }
  const cached = cache.get(imageUrl);
  if (cached) return Promise.resolve(cached);

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const size = 28;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ hex: fallbackHex, rgb: hexToRgbString(fallbackHex) });
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);
        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let weightSum = 0;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 180) continue;

          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const lum = (max + min) / 510;
          const sat = max === 0 ? 0 : (max - min) / max;

          // Favor vibrant mid-bright pixels for an elevated dark-mode accent
          if (lum < 0.14 || lum > 0.9) continue;
          const weight = 0.25 + sat * 2.2;
          rSum += r * weight;
          gSum += g * weight;
          bSum += b * weight;
          weightSum += weight;
        }

        if (weightSum < 1) {
          resolve({ hex: fallbackHex, rgb: hexToRgbString(fallbackHex) });
          return;
        }

        let r = Math.round(rSum / weightSum);
        let g = Math.round(gSum / weightSum);
        let b = Math.round(bSum / weightSum);

        // Lift brightness slightly so accent stays legible against #09090B canvas
        const peak = Math.max(r, g, b, 1);
        if (peak < 165) {
          const boost = 185 / peak;
          r = Math.min(240, Math.round(r * boost));
          g = Math.min(240, Math.round(g * boost));
          b = Math.min(240, Math.round(b * boost));
        }

        const hex = `#${[r, g, b].map((n) => n.toString(16).padStart(2, '0')).join('')}`;
        const result = { hex, rgb: `${r}, ${g}, ${b}` };
        cache.set(imageUrl, result);
        resolve(result);
      } catch {
        resolve({ hex: fallbackHex, rgb: hexToRgbString(fallbackHex) });
      }
    };
    img.onerror = () => resolve({ hex: fallbackHex, rgb: hexToRgbString(fallbackHex) });
    img.src = imageUrl;
  });
}

export function applyAccentCss(hex: string, rgb?: string): void {
  const safeHex = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : '#D49B4B';
  const safeRgb = rgb || hexToRgbString(safeHex);
  document.documentElement.style.setProperty('--accent', safeHex);
  document.documentElement.style.setProperty('--accent-rgb', safeRgb);
  document.documentElement.style.setProperty('--accent-soft', `rgba(${safeRgb}, 0.14)`);
}
