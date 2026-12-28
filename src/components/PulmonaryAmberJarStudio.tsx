/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { jsPDF } from 'jspdf';
import { Download, Check, Scissors, RotateCw, Maximize2, Upload, Trash2, X, ImagePlus } from 'lucide-react';
import {
  DEFAULT_LABEL_EXTRAS,
  drawBarcodeOnCanvas,
  drawExpiryOnCanvas,
  getClampedCornerRadius,
  type LabelExtrasConfig,
} from '../utils/labelExtras';
import { BarcodeSvg, ExpiryBadgeSvg, LabelExtrasControls } from './LabelExtrasSvg';

export type PulmonarySheetMode = '50grs' | '100grs' | 'mixed';
export type PulmonaryOrientation = 'horizontal' | 'rotated90';

interface PulmonarySizePreset {
  id: string;
  label: string;
  wIn: number;
  hIn: number;
}

const PULMONARY_SIZE_PRESETS: PulmonarySizePreset[] = [
  {
    id: 'wrap-compacto',
    label: 'Estándar ámbar 50g (3.60" × 1.65" / 9.1 × 4.2 cm)',
    wIn: 3.6,
    hIn: 1.65,
  },
  {
    id: 'wrap-mediano',
    label: 'Mediano ámbar 100g (4.50" × 1.95" / 11.4 × 5.0 cm)',
    wIn: 4.5,
    hIn: 1.95,
  },
  {
    id: 'wrap-completo',
    label: 'Faja amplia envolvente (5.40" × 1.85" / 13.7 × 4.7 cm)',
    wIn: 5.4,
    hIn: 1.85,
  },
];

const SHEET_W_IN = 12;
const SHEET_H_IN = 18;
const PRINT_DPI = 300;
const COMPANY_LOGO_SRC = '/assets/aistudio/image_6d896d4f.png';
const TUBE_5G_REF_SRC = '/assets/aistudio/image_55dcb5f9.png';

const PULMONARY_MOCKUP_50 = {
  id: 'pulmonar-ambar-50grs',
  title: 'Ungüento Pulmonar del Viejito John · Frasco Ámbar 50 grs',
  imageSrc: '/src/assets/images/pulmonar_ambar_50grs_v2_1796539606759.jpg',
  downloadName: 'unguento-pulmonar-ambar-50grs.jpg',
  dimensionsNote: 'Frasco vidrio ámbar compacto tapa negra · Cont. Neto 50 grs',
};

const PULMONARY_MOCKUP_100 = {
  id: 'pulmonar-ambar-100grs',
  title: 'Ungüento Pulmonar del Viejito John · Frasco Ámbar 100 grs',
  imageSrc: '/src/assets/images/pulmonar_ambar_100grs_v2_1796539607406.jpg',
  downloadName: 'unguento-pulmonar-ambar-100grs.jpg',
  dimensionsNote: 'Frasco vidrio ámbar grande tapa negra · Cont. Neto 100 grs',
};

const PULMONARY_TUBE_5G = {
  id: 'pulmonar-tubo-5grs',
  title: 'Ungüento Pulmonar del Viejito John · Tubo Original 5 grs',
  imageSrc: TUBE_5G_REF_SRC,
  downloadName: 'unguento-pulmonar-tubo-5grs.png',
  dimensionsNote: 'Referencia original · Tubo 5 grs etiqueta azul celeste',
};

interface PulmonaryAmberJarStudioProps {
  onOpenLightbox: (asset: {
    id: string;
    title: string;
    imageSrc: string;
    downloadName: string;
    dimensionsNote: string;
  }) => void;
  embedded?: boolean;
  customProductSrc?: string | null;
  onChangeProductSrc?: (src: string | null) => void;
  onDeleteTemplate?: () => void;
}

/**
 * Extracts the official VJ.Lab maple-leaf + wordmark lockup with a clean
 * transparent background while preserving the solid maple leaf interior and
 * keeping the leaf stem centered over the dot between J and L.
 */
function buildTransparentLogo(img: HTMLImageElement): {
  dataUrl: string;
  canvas: HTMLCanvasElement;
} {
  const srcW = img.naturalWidth;
  const srcH = img.naturalHeight;

  const fullX = Math.round(srcW * 0.038);
  const fullY = Math.round(srcH * 0.049);
  const fullW = Math.round(srcW * 0.948);
  const fullH = Math.round(srcH * 0.908);

  const canvas = document.createElement('canvas');
  canvas.width = fullW;
  canvas.height = fullH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { dataUrl: COMPANY_LOGO_SRC, canvas };

  ctx.drawImage(img, fullX, fullY, fullW, fullH, 0, 0, fullW, fullH);
  const imageData = ctx.getImageData(0, 0, fullW, fullH);
  const data = imageData.data;

  const visited = new Uint8Array(fullW * fullH);
  const isBg = new Uint8Array(fullW * fullH);
  const queue = new Int32Array(fullW * fullH);
  let head = 0;
  let tail = 0;

  const isLightNeutral = (idx: number) => {
    const p = idx * 4;
    const minC = Math.min(data[p], data[p + 1], data[p + 2]);
    const maxC = Math.max(data[p], data[p + 1], data[p + 2]);
    return minC >= 205 && maxC - minC <= 26;
  };

  const enqueue = (x: number, y: number) => {
    const idx = y * fullW + x;
    if (visited[idx]) return;
    visited[idx] = 1;
    if (isLightNeutral(idx)) {
      isBg[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < fullW; x++) {
    enqueue(x, 0);
    enqueue(x, fullH - 1);
  }
  for (let y = 0; y < fullH; y++) {
    enqueue(0, y);
    enqueue(fullW - 1, y);
  }

  while (head < tail) {
    const curr = queue[head++];
    const cx = curr % fullW;
    const cy = (curr - cx) / fullW;
    if (cx > 0) enqueue(cx - 1, cy);
    if (cx < fullW - 1) enqueue(cx + 1, cy);
    if (cy > 0) enqueue(cx, cy - 1);
    if (cy < fullH - 1) enqueue(cx, cy + 1);
  }

  const textBandStartY = Math.round(fullH * 0.62);
  for (let y = 0; y < fullH; y++) {
    for (let x = 0; x < fullW; x++) {
      const i = y * fullW + x;
      const p = i * 4;
      const minC = Math.min(data[p], data[p + 1], data[p + 2]);
      const maxC = Math.max(data[p], data[p + 1], data[p + 2]);
      const isLetterCounter = y >= textBandStartY && minC >= 225 && maxC - minC <= 20;
      if (isBg[i] || isLetterCounter) {
        data[p + 3] = 0;
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return { dataUrl: canvas.toDataURL('image/png'), canvas };
}

/**
 * Draws the horizontal Ungüento Pulmonar wrap-around label (natural space 540 x 240)
 * matching the 5 grs tube design adapted for 50 grs and 100 grs amber glass jars.
 */
function drawPulmonaryLabelOnCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  weightText: '50 grs' | '100 grs',
  logoCanvas: HTMLCanvasElement | null,
  extras: LabelExtrasConfig = DEFAULT_LABEL_EXTRAS
) {
  const sx = w / 540;
  const sy = h / 240;

  ctx.save();
  ctx.scale(sx, sy);

  // 1. Sky-blue celeste gradient with slightly rounded die-cut corners
  ctx.beginPath();
  ctx.roundRect(0, 0, 540, 240, 18);
  ctx.clip();

  const grad = ctx.createLinearGradient(0, 0, 540, 20);
  grad.addColorStop(0, '#86CEE8');
  grad.addColorStop(0.55, '#A8DDF1');
  grad.addColorStop(1, '#C9EBF8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 540, 240);

  ctx.strokeStyle = 'rgba(14, 116, 144, 0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(1, 1, 538, 238, 17);
  ctx.stroke();

  // 2. Left panel: three red symptom checkboxes matching the 5 grs tube
  const symptomGroups = [
    { y: 31, lines: ['congestión', 'nasal,'] },
    { y: 74, lines: ['tos,'] },
    { y: 100, lines: ['síntomas', 'del resfriado'] },
  ];

  for (const grp of symptomGroups) {
    ctx.strokeStyle = '#DF4622';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(20, grp.y - 10, 11, 11);

    ctx.beginPath();
    ctx.moveTo(22, grp.y - 4.5);
    ctx.lineTo(25.5, grp.y - 1);
    ctx.lineTo(32.5, grp.y - 10.5);
    ctx.strokeStyle = '#DF4622';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.fillStyle = '#111827';
    ctx.font = '600 12.5px "DM Sans", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    grp.lines.forEach((line, idx) => {
      ctx.fillText(line, 37, grp.y + idx * 15);
    });
  }

  // Official VJ.Lab company logo (more compact & discreet at bottom-left)
  if (logoCanvas) {
    ctx.drawImage(logoCanvas, 24, 178, 42, 37);
  } else {
    ctx.fillStyle = '#1A1A1A';
    ctx.font = '700 10px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText('VJ.Lab', 24, 212);
  }

  // 3. Front-Center Header: "UNGÜENTO PULMONAR DEL"
  const frontCx = 344;
  ctx.save();
  ctx.translate(frontCx, 42);
  ctx.scale(0.96, 1);
  ctx.fillStyle = '#6E0F17';
  ctx.font = '800 18.5px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('UNGÜENTO PULMONAR DEL', 0, 0);
  ctx.restore();

  // 4. Bold forward-italic brick-red "VIEJITO" / "JOHN" with crisp white rim shadow
  const drawWord = (word: string, y: number, size: number) => {
    ctx.save();
    ctx.translate(frontCx, y);
    ctx.transform(1, 0, -0.2, 1, 0, 0);
    ctx.scale(1.06, 1);
    ctx.font = `900 ${size}px "Plus Jakarta Sans", "Arial Black", sans-serif`;
    ctx.textAlign = 'center';

    ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
    ctx.fillText(word, 4.4, 3.6);

    ctx.lineWidth = 2.8;
    ctx.strokeStyle = '#FFFFFF';
    ctx.strokeText(word, 2.5, 2.0);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(word, 2.5, 2.0);

    ctx.fillStyle = '#B92020';
    ctx.fillText(word, 0, 0);
    ctx.restore();
  };

  drawWord('VIEJITO', 85, 42);
  drawWord('JOHN', 124, 44);

  // 5. White rounded capsule with navy ingredients matching the 5 grs tube
  ctx.beginPath();
  ctx.roundRect(172, 137, 344, 46, 16);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  ctx.fillStyle = '#1E2785';
  ctx.font = '800 13.5px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MENTOL, EUCALIPTO,', frontCx, 157);
  ctx.fillText('ALCANFOR,', frontCx, 175);

  // 6. Optional Expiry Date & Code 128B Barcode
  if (extras.showExpiry) {
    drawExpiryOnCanvas(ctx, 74, 194, 118, 28, extras);
  }
  if (extras.showBarcode) {
    drawBarcodeOnCanvas(ctx, 198, 188, 168, 38, extras.barcodeValue);
  }

  // 7. Net Weight only (no phone number)
  ctx.fillStyle = '#111827';
  ctx.font = '800 15px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`Cont. Neto ${weightText}`, 514, 213);

  ctx.restore();
}

function renderPulmonarySheetCanvas(params: {
  cols: number;
  rows: number;
  cellWIn: number;
  cellHIn: number;
  gapIn: number;
  orientation: PulmonaryOrientation;
  mode: PulmonarySheetMode;
  showCropMarks: boolean;
  logoCanvas: HTMLCanvasElement | null;
  extras: LabelExtrasConfig;
}): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = SHEET_W_IN * PRINT_DPI;
  canvas.height = SHEET_H_IN * PRINT_DPI;

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const cellWPx = params.cellWIn * PRINT_DPI;
  const cellHPx = params.cellHIn * PRINT_DPI;
  const gapPx = params.gapIn * PRINT_DPI;

  const totalGridW = params.cols * cellWPx + Math.max(0, params.cols - 1) * gapPx;
  const totalGridH = params.rows * cellHPx + Math.max(0, params.rows - 1) * gapPx;

  const startX = (canvas.width - totalGridW) / 2;
  const startY = (canvas.height - totalGridH) / 2;
  const splitRow = Math.ceil(params.rows / 2);

  for (let r = 0; r < params.rows; r++) {
    const weightForRow: '50 grs' | '100 grs' =
      params.mode === '50grs'
        ? '50 grs'
        : params.mode === '100grs'
          ? '100 grs'
          : r < splitRow
            ? '50 grs'
            : '100 grs';

    for (let c = 0; c < params.cols; c++) {
      const x = startX + c * (cellWPx + gapPx);
      const y = startY + r * (cellHPx + gapPx);

      const radiusPx = getClampedCornerRadius(
        cellWPx,
        cellHPx,
        params.extras.cornerRadiusMm,
        PRINT_DPI
      );

      ctx.save();
      ctx.beginPath();
      if (radiusPx > 0) {
        ctx.roundRect(x, y, cellWPx, cellHPx, radiusPx);
      } else {
        ctx.rect(x, y, cellWPx, cellHPx);
      }
      ctx.clip();

      if (params.orientation === 'rotated90') {
        ctx.translate(x, y + cellHPx);
        ctx.rotate(-Math.PI / 2);
        drawPulmonaryLabelOnCanvas(
          ctx,
          cellHPx,
          cellWPx,
          weightForRow,
          params.logoCanvas,
          params.extras
        );
      } else {
        ctx.translate(x, y);
        drawPulmonaryLabelOnCanvas(
          ctx,
          cellWPx,
          cellHPx,
          weightForRow,
          params.logoCanvas,
          params.extras
        );
      }
      ctx.restore();

      if (radiusPx > 0 && params.showCropMarks) {
        ctx.save();
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([12, 9]);
        ctx.beginPath();
        ctx.roundRect(x, y, cellWPx, cellHPx, radiusPx);
        ctx.stroke();
        ctx.restore();
      }

      if (params.showCropMarks) {
        const markLen = 0.08 * PRINT_DPI;
        const offset = 0.03 * PRINT_DPI;
        ctx.strokeStyle = '#64748B';
        ctx.lineWidth = 1.5;

        ctx.beginPath();
        ctx.moveTo(x - offset - markLen, y);
        ctx.lineTo(x - offset, y);
        ctx.moveTo(x, y - offset - markLen);
        ctx.lineTo(x, y - offset);

        ctx.moveTo(x + cellWPx + offset, y);
        ctx.lineTo(x + cellWPx + offset + markLen, y);
        ctx.moveTo(x + cellWPx, y - offset - markLen);
        ctx.lineTo(x + cellWPx, y - offset);

        ctx.moveTo(x - offset - markLen, y + cellHPx);
        ctx.lineTo(x - offset, y + cellHPx);
        ctx.moveTo(x, y + cellHPx + offset);
        ctx.lineTo(x, y + cellHPx + offset + markLen);

        ctx.moveTo(x + cellWPx + offset, y + cellHPx);
        ctx.lineTo(x + cellWPx + offset + markLen, y + cellHPx);
        ctx.moveTo(x + cellWPx, y + cellHPx + offset);
        ctx.lineTo(x + cellWPx, y + cellHPx + offset + markLen);
        ctx.stroke();
      }
    }
  }

  return canvas;
}

function PulmonaryLabelSvgContent({
  weightText,
  gradientId,
  logoDataUrl,
  defineGradient = true,
  extras = DEFAULT_LABEL_EXTRAS,
}: {
  weightText: '50 grs' | '100 grs';
  gradientId: string;
  logoDataUrl: string;
  defineGradient?: boolean;
  extras?: LabelExtrasConfig;
}) {
  return (
    <g>
      {defineGradient && (
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="0.04">
            <stop offset="0%" stopColor="#86CEE8" />
            <stop offset="55%" stopColor="#A8DDF1" />
            <stop offset="100%" stopColor="#C9EBF8" />
          </linearGradient>
        </defs>
      )}

      <rect
        x="1"
        y="1"
        width="538"
        height="238"
        rx="18"
        ry="18"
        fill={`url(#${gradientId})`}
        stroke="rgba(14, 116, 144, 0.25)"
        strokeWidth="1.5"
      />

      {/* Left panel: 3 red checkboxes matching 5 grs tube */}
      {[
        { y: 31, lines: ['congestión', 'nasal,'] },
        { y: 74, lines: ['tos,'] },
        { y: 100, lines: ['síntomas', 'del resfriado'] },
      ].map((grp) => (
        <g key={grp.lines.join('-')}>
          <rect
            x="20"
            y={grp.y - 10}
            width="11"
            height="11"
            fill="none"
            stroke="#DF4622"
            strokeWidth="1.4"
          />
          <path
            d={`M22 ${grp.y - 4.5} L25.5 ${grp.y - 1} L32.5 ${grp.y - 10.5}`}
            fill="none"
            stroke="#DF4622"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {grp.lines.map((line, idx) => (
            <text
              key={line}
              x="37"
              y={grp.y + idx * 15}
              fill="#111827"
              fontSize="12.5"
              fontWeight="600"
              fontFamily="DM Sans, Arial, sans-serif"
            >
              {line}
            </text>
          ))}
        </g>
      ))}

      {/* Official VJ.Lab Company Logo (compact & discreet) */}
      <image
        href={logoDataUrl}
        x="24"
        y="178"
        width="42"
        height="37"
        preserveAspectRatio="xMidYMid meet"
      />

      {/* Front header */}
      <text
        x="344"
        y="42"
        textAnchor="middle"
        fill="#6E0F17"
        fontSize="18"
        fontWeight="800"
        fontFamily="Plus Jakarta Sans, Arial, sans-serif"
        letterSpacing="-0.3"
      >
        UNGÜENTO PULMONAR DEL
      </text>

      {/* VIEJITO */}
      <g transform="translate(344, 85) skewX(-11.5) scale(1.06, 1)">
        <text
          x="4.4"
          y="3.6"
          textAnchor="middle"
          fill="rgba(15, 23, 42, 0.24)"
          fontSize="42"
          fontWeight="900"
          fontFamily="Plus Jakarta Sans, Arial Black, sans-serif"
        >
          VIEJITO
        </text>
        <text
          x="2.5"
          y="2.0"
          textAnchor="middle"
          fill="#FFFFFF"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          fontSize="42"
          fontWeight="900"
          fontFamily="Plus Jakarta Sans, Arial Black, sans-serif"
        >
          VIEJITO
        </text>
        <text
          x="0"
          y="0"
          textAnchor="middle"
          fill="#B92020"
          fontSize="42"
          fontWeight="900"
          fontFamily="Plus Jakarta Sans, Arial Black, sans-serif"
        >
          VIEJITO
        </text>
      </g>

      {/* JOHN */}
      <g transform="translate(344, 124) skewX(-11.5) scale(1.06, 1)">
        <text
          x="4.4"
          y="3.6"
          textAnchor="middle"
          fill="rgba(15, 23, 42, 0.24)"
          fontSize="44"
          fontWeight="900"
          fontFamily="Plus Jakarta Sans, Arial Black, sans-serif"
        >
          JOHN
        </text>
        <text
          x="2.5"
          y="2.0"
          textAnchor="middle"
          fill="#FFFFFF"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          fontSize="44"
          fontWeight="900"
          fontFamily="Plus Jakarta Sans, Arial Black, sans-serif"
        >
          JOHN
        </text>
        <text
          x="0"
          y="0"
          textAnchor="middle"
          fill="#B92020"
          fontSize="44"
          fontWeight="900"
          fontFamily="Plus Jakarta Sans, Arial Black, sans-serif"
        >
          JOHN
        </text>
      </g>

      {/* White Ingredient Pill */}
      <rect x="172" y="137" width="344" height="46" rx="16" fill="#FFFFFF" />
      <text
        x="344"
        y="157"
        textAnchor="middle"
        fill="#1E2785"
        fontSize="13.5"
        fontWeight="800"
        fontFamily="Plus Jakarta Sans, Arial, sans-serif"
      >
        MENTOL, EUCALIPTO,
      </text>
      <text
        x="344"
        y="175"
        textAnchor="middle"
        fill="#1E2785"
        fontSize="13.5"
        fontWeight="800"
        fontFamily="Plus Jakarta Sans, Arial, sans-serif"
      >
        ALCANFOR,
      </text>

      {/* Optional Expiry Date & Code 128B Barcode */}
      {extras.showExpiry && (
        <ExpiryBadgeSvg x={74} y={194} w={118} h={28} extras={extras} />
      )}
      {extras.showBarcode && (
        <BarcodeSvg x={198} y={188} w={168} h={38} value={extras.barcodeValue} />
      )}

      {/* Net Weight only (no phone number) */}
      <text
        x="514"
        y="213"
        textAnchor="end"
        fill="#111827"
        fontSize="15"
        fontWeight="800"
        fontFamily="Plus Jakarta Sans, Arial, sans-serif"
      >
        Cont. Neto {weightText}
      </text>
    </g>
  );
}

export function PulmonaryAmberJarStudio({
  onOpenLightbox,
  embedded = false,
  customProductSrc,
  onChangeProductSrc,
  onDeleteTemplate,
}: PulmonaryAmberJarStudioProps) {
  const [sheetMode, setSheetMode] = useState<PulmonarySheetMode>('50grs');
  const [sizePresetId, setSizePresetId] = useState<string>('wrap-compacto');
  const [orientation, setOrientation] = useState<PulmonaryOrientation>('horizontal');
  const [gapIn, setGapIn] = useState<number>(0.15);
  const [marginIn, setMarginIn] = useState<number>(0.35);
  const [showCropMarks, setShowCropMarks] = useState<boolean>(true);
  const [extras, setExtras] = useState<LabelExtrasConfig>(DEFAULT_LABEL_EXTRAS);
  const [exportStatus, setExportStatus] = useState<
    'idle' | 'pdf50' | 'pdf100' | 'png' | 'single50' | 'single100'
  >('idle');
  const [exportedFeedback, setExportedFeedback] = useState<string | null>(null);
  const [logoDataUrl, setLogoDataUrl] = useState<string>(COMPANY_LOGO_SRC);
  const [logoCanvas, setLogoCanvas] = useState<HTMLCanvasElement | null>(null);

  function handleCustomProductUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onChangeProductSrc) return;
    const reader = new FileReader();
    reader.onload = () => onChangeProductSrc(String(reader.result));
    reader.readAsDataURL(file);
  }

  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      const cleaned = buildTransparentLogo(img);
      setLogoDataUrl(cleaned.dataUrl);
      setLogoCanvas(cleaned.canvas);
    };
    img.src = COMPANY_LOGO_SRC;
    return () => {
      cancelled = true;
    };
  }, []);

  const activeSize = useMemo(
    () =>
      PULMONARY_SIZE_PRESETS.find((s) => s.id === sizePresetId) ?? PULMONARY_SIZE_PRESETS[0],
    [sizePresetId]
  );

  // Automatically select matching label dimensions when switching 50g vs 100g template
  function handleModeChange(mode: PulmonarySheetMode) {
    setSheetMode(mode);
    if (mode === '50grs' && sizePresetId === 'wrap-mediano') {
      setSizePresetId('wrap-compacto');
    } else if (mode === '100grs' && sizePresetId === 'wrap-compacto') {
      setSizePresetId('wrap-mediano');
    }
  }

  const cellWIn = orientation === 'rotated90' ? activeSize.hIn : activeSize.wIn;
  const cellHIn = orientation === 'rotated90' ? activeSize.wIn : activeSize.hIn;

  const layout = useMemo(() => {
    const usableW = SHEET_W_IN - marginIn * 2;
    const usableH = SHEET_H_IN - marginIn * 2;
    const cols = Math.max(1, Math.floor((usableW + gapIn) / (cellWIn + gapIn)));
    const rows = Math.max(1, Math.floor((usableH + gapIn) / (cellHIn + gapIn)));
    const totalGridW = cols * cellWIn + Math.max(0, cols - 1) * gapIn;
    const totalGridH = rows * cellHIn + Math.max(0, rows - 1) * gapIn;
    const startX = (SHEET_W_IN - totalGridW) / 2;
    const startY = (SHEET_H_IN - totalGridH) / 2;
    const splitRow = Math.ceil(rows / 2);

    const count50 =
      sheetMode === '50grs'
        ? cols * rows
        : sheetMode === '100grs'
          ? 0
          : cols * splitRow;
    const count100 =
      sheetMode === '100grs'
        ? cols * rows
        : sheetMode === '50grs'
          ? 0
          : cols * (rows - splitRow);

    return {
      cols,
      rows,
      totalLabels: cols * rows,
      count50,
      count100,
      splitRow,
      startX,
      startY,
    };
  }, [cellWIn, cellHIn, gapIn, marginIn, sheetMode]);

  async function handleExportPdfForProduct(targetMode: '50grs' | '100grs') {
    const statusKey = targetMode === '50grs' ? 'pdf50' : 'pdf100';
    if (exportStatus !== 'idle') return;
    setExportStatus(statusKey);
    try {
      await new Promise((r) => setTimeout(r, 40));
      const presetForProduct =
        targetMode === '50grs'
          ? PULMONARY_SIZE_PRESETS[0]
          : PULMONARY_SIZE_PRESETS[1];
      const wIn = orientation === 'rotated90' ? presetForProduct.hIn : presetForProduct.wIn;
      const hIn = orientation === 'rotated90' ? presetForProduct.wIn : presetForProduct.hIn;
      const usableW = SHEET_W_IN - marginIn * 2;
      const usableH = SHEET_H_IN - marginIn * 2;
      const cols = Math.max(1, Math.floor((usableW + gapIn) / (wIn + gapIn)));
      const rows = Math.max(1, Math.floor((usableH + gapIn) / (hIn + gapIn)));

      const canvas = renderPulmonarySheetCanvas({
        cols,
        rows,
        cellWIn: wIn,
        cellHIn: hIn,
        gapIn,
        orientation,
        mode: targetMode,
        showCropMarks,
        logoCanvas,
        extras,
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'in',
        format: [SHEET_W_IN, SHEET_H_IN],
        compress: true,
      });
      pdf.addImage(imgData, 'PNG', 0, 0, SHEET_W_IN, SHEET_H_IN);
      pdf.save(`plantilla-unguento-pulmonar-ambar-${targetMode}-12x18.pdf`);
      setExportedFeedback(statusKey);
      window.setTimeout(() => setExportedFeedback(null), 2500);
    } finally {
      setExportStatus('idle');
    }
  }

  async function handleExportPng() {
    if (exportStatus !== 'idle') return;
    setExportStatus('png');
    try {
      await new Promise((r) => setTimeout(r, 40));
      const canvas = renderPulmonarySheetCanvas({
        cols: layout.cols,
        rows: layout.rows,
        cellWIn,
        cellHIn,
        gapIn,
        orientation,
        mode: sheetMode,
        showCropMarks,
        logoCanvas,
        extras,
      });

      const link = document.createElement('a');
      link.download = `plantilla-unguento-pulmonar-ambar-${sheetMode}-12x18-300dpi.png`;
      link.href = canvas.toDataURL('image/png');
      document.body.appendChild(link);
      link.click();
      link.remove();
      setExportedFeedback('png');
      window.setTimeout(() => setExportedFeedback(null), 2500);
    } finally {
      setExportStatus('idle');
    }
  }

  function handleExportSingleFlat(weight: '50 grs' | '100 grs') {
    const key = weight === '50 grs' ? 'single50' : 'single100';
    if (exportStatus !== 'idle') return;
    setExportStatus(key);
    try {
      const preset =
        weight === '50 grs' ? PULMONARY_SIZE_PRESETS[0] : PULMONARY_SIZE_PRESETS[1];
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(preset.wIn * 600);
      canvas.height = Math.round(preset.hIn * 600);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        drawPulmonaryLabelOnCanvas(ctx, canvas.width, canvas.height, weight, logoCanvas, extras);
      }
      const link = document.createElement('a');
      link.download = `etiqueta-unguento-pulmonar-ambar-${weight.replace(' ', '')}-600dpi.png`;
      link.href = canvas.toDataURL('image/png');
      document.body.appendChild(link);
      link.click();
      link.remove();
      setExportedFeedback(key);
      window.setTimeout(() => setExportedFeedback(null), 2200);
    } finally {
      setExportStatus('idle');
    }
  }

  async function handleDownloadMockup(mockup: typeof PULMONARY_MOCKUP_50) {
    try {
      const res = await fetch(mockup.imageSrc);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = mockup.downloadName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      const link = document.createElement('a');
      link.href = mockup.imageSrc;
      link.download = mockup.downloadName;
      document.body.appendChild(link);
      link.click();
      link.remove();
    }
    setExportedFeedback(mockup.id);
    window.setTimeout(() => setExportedFeedback(null), 2200);
  }

  const cells = useMemo(() => {
    const list: { key: string; x: number; y: number; weight: '50 grs' | '100 grs' }[] = [];
    for (let r = 0; r < layout.rows; r++) {
      const weight: '50 grs' | '100 grs' =
        sheetMode === '50grs'
          ? '50 grs'
          : sheetMode === '100grs'
            ? '100 grs'
            : r < layout.splitRow
              ? '50 grs'
              : '100 grs';

      for (let c = 0; c < layout.cols; c++) {
        list.push({
          key: `${r}-${c}`,
          x: layout.startX + c * (cellWIn + gapIn),
          y: layout.startY + r * (cellHIn + gapIn),
          weight,
        });
      }
    }
    return list;
  }, [layout, cellWIn, cellHIn, gapIn, sheetMode]);

  const content = (
    <div className={embedded ? 'space-y-10' : 'max-w-6xl mx-auto px-6 py-14 lg:py-16 space-y-12'}>
        {/* Top Heading + Dedicated PDF Exports for Each New Product */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
              <span>Ungüento Pulmonar del Viejito John</span>
              <span aria-hidden="true">·</span>
              <span>Vidrio ámbar 50 y 100 grs</span>
              <span aria-hidden="true">·</span>
              <span>Etiqueta celeste original</span>
              <span aria-hidden="true">·</span>
              <span>Plantilla 12 × 18" por producto</span>
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-[1.15] [text-wrap:balance]">
              Ungüento Pulmonar en frasco ámbar (50 y 100 grs) con plantilla individual
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Nuevas presentaciones en envase de vidrio ámbar con tapa negra conservando la etiqueta azul celeste del tubo de 5 grs, listas para descarga junto con una plantilla de impresión 12 × 18" dedicada para cada presentación.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleExportPdfForProduct('50grs')}
              disabled={exportStatus !== 'idle'}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
            >
              {exportedFeedback === 'pdf50' ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>PDF 50 grs listo</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {exportStatus === 'pdf50' ? 'Generando...' : 'PDF 12×18" (50 grs)'}
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleExportPdfForProduct('100grs')}
              disabled={exportStatus !== 'idle'}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
            >
              {exportedFeedback === 'pdf100' ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>PDF 100 grs listo</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {exportStatus === 'pdf100' ? 'Generando...' : 'PDF 12×18" (100 grs)'}
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleExportPng}
              disabled={exportStatus !== 'idle'}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
            >
              {exportedFeedback === 'png' ? (
                <>
                  <Check className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                  <span>PNG descargado</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>{exportStatus === 'png' ? 'Generando PNG...' : 'PNG 300 DPI'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Optional Embedded Product Image Edit & Delete Bar */}
        {(onChangeProductSrc || onDeleteTemplate) && (
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-14 h-14 rounded-xl bg-white border border-slate-200 p-1.5 flex items-center justify-center overflow-hidden shrink-0">
                {customProductSrc === null ? (
                  <ImagePlus className="w-6 h-6 text-slate-300" aria-hidden="true" />
                ) : (
                  <img
                    src={customProductSrc || PULMONARY_MOCKUP_50.imageSrc}
                    alt="Imagen del producto Ungüento Pulmonar Ámbar"
                    className="w-full h-full object-contain"
                  />
                )}
              </div>
              <div className="min-w-0">
                <span className="block text-xs font-semibold text-emerald-800">
                  Imagen del producto en plantilla
                </span>
                <span className="block text-xs text-slate-600 truncate">
                  {customProductSrc === null
                    ? 'Sin imagen personalizada asignada'
                    : 'Puedes cambiar la foto o eliminar esta plantilla'}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onChangeProductSrc && (
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer transition-colors">
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{customProductSrc === null ? 'Subir imagen' : 'Cambiar imagen'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleCustomProductUpload}
                    className="sr-only"
                  />
                </label>
              )}

              {onChangeProductSrc && customProductSrc !== null && (
                <button
                  type="button"
                  onClick={() => onChangeProductSrc(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-700 bg-white border border-rose-200 hover:bg-rose-50 rounded-lg cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Quitar imagen</span>
                </button>
              )}

              {onDeleteTemplate && (
                <button
                  type="button"
                  onClick={onDeleteTemplate}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer transition-colors"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Eliminar plantilla</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Row 1: Original 5g Tube Reference + Two New Amber Jar Mockups (50 grs and 100 grs) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Reference 5g Tube Card */}
          <article className="lg:col-span-2 bg-slate-50/70 border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
            <button
              type="button"
              onClick={() => onOpenLightbox(PULMONARY_TUBE_5G)}
              aria-label="Ampliar referencia tubo original 5 grs"
              className="relative aspect-3/4 w-full bg-white p-4 flex items-center justify-center border-b border-slate-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-emerald-800"
            >
              <img
                src={TUBE_5G_REF_SRC}
                alt={PULMONARY_TUBE_5G.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain"
              />
            </button>
            <div className="p-4 flex-1 flex flex-col justify-between gap-2">
              <div className="space-y-1">
                <p className="text-xs font-medium text-slate-500 tabular-nums">
                  Original · 5 grs
                </p>
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Tubo celeste
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Base gráfica de referencia.
                </p>
              </div>
            </div>
          </article>

          {/* 50g & 100g Amber Jars */}
          {[PULMONARY_MOCKUP_50, PULMONARY_MOCKUP_100].map((mockup) => {
            const is50 = mockup.id === 'pulmonar-ambar-50grs';
            return (
              <article
                key={mockup.id}
                className="lg:col-span-5 bg-slate-50/70 border border-slate-200 rounded-2xl overflow-hidden flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => onOpenLightbox(mockup)}
                  aria-label={`Ampliar ${mockup.title}`}
                  className="relative aspect-square w-full bg-white p-6 flex items-center justify-center border-b border-slate-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-emerald-800"
                >
                  <img
                    src={mockup.imageSrc}
                    alt={mockup.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                </button>

                <div className="p-5 flex items-center justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs font-semibold text-emerald-800 tabular-nums">
                      {is50 ? 'Nuevo producto · 50 grs' : 'Nuevo producto · 100 grs'}
                    </p>
                    <h3 className="font-display text-base font-semibold text-slate-900 truncate">
                      {mockup.dimensionsNote}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleDownloadMockup(mockup)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {exportedFeedback === mockup.id ? (
                        <>
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Descargada</span>
                        </>
                      ) : (
                        <>
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>JPG</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenLightbox(mockup)}
                      aria-label={`Ampliar ${mockup.title}`}
                      className="p-2 text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                    >
                      <Maximize2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Row 2: Flat Cut-Ready Label Previews + Imposition Controls Left, Live 12x18 Sheet Right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Individual Cut-Ready Labels + Controls */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-4">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Etiquetas individuales en alta resolución (50 grs y 100 grs)
              </h3>

              <div className="space-y-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      Etiqueta Frasco Ámbar 50 grs (3.60" × 1.65")
                    </span>
                    <button
                      type="button"
                      onClick={() => handleExportSingleFlat('50 grs')}
                      className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:text-emerald-950 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Download className="w-3 h-3" aria-hidden="true" />
                      <span>
                        {exportedFeedback === 'single50' ? 'Descargada' : 'PNG 600 DPI'}
                      </span>
                    </button>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-lg p-2">
                    <svg
                      viewBox="0 0 540 240"
                      className="w-full h-auto rounded-xs"
                      role="img"
                      aria-label="Etiqueta plana Ungüento Pulmonar frasco ámbar 50 grs"
                    >
                      <PulmonaryLabelSvgContent
                        weightText="50 grs"
                        gradientId="pulmonary-flat-50"
                        logoDataUrl={logoDataUrl}
                        extras={extras}
                      />
                    </svg>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      Etiqueta Frasco Ámbar 100 grs (4.50" × 1.95")
                    </span>
                    <button
                      type="button"
                      onClick={() => handleExportSingleFlat('100 grs')}
                      className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:text-emerald-950 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Download className="w-3 h-3" aria-hidden="true" />
                      <span>
                        {exportedFeedback === 'single100' ? 'Descargada' : 'PNG 600 DPI'}
                      </span>
                    </button>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-lg p-2">
                    <svg
                      viewBox="0 0 540 240"
                      className="w-full h-auto rounded-xs"
                      role="img"
                      aria-label="Etiqueta plana Ungüento Pulmonar frasco ámbar 100 grs"
                    >
                      <PulmonaryLabelSvgContent
                        weightText="100 grs"
                        gradientId="pulmonary-flat-100"
                        logoDataUrl={logoDataUrl}
                        extras={extras}
                      />
                    </svg>
                  </div>
                </div>
              </div>
            </div>

            {/* Imposition Controls */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
              {/* Dedicated Template Mode per New Product */}
              <div className="space-y-2">
                <span className="block text-xs font-semibold text-slate-700">
                  Plantilla 12 × 18" por producto
                </span>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg">
                  {(
                    [
                      { id: '50grs', label: 'Plantilla 50 grs' },
                      { id: '100grs', label: 'Plantilla 100 grs' },
                      { id: 'mixed', label: 'Mixta 50 + 100' },
                    ] as const
                  ).map((opt) => {
                    const active = sheetMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleModeChange(opt.id)}
                        className={`px-2 py-1.5 text-xs font-medium rounded-md transition-all cursor-pointer truncate tabular-nums ${
                          active
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Label Size Preset */}
              <div className="space-y-2">
                <label
                  htmlFor="pulmonary-size-select"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Medida de etiqueta en pliego
                </label>
                <select
                  id="pulmonary-size-select"
                  value={sizePresetId}
                  onChange={(e) => setSizePresetId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus-visible:outline-2 focus-visible:outline-emerald-800"
                >
                  {PULMONARY_SIZE_PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Orientation */}
              <div className="space-y-2">
                <span className="block text-xs font-semibold text-slate-700">
                  Acomodo en la hoja
                </span>
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setOrientation('horizontal')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all cursor-pointer whitespace-nowrap ${
                      orientation === 'horizontal'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Horizontal directa
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrientation('rotated90')}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-all cursor-pointer whitespace-nowrap ${
                      orientation === 'rotated90'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Vertical 90°</span>
                  </button>
                </div>
              </div>

              {/* Spacing & Margins */}
              <div className="grid grid-cols-2 gap-4 pt-1">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="pulmonary-gap-range"
                      className="font-medium text-slate-700"
                    >
                      Separación
                    </label>
                    <span className="text-slate-500 tabular-nums">{gapIn.toFixed(2)}"</span>
                  </div>
                  <input
                    id="pulmonary-gap-range"
                    type="range"
                    min="0"
                    max="0.35"
                    step="0.05"
                    value={gapIn}
                    onChange={(e) => setGapIn(parseFloat(e.target.value))}
                    className="w-full accent-emerald-800 cursor-pointer"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="pulmonary-margin-range"
                      className="font-medium text-slate-700"
                    >
                      Margen hoja
                    </label>
                    <span className="text-slate-500 tabular-nums">{marginIn.toFixed(2)}"</span>
                  </div>
                  <input
                    id="pulmonary-margin-range"
                    type="range"
                    min="0.2"
                    max="0.75"
                    step="0.05"
                    value={marginIn}
                    onChange={(e) => setMarginIn(parseFloat(e.target.value))}
                    className="w-full accent-emerald-800 cursor-pointer"
                  />
                </div>
              </div>

              {/* Expiry Date & Barcode */}
              <LabelExtrasControls extras={extras} onChange={setExtras} />

              {/* Crop marks + Count */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => setShowCropMarks((v) => !v)}
                  className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 hover:text-slate-900 cursor-pointer"
                >
                  <Scissors className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                  <span>Guías de corte: {showCropMarks ? 'Activadas' : 'Ocultas'}</span>
                </button>

                <span className="text-xs font-semibold text-emerald-800 tabular-nums">
                  {layout.cols} × {layout.rows} = {layout.totalLabels} etiquetas
                </span>
              </div>
            </div>
          </div>

          {/* Right: Live 12 x 18 inch Sheet Preview */}
          <div className="lg:col-span-7 bg-slate-100 border border-slate-200 rounded-2xl p-5 sm:p-8 flex flex-col items-center">
            <div className="w-full flex flex-wrap items-center justify-between gap-4 mb-4 text-xs text-slate-600 tabular-nums">
              <span className="font-semibold text-slate-800">
                Plantilla 12.00" × 18.00" (30.48 × 45.72 cm)
              </span>
              <span>
                {sheetMode === 'mixed'
                  ? `${layout.count50} de 50 grs + ${layout.count100} de 100 grs`
                  : `${layout.totalLabels} etiquetas (${sheetMode === '50grs' ? '50 grs' : '100 grs'})`}
                {' · '}
                {cellWIn.toFixed(2)}" × {cellHIn.toFixed(2)}"
              </span>
            </div>

            <div className="w-full max-w-[460px] bg-white shadow-md border border-slate-300">
              <svg
                viewBox={`0 0 ${SHEET_W_IN} ${SHEET_H_IN}`}
                className="w-full h-auto block"
                role="img"
                aria-label={`Plantilla de ${layout.totalLabels} etiquetas para Ungüento Pulmonar en frasco ámbar de ${sheetMode} en hoja de 12 por 18 pulgadas`}
              >
                <defs>
                  <linearGradient id="pulmonary-sheet-grad" x1="0" y1="0" x2="1" y2="0.04">
                    <stop offset="0%" stopColor="#86CEE8" />
                    <stop offset="55%" stopColor="#A8DDF1" />
                    <stop offset="100%" stopColor="#C9EBF8" />
                  </linearGradient>
                  <symbol id="pulmonary-label-50" viewBox="0 0 540 240">
                    <PulmonaryLabelSvgContent
                      weightText="50 grs"
                      gradientId="pulmonary-sheet-grad"
                      logoDataUrl={logoDataUrl}
                      defineGradient={false}
                      extras={extras}
                    />
                  </symbol>
                  <symbol id="pulmonary-label-100" viewBox="0 0 540 240">
                    <PulmonaryLabelSvgContent
                      weightText="100 grs"
                      gradientId="pulmonary-sheet-grad"
                      logoDataUrl={logoDataUrl}
                      defineGradient={false}
                      extras={extras}
                    />
                  </symbol>
                </defs>

                <rect x="0" y="0" width={SHEET_W_IN} height={SHEET_H_IN} fill="#FFFFFF" />

                {cells.map((cell) => {
                  const symbolRef =
                    cell.weight === '50 grs' ? '#pulmonary-label-50' : '#pulmonary-label-100';
                  const rIn = getClampedCornerRadius(
                    cellWIn,
                    cellHIn,
                    extras.cornerRadiusMm,
                    1
                  );
                  const clipId = `pulm-clip-${cell.key}`;
                  return (
                    <g key={cell.key}>
                      {rIn > 0 && (
                        <defs>
                          <clipPath id={clipId}>
                            <rect
                              x={cell.x}
                              y={cell.y}
                              width={cellWIn}
                              height={cellHIn}
                              rx={rIn}
                              ry={rIn}
                            />
                          </clipPath>
                        </defs>
                      )}
                      <g clipPath={rIn > 0 ? `url(#${clipId})` : undefined}>
                        {orientation === 'rotated90' ? (
                          <g transform={`translate(${cell.x}, ${cell.y + cellHIn}) rotate(-90)`}>
                            <use
                              href={symbolRef}
                              x="0"
                              y="0"
                              width={cellHIn}
                              height={cellWIn}
                              preserveAspectRatio="none"
                            />
                          </g>
                        ) : (
                          <use
                            href={symbolRef}
                            x={cell.x}
                            y={cell.y}
                            width={cellWIn}
                            height={cellHIn}
                            preserveAspectRatio="none"
                          />
                        )}
                      </g>

                      {rIn > 0 && showCropMarks && (
                        <rect
                          x={cell.x}
                          y={cell.y}
                          width={cellWIn}
                          height={cellHIn}
                          rx={rIn}
                          ry={rIn}
                          fill="none"
                          stroke="#64748B"
                          strokeWidth="0.015"
                          strokeDasharray="0.06 0.045"
                        />
                      )}

                      {showCropMarks && (
                        <g stroke="#64748B" strokeWidth="0.015" fill="none">
                          <line x1={cell.x - 0.1} y1={cell.y} x2={cell.x - 0.025} y2={cell.y} />
                          <line x1={cell.x} y1={cell.y - 0.1} x2={cell.x} y2={cell.y - 0.025} />

                          <line
                            x1={cell.x + cellWIn + 0.025}
                            y1={cell.y}
                            x2={cell.x + cellWIn + 0.1}
                            y2={cell.y}
                          />
                          <line
                            x1={cell.x + cellWIn}
                            y1={cell.y - 0.1}
                            x2={cell.x + cellWIn}
                            y2={cell.y - 0.025}
                          />

                          <line
                            x1={cell.x - 0.1}
                            y1={cell.y + cellHIn}
                            x2={cell.x - 0.025}
                            y2={cell.y + cellHIn}
                          />
                          <line
                            x1={cell.x}
                            y1={cell.y + cellHIn + 0.025}
                            x2={cell.x}
                            y2={cell.y + cellHIn + 0.1}
                          />

                          <line
                            x1={cell.x + cellWIn + 0.025}
                            y1={cell.y + cellHIn}
                            x2={cell.x + cellWIn + 0.1}
                            y2={cell.y + cellHIn}
                          />
                          <line
                            x1={cell.x + cellWIn}
                            y1={cell.y + cellHIn + 0.025}
                            x2={cell.x + cellWIn}
                            y2={cell.y + cellHIn + 0.1}
                          />
                        </g>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
      </div>
    </div>
  );

  if (embedded) {
    return content;
  }

  return (
    <section id="pulmonar-ambar" className="border-b border-slate-200 bg-white">
      {content}
    </section>
  );
}
