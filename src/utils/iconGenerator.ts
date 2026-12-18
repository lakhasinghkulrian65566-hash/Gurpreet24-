import type { ApkProjectConfig, IconGlyph } from '../types/android';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function drawGlyph(
  ctx: CanvasRenderingContext2D,
  glyph: IconGlyph,
  color: string,
  size: number,
  scaleFactor = 0.46
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const unit = (size * scaleFactor) / 24;
  const offset = (size - 24 * unit) / 2;
  ctx.translate(offset, offset);
  ctx.scale(unit, unit);
  ctx.lineWidth = 2.1;

  switch (glyph) {
    case 'bolt': {
      ctx.beginPath();
      ctx.moveTo(13, 2);
      ctx.lineTo(4, 14);
      ctx.lineTo(12, 14);
      ctx.lineTo(11, 22);
      ctx.lineTo(20, 10);
      ctx.lineTo(12, 10);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'compass': {
      ctx.beginPath();
      ctx.arc(12, 12, 9.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(15.8, 8.2);
      ctx.lineTo(13.6, 13.6);
      ctx.lineTo(8.2, 15.8);
      ctx.lineTo(10.4, 10.4);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'layers': {
      ctx.beginPath();
      ctx.moveTo(12, 3);
      ctx.lineTo(21, 7.5);
      ctx.lineTo(12, 12);
      ctx.lineTo(3, 7.5);
      ctx.closePath();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(3, 12);
      ctx.lineTo(12, 16.5);
      ctx.lineTo(21, 12);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(3, 16.5);
      ctx.lineTo(12, 21);
      ctx.lineTo(21, 16.5);
      ctx.stroke();
      break;
    }
    case 'box': {
      ctx.beginPath();
      ctx.moveTo(12, 2.5);
      ctx.lineTo(20.5, 7.2);
      ctx.lineTo(20.5, 16.8);
      ctx.lineTo(12, 21.5);
      ctx.lineTo(3.5, 16.8);
      ctx.lineTo(3.5, 7.2);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(3.5, 7.2);
      ctx.lineTo(12, 12);
      ctx.lineTo(20.5, 7.2);
      ctx.moveTo(12, 12);
      ctx.lineTo(12, 21.5);
      ctx.stroke();
      break;
    }
    case 'terminal': {
      ctx.beginPath();
      ctx.roundRect(3, 4, 18, 16, 2.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(7.5, 9.5);
      ctx.lineTo(10.5, 12);
      ctx.lineTo(7.5, 14.5);
      ctx.moveTo(12.5, 14.5);
      ctx.lineTo(16.5, 14.5);
      ctx.stroke();
      break;
    }
    case 'globe': {
      ctx.beginPath();
      ctx.arc(12, 12, 9.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(12, 12, 4.2, 9.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(2.8, 12);
      ctx.lineTo(21.2, 12);
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

export async function renderIconCanvas(
  config: ApkProjectConfig,
  size: number,
  options: { round?: boolean; transparentBackground?: boolean } = {}
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.save();
  if (options.round) {
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
  }

  if (!options.transparentBackground) {
    ctx.fillStyle = config.iconBackgroundColor;
    ctx.fillRect(0, 0, size, size);
  }

  if (config.customIconDataUrl) {
    try {
      const img = await loadImage(config.customIconDataUrl);
      const pad = options.transparentBackground ? size * 0.16 : size * 0.1;
      const drawSize = size - pad * 2;
      ctx.drawImage(img, pad, pad, drawSize, drawSize);
    } catch {
      drawGlyph(ctx, config.iconGlyph, config.iconForegroundColor, size);
    }
  } else {
    drawGlyph(
      ctx,
      config.iconGlyph,
      config.iconForegroundColor,
      size,
      options.transparentBackground ? 0.42 : 0.48
    );
  }

  ctx.restore();
  return canvas;
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to encode PNG icon'));
    }, 'image/png');
  });
}

export async function renderIconDataUrl(
  config: ApkProjectConfig,
  size = 192
): Promise<string> {
  const canvas = await renderIconCanvas(config, size);
  return canvas.toDataURL('image/png');
}

export async function renderAllAndroidMipmaps(
  config: ApkProjectConfig
): Promise<Record<string, Blob>> {
  const densities: Array<{ folder: string; size: number }> = [
    { folder: 'mipmap-mdpi', size: 48 },
    { folder: 'mipmap-hdpi', size: 72 },
    { folder: 'mipmap-xhdpi', size: 96 },
    { folder: 'mipmap-xxhdpi', size: 144 },
    { folder: 'mipmap-xxxhdpi', size: 192 },
  ];

  const assets: Record<string, Blob> = {};

  for (const { folder, size } of densities) {
    const square = await renderIconCanvas(config, size, { round: false });
    const round = await renderIconCanvas(config, size, { round: true });
    const fg = await renderIconCanvas(config, Math.round(size * 1.5), {
      transparentBackground: true,
    });

    assets[`app/src/main/res/${folder}/ic_launcher.png`] = await canvasToBlob(square);
    assets[`app/src/main/res/${folder}/ic_launcher_round.png`] = await canvasToBlob(round);
    assets[`app/src/main/res/${folder}/ic_launcher_foreground.png`] = await canvasToBlob(fg);
  }

  const playIcon = await renderIconCanvas(config, 512, { round: false });
  assets['store-assets/ic_launcher_512.png'] = await canvasToBlob(playIcon);

  return assets;
}
