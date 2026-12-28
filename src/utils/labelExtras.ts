/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface LabelExtrasConfig {
  showExpiry: boolean;
  expiryLabel: string;
  expiryValue: string;
  expiryBlankBox: boolean;
  expiryX: number; // % from left (0..100)
  expiryY: number; // % from top (0..100)
  expiryScale: number; // 0.6..1.6
  showBarcode: boolean;
  barcodeValue: string;
  barcodeX: number; // % from left (0..100)
  barcodeY: number; // % from top (0..100)
  barcodeScale: number; // 0.6..1.6
  cornerRadiusMm?: number; // 0..20 mm (rounded label corners)
}

export const DEFAULT_LABEL_EXTRAS: LabelExtrasConfig = {
  showExpiry: false,
  expiryLabel: 'CAD:',
  expiryValue: '12/2027',
  expiryBlankBox: false,
  expiryX: 5,
  expiryY: 80,
  expiryScale: 1,
  showBarcode: false,
  barcodeValue: '7501234567890',
  barcodeX: 58,
  barcodeY: 74,
  barcodeScale: 1,
  cornerRadiusMm: 0,
};

/**
 * Converts a corner radius in millimeters to target units (e.g. inches when unitsPerInch=1, px when unitsPerInch=300),
 * clamped so it never exceeds half of the smallest label edge.
 */
export function getClampedCornerRadius(
  labelWUnits: number,
  labelHUnits: number,
  radiusMm: number | undefined,
  unitsPerInch: number
): number {
  const safeMm = Number.isFinite(Number(radiusMm)) ? Math.max(0, Number(radiusMm)) : 0;
  if (safeMm <= 0) return 0;
  const rawUnits = (safeMm / 25.4) * unitsPerInch;
  return Math.min(rawUnits, Math.min(labelWUnits, labelHUnits) / 2);
}

/**
 * Standard Code 128 bar-width patterns (indices 0..106).
 * Each string represents alternating bar / space widths (1..4 modules).
 */
const CODE128_PATTERNS: string[] = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312',
  '132212', '221213', '221312', '231212', '112232', '122132', '122231', '113222',
  '123122', '123221', '223211', '221132', '221231', '213212', '223112', '312131',
  '311222', '321122', '321221', '312212', '322112', '322211', '212123', '212321',
  '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121',
  '313121', '211331', '231131', '213113', '213311', '213131', '311123', '311321',
  '331121', '312113', '312311', '332111', '314111', '221411', '431111', '111224',
  '111422', '121124', '121421', '141122', '141221', '112214', '112412', '122114',
  '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112',
  '421211', '212141', '214121', '412121', '111143', '111341', '131141', '114113',
  '114311', '411113', '411311', '113141', '114131', '311141', '411131', '211412',
  '211214', '211232', '2331112',
];

export interface BarcodeBar {
  x: number; // module offset from 0
  w: number; // width in modules
}

export interface EncodedBarcode {
  bars: BarcodeBar[];
  totalModules: number;
  text: string;
}

/**
 * Encodes ASCII printable text into Code 128B bars + mod-103 checksum.
 */
export function encodeCode128B(rawText: string): EncodedBarcode {
  const sanitized =
    (rawText || '7501234567890').replace(/[^\x20-\x7E]/g, '').slice(0, 24) ||
    '7501234567890';

  const codes: number[] = [104]; // Start Code B
  let checksum = 104;

  for (let i = 0; i < sanitized.length; i++) {
    const code = sanitized.charCodeAt(i) - 32;
    const clamped = code >= 0 && code <= 94 ? code : 16;
    codes.push(clamped);
    checksum += clamped * (i + 1);
  }

  codes.push(checksum % 103);
  codes.push(106);

  const bars: BarcodeBar[] = [];
  let cursor = 0;

  for (const symbolCode of codes) {
    const pattern = CODE128_PATTERNS[symbolCode] ?? CODE128_PATTERNS[0];
    for (let idx = 0; idx < pattern.length; idx++) {
      const width = Number(pattern[idx]);
      if (idx % 2 === 0) {
        bars.push({ x: cursor, w: width });
      }
      cursor += width;
    }
  }

  return {
    bars,
    totalModules: cursor,
    text: sanitized,
  };
}

/**
 * Computes exact rect inside a label of size (labelW, labelH) for the expiry box and barcode.
 */
export function computeInsideExtrasRects(
  labelW: number,
  labelH: number,
  extras: LabelExtrasConfig
) {
  const minDim = Math.min(labelW, labelH);

  const expScale = extras.expiryScale || 1;
  const expW = Math.min(labelW * 0.9, Math.max(labelW * 0.24, minDim * 0.68) * expScale);
  const expH = Math.min(labelH * 0.35, Math.max(labelH * 0.11, minDim * 0.16) * expScale);
  const expMaxX = Math.max(0, labelW - expW);
  const expMaxY = Math.max(0, labelH - expH);
  const expX = (Math.min(100, Math.max(0, extras.expiryX ?? 5)) / 100) * expMaxX;
  const expY = (Math.min(100, Math.max(0, extras.expiryY ?? 80)) / 100) * expMaxY;

  const barScale = extras.barcodeScale || 1;
  const barW = Math.min(labelW * 0.9, Math.max(labelW * 0.28, minDim * 0.84) * barScale);
  const barH = Math.min(labelH * 0.45, Math.max(labelH * 0.16, minDim * 0.23) * barScale);
  const barMaxX = Math.max(0, labelW - barW);
  const barMaxY = Math.max(0, labelH - barH);
  const barX = (Math.min(100, Math.max(0, extras.barcodeX ?? 58)) / 100) * barMaxX;
  const barY = (Math.min(100, Math.max(0, extras.barcodeY ?? 74)) / 100) * barMaxY;

  return {
    expiryRect: { x: expX, y: expY, w: expW, h: expH },
    barcodeRect: { x: barX, y: barY, w: barW, h: barH },
  };
}

/**
 * Draws a crisp Code 128B barcode inside (x, y, w, h) on a Canvas 2D context.
 */
export function drawBarcodeOnCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  value: string,
  options?: { drawBackground?: boolean; fontScale?: number }
) {
  const encoded = encodeCode128B(value);
  const drawBg = options?.drawBackground ?? true;

  ctx.save();
  if (drawBg) {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, Math.min(h * 0.12, 6));
    ctx.fill();
  }

  const quietX = w * 0.05;
  const innerW = w - quietX * 2;
  const textH = Math.max(h * 0.24, 6);
  const barsTop = y + h * 0.08;
  const barsH = Math.max(h - textH - h * 0.14, 4);
  const modW = innerW / encoded.totalModules;

  ctx.fillStyle = '#0F172A';
  for (const bar of encoded.bars) {
    ctx.fillRect(x + quietX + bar.x * modW, barsTop, Math.max(bar.w * modW, 0.5), barsH);
  }

  const fontSize = Math.min(
    textH * (options?.fontScale ?? 0.85),
    (innerW / Math.max(encoded.text.length, 6)) * 1.45
  );
  ctx.font = `700 ${fontSize}px "JetBrains Mono", "Courier New", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText(encoded.text, x + w / 2, y + h - h * 0.03);
  ctx.restore();
}

/**
 * Draws a crisp expiry date badge or blank write/stamp box inside (x, y, w, h).
 */
export function drawExpiryOnCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  extras: LabelExtrasConfig
) {
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = Math.max(h * 0.035, 1);

  const radius = Math.min(h * 0.16, 6);
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.stroke();

  const label = (extras.expiryLabel || 'CAD:').trim();
  const labelFontSize = Math.min(h * 0.42, w * 0.16);
  ctx.fillStyle = '#334155';
  ctx.font = `800 ${labelFontSize}px "Plus Jakarta Sans", Arial, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const padX = w * 0.07;
  ctx.fillText(label, x + padX, y + h * 0.52);

  const labelMetrics = ctx.measureText(label);
  const valueX = x + padX + labelMetrics.width + w * 0.04;
  const valueAreaW = Math.max(w - (valueX - x) - padX, w * 0.25);

  if (extras.expiryBlankBox) {
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = Math.max(h * 0.03, 0.8);
    ctx.beginPath();
    ctx.moveTo(valueX, y + h * 0.72);
    ctx.lineTo(valueX + valueAreaW, y + h * 0.72);
    ctx.stroke();
  } else {
    const val = (extras.expiryValue || '12/2027').trim();
    const valFontSize = Math.min(h * 0.44, (valueAreaW / Math.max(val.length, 4)) * 1.65);
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 ${valFontSize}px "JetBrains Mono", "Courier New", monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(val, valueX + valueAreaW / 2, y + h * 0.52);
  }
  ctx.restore();
}

/**
 * Draws enabled expiry & barcode directly inside the label boundary (0, 0, labelW, labelH).
 */
export function drawInsideExtrasOnCanvas(
  ctx: CanvasRenderingContext2D,
  labelW: number,
  labelH: number,
  extras: LabelExtrasConfig
) {
  if (!extras.showExpiry && !extras.showBarcode) return;
  const { expiryRect, barcodeRect } = computeInsideExtrasRects(labelW, labelH, extras);

  if (extras.showExpiry) {
    drawExpiryOnCanvas(
      ctx,
      expiryRect.x,
      expiryRect.y,
      expiryRect.w,
      expiryRect.h,
      extras
    );
  }

  if (extras.showBarcode) {
    drawBarcodeOnCanvas(
      ctx,
      barcodeRect.x,
      barcodeRect.y,
      barcodeRect.w,
      barcodeRect.h,
      extras.barcodeValue
    );
  }
}
