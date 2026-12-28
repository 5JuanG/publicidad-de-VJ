/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useMemo, type ChangeEvent } from 'react';
import { jsPDF } from 'jspdf';
import { Download, Check, Scissors, RotateCw, Upload, Trash2, X, ImagePlus } from 'lucide-react';
import {
  DEFAULT_LABEL_EXTRAS,
  drawBarcodeOnCanvas,
  drawExpiryOnCanvas,
  getClampedCornerRadius,
  type LabelExtrasConfig,
} from '../utils/labelExtras';
import { BarcodeSvg, ExpiryBadgeSvg, LabelExtrasControls } from './LabelExtrasSvg';

export type CelesteToneId = 'exacto' | 'suave' | 'vivo';
export type LabelOrientation = 'rotated90' | 'upright';

interface CelesteTonePreset {
  id: CelesteToneId;
  label: string;
  stops: [string, string, string, string];
}

const CELESTE_TONES: CelesteTonePreset[] = [
  {
    id: 'exacto',
    label: 'Celeste IA (exacto)',
    stops: ['#8BD3EB', '#A7DFF2', '#CCEBF6', '#DDF2F9'],
  },
  {
    id: 'suave',
    label: 'Celeste suave',
    stops: ['#A2DDF0', '#BCE7F5', '#D8F1F9', '#EBF8FC'],
  },
  {
    id: 'vivo',
    label: 'Celeste intenso',
    stops: ['#6FC7E8', '#92D6EE', '#BCE6F5', '#D6EFF8'],
  },
];

interface SizePreset {
  id: string;
  label: string;
  uprightWIn: number;
  uprightHIn: number;
}

const SIZE_PRESETS: SizePreset[] = [
  {
    id: 'tubo-estandar',
    label: 'Tubo estándar (2.32" × 2.50")',
    uprightWIn: 2.32,
    uprightHIn: 2.5,
  },
  {
    id: 'tubo-mediano',
    label: 'Tubo mediano (2.50" × 2.69")',
    uprightWIn: 2.5,
    uprightHIn: 2.69,
  },
  {
    id: 'tubo-compacto',
    label: 'Tubo compacto (2.00" × 2.15")',
    uprightWIn: 2.0,
    uprightHIn: 2.15,
  },
];

const SHEET_W_IN = 12;
const SHEET_H_IN = 18;
const PRINT_DPI = 300;

/**
 * Draws the upright Lung Ointment label onto a 2D canvas inside (0, 0, w, h)
 * where natural proportions are 300 x 323.
 */
function drawUprightLabelOnCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  stops: [string, string, string, string],
  extras: LabelExtrasConfig = DEFAULT_LABEL_EXTRAS
) {
  const sx = w / 300;
  const sy = h / 323;

  ctx.save();
  ctx.scale(sx, sy);

  // 1. Celeste gradient background
  const grad = ctx.createLinearGradient(0, 0, 0, 323);
  grad.addColorStop(0, stops[0]);
  grad.addColorStop(0.45, stops[1]);
  grad.addColorStop(0.8, stops[2]);
  grad.addColorStop(1, stops[3]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 300, 323);

  // 2. Three checkbox symptom lines
  const symptoms = [
    { y: 34, text: 'congestión nasal,' },
    { y: 54, text: 'tos' },
    { y: 74, text: 'síntomas del resfriado' },
  ];

  for (const row of symptoms) {
    // Box
    ctx.strokeStyle = '#DF4622';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(44, row.y - 10, 11, 11);

    // Checkmark
    ctx.beginPath();
    ctx.moveTo(46, row.y - 4.5);
    ctx.lineTo(49.5, row.y - 1);
    ctx.lineTo(56.5, row.y - 10.5);
    ctx.strokeStyle = '#DF4622';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Label text
    ctx.fillStyle = '#111827';
    ctx.font = '500 13.5px "DM Sans", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(row.text, 62, row.y);
  }

  // 3. Subtitle "UNGÜENTO PULMONAR DEL"
  ctx.save();
  ctx.translate(150, 108);
  ctx.scale(0.92, 1);
  ctx.fillStyle = '#8F161E';
  ctx.font = '800 16.5px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('UNGÜENTO PULMONAR DEL', 0, 0);
  ctx.restore();

  // 4. "VIEJITO" and "JOHN" with crisp white shadow
  const drawBrandWord = (word: string, y: number, size: number) => {
    ctx.save();
    ctx.translate(150, y);
    ctx.transform(1, 0, -0.14, 1, 0, 0); // subtle italic slant
    ctx.font = `900 ${size}px "Plus Jakarta Sans", "Arial Black", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';

    // White offset shadow + subtle white halo
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = '#FFFFFF';
    ctx.strokeText(word, 2.2, 2.2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(word, 2.6, 2.6);

    // Red foreground
    ctx.fillStyle = '#B92020';
    ctx.fillText(word, 0, 0);
    ctx.restore();
  };

  drawBrandWord('VIEJITO', 156, 47);
  drawBrandWord('JOHN', 200, 49);

  // 5. White rounded capsule for ingredients
  const pillX = 24;
  const pillY = 212;
  const pillW = 252;
  const pillH = 54;
  const pillR = 16;

  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, pillH, pillR);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  ctx.fillStyle = '#1E2785';
  ctx.font = '800 15.5px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('MENTOL, EUCALIPTO,', 150, 236);
  ctx.fillText('ALCANFOR,', 150, 256);

  const hasExtras = extras.showExpiry || extras.showBarcode;

  // 6. Phone number "Cel 81 1316 0143"
  ctx.fillStyle = '#111827';
  ctx.font = hasExtras
    ? '700 12.5px "Plus Jakarta Sans", Arial, sans-serif'
    : '700 15.5px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Cel 81 1316 0143', hasExtras ? 120 : 132, hasExtras ? 280 : 297);

  // 7. Maple leaf + VJ.Lab mark in bottom right
  const leafCx = hasExtras ? 276 : 263;
  const leafCy = hasExtras ? 277 : 286;
  ctx.save();
  ctx.translate(leafCx, leafCy);
  if (hasExtras) ctx.scale(0.82, 0.82);
  ctx.fillStyle = '#D94B24';
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(2.4, -5.5);
  ctx.lineTo(7, -7.5);
  ctx.lineTo(5.2, -2);
  ctx.lineTo(10, -1.5);
  ctx.lineTo(5.5, 2.5);
  ctx.lineTo(6.5, 5.5);
  ctx.lineTo(1.2, 4);
  ctx.lineTo(0.8, 9);
  ctx.lineTo(-0.8, 9);
  ctx.lineTo(-1.2, 4);
  ctx.lineTo(-6.5, 5.5);
  ctx.lineTo(-5.5, 2.5);
  ctx.lineTo(-10, -1.5);
  ctx.lineTo(-5.2, -2);
  ctx.lineTo(-7, -7.5);
  ctx.lineTo(-2.4, -5.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.font = hasExtras
    ? '700 8.5px "Plus Jakarta Sans", Arial, sans-serif'
    : '700 10px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#1F2937';
  ctx.fillText('VJ.Lab', leafCx, hasExtras ? 295 : 307);

  // 8. Optional Expiry Date & Code 128B Barcode
  if (extras.showExpiry) {
    drawExpiryOnCanvas(ctx, 14, 292, 106, 24, extras);
  }
  if (extras.showBarcode) {
    drawBarcodeOnCanvas(ctx, 124, 287, 130, 31, extras.barcodeValue);
  }

  ctx.restore();
}

function renderSheetCanvas(params: {
  cols: number;
  rows: number;
  cellWIn: number;
  cellHIn: number;
  gapIn: number;
  orientation: LabelOrientation;
  showCropMarks: boolean;
  stops: [string, string, string, string];
  extras: LabelExtrasConfig;
}): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = SHEET_W_IN * PRINT_DPI; // 3600 px
  canvas.height = SHEET_H_IN * PRINT_DPI; // 5400 px

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // White 12x18 sheet background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const cellWPx = params.cellWIn * PRINT_DPI;
  const cellHPx = params.cellHIn * PRINT_DPI;
  const gapPx = params.gapIn * PRINT_DPI;

  const totalGridW = params.cols * cellWPx + Math.max(0, params.cols - 1) * gapPx;
  const totalGridH = params.rows * cellHPx + Math.max(0, params.rows - 1) * gapPx;

  const startX = (canvas.width - totalGridW) / 2;
  const startY = (canvas.height - totalGridH) / 2;

  for (let r = 0; r < params.rows; r++) {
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
        drawUprightLabelOnCanvas(ctx, cellHPx, cellWPx, params.stops, params.extras);
      } else {
        ctx.translate(x, y);
        drawUprightLabelOnCanvas(ctx, cellWPx, cellHPx, params.stops, params.extras);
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

        // Top-left corner ticks
        ctx.beginPath();
        ctx.moveTo(x - offset - markLen, y);
        ctx.lineTo(x - offset, y);
        ctx.moveTo(x, y - offset - markLen);
        ctx.lineTo(x, y - offset);
        // Top-right corner ticks
        ctx.moveTo(x + cellWPx + offset, y);
        ctx.lineTo(x + cellWPx + offset + markLen, y);
        ctx.moveTo(x + cellWPx, y - offset - markLen);
        ctx.lineTo(x + cellWPx, y - offset);
        // Bottom-left corner ticks
        ctx.moveTo(x - offset - markLen, y + cellHPx);
        ctx.lineTo(x - offset, y + cellHPx);
        ctx.moveTo(x, y + cellHPx + offset);
        ctx.lineTo(x, y + cellHPx + offset + markLen);
        // Bottom-right corner ticks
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

function LabelSvgContent({
  stops,
  gradientId,
  defineGradient = true,
  extras = DEFAULT_LABEL_EXTRAS,
}: {
  stops: [string, string, string, string];
  gradientId: string;
  defineGradient?: boolean;
  extras?: LabelExtrasConfig;
}) {
  const hasExtras = extras.showExpiry || extras.showBarcode;
  return (
    <g>
      {defineGradient && (
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stops[0]} />
            <stop offset="45%" stopColor={stops[1]} />
            <stop offset="80%" stopColor={stops[2]} />
            <stop offset="100%" stopColor={stops[3]} />
          </linearGradient>
        </defs>
      )}

      <rect x="0" y="0" width="300" height="323" fill={`url(#${gradientId})`} />

      {/* Symptom Checkboxes */}
      {[
        { y: 34, text: 'congestión nasal,' },
        { y: 54, text: 'tos' },
        { y: 74, text: 'síntomas del resfriado' },
      ].map((row) => (
        <g key={row.text}>
          <rect
            x="44"
            y={row.y - 10}
            width="11"
            height="11"
            fill="none"
            stroke="#DF4622"
            strokeWidth="1.4"
          />
          <path
            d={`M46 ${row.y - 4.5} L49.5 ${row.y - 1} L56.5 ${row.y - 10.5}`}
            fill="none"
            stroke="#DF4622"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <text
            x="62"
            y={row.y}
            fill="#111827"
            fontSize="13.5"
            fontWeight="500"
            fontFamily="DM Sans, Arial, sans-serif"
          >
            {row.text}
          </text>
        </g>
      ))}

      {/* Subtitle */}
      <text
        x="150"
        y="108"
        textAnchor="middle"
        fill="#8F161E"
        fontSize="15.5"
        fontWeight="800"
        fontFamily="Plus Jakarta Sans, Arial, sans-serif"
        letterSpacing="-0.3"
      >
        UNGÜENTO PULMONAR DEL
      </text>

      {/* VIEJITO */}
      <g transform="translate(150, 156) skewX(-8)">
        <text
          x="2.4"
          y="2.4"
          textAnchor="middle"
          fill="#FFFFFF"
          stroke="#FFFFFF"
          strokeWidth="3"
          fontSize="47"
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
          fontSize="47"
          fontWeight="900"
          fontFamily="Plus Jakarta Sans, Arial Black, sans-serif"
        >
          VIEJITO
        </text>
      </g>

      {/* JOHN */}
      <g transform="translate(150, 200) skewX(-8)">
        <text
          x="2.4"
          y="2.4"
          textAnchor="middle"
          fill="#FFFFFF"
          stroke="#FFFFFF"
          strokeWidth="3"
          fontSize="49"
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
          fontSize="49"
          fontWeight="900"
          fontFamily="Plus Jakarta Sans, Arial Black, sans-serif"
        >
          JOHN
        </text>
      </g>

      {/* White Capsule */}
      <rect x="24" y="212" width="252" height="54" rx="16" fill="#FFFFFF" />
      <text
        x="150"
        y="236"
        textAnchor="middle"
        fill="#1E2785"
        fontSize="15.5"
        fontWeight="800"
        fontFamily="Plus Jakarta Sans, Arial, sans-serif"
      >
        MENTOL, EUCALIPTO,
      </text>
      <text
        x="150"
        y="256"
        textAnchor="middle"
        fill="#1E2785"
        fontSize="15.5"
        fontWeight="800"
        fontFamily="Plus Jakarta Sans, Arial, sans-serif"
      >
        ALCANFOR,
      </text>

      {/* Phone */}
      <text
        x={hasExtras ? 120 : 132}
        y={hasExtras ? 280 : 297}
        textAnchor="middle"
        fill="#111827"
        fontSize={hasExtras ? 12.5 : 15.5}
        fontWeight="700"
        fontFamily="Plus Jakarta Sans, Arial, sans-serif"
      >
        Cel 81 1316 0143
      </text>

      {/* Maple Leaf + VJ.Lab */}
      <g
        transform={
          hasExtras
            ? 'translate(276, 277) scale(0.82)'
            : 'translate(263, 286)'
        }
      >
        <polygon
          points="0,-11 2.4,-5.5 7,-7.5 5.2,-2 10,-1.5 5.5,2.5 6.5,5.5 1.2,4 0.8,9 -0.8,9 -1.2,4 -6.5,5.5 -5.5,2.5 -10,-1.5 -5.2,-2 -7,-7.5 -2.4,-5.5"
          fill="#D94B24"
        />
      </g>
      <text
        x={hasExtras ? 276 : 263}
        y={hasExtras ? 295 : 307}
        textAnchor="middle"
        fill="#1F2937"
        fontSize={hasExtras ? 8.5 : 10}
        fontWeight="700"
        fontFamily="Plus Jakarta Sans, Arial, sans-serif"
      >
        VJ.Lab
      </text>

      {/* Optional Expiry Date & Code 128B Barcode */}
      {extras.showExpiry && (
        <ExpiryBadgeSvg x={14} y={292} w={106} h={24} extras={extras} />
      )}
      {extras.showBarcode && (
        <BarcodeSvg x={124} y={287} w={130} h={31} value={extras.barcodeValue} />
      )}
    </g>
  );
}

interface LungOintmentSheetStudioProps {
  embedded?: boolean;
  customProductSrc?: string | null;
  onChangeProductSrc?: (src: string | null) => void;
  onDeleteTemplate?: () => void;
}

export function LungOintmentSheetStudio({
  embedded = false,
  customProductSrc,
  onChangeProductSrc,
  onDeleteTemplate,
}: LungOintmentSheetStudioProps = {}) {
  const [toneId, setToneId] = useState<CelesteToneId>('exacto');
  const [sizePresetId, setSizePresetId] = useState<string>('tubo-estandar');
  const [orientation, setOrientation] = useState<LabelOrientation>('rotated90');
  const [gapIn, setGapIn] = useState<number>(0.15);
  const [marginIn, setMarginIn] = useState<number>(0.35);
  const [showCropMarks, setShowCropMarks] = useState<boolean>(true);
  const [extras, setExtras] = useState<LabelExtrasConfig>(DEFAULT_LABEL_EXTRAS);
  const [exportStatus, setExportStatus] = useState<'idle' | 'pdf' | 'png' | 'single'>('idle');
  const [exportedFeedback, setExportedFeedback] = useState<string | null>(null);

  function handleCustomProductUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onChangeProductSrc) return;
    const reader = new FileReader();
    reader.onload = () => onChangeProductSrc(String(reader.result));
    reader.readAsDataURL(file);
  }

  const activeTone = useMemo(
    () => CELESTE_TONES.find((t) => t.id === toneId) ?? CELESTE_TONES[0],
    [toneId]
  );

  const activeSize = useMemo(
    () => SIZE_PRESETS.find((s) => s.id === sizePresetId) ?? SIZE_PRESETS[0],
    [sizePresetId]
  );

  const cellWIn = orientation === 'rotated90' ? activeSize.uprightHIn : activeSize.uprightWIn;
  const cellHIn = orientation === 'rotated90' ? activeSize.uprightWIn : activeSize.uprightHIn;

  const layout = useMemo(() => {
    const usableW = SHEET_W_IN - marginIn * 2;
    const usableH = SHEET_H_IN - marginIn * 2;
    const cols = Math.max(1, Math.floor((usableW + gapIn) / (cellWIn + gapIn)));
    const rows = Math.max(1, Math.floor((usableH + gapIn) / (cellHIn + gapIn)));
    const totalGridW = cols * cellWIn + Math.max(0, cols - 1) * gapIn;
    const totalGridH = rows * cellHIn + Math.max(0, rows - 1) * gapIn;
    const startX = (SHEET_W_IN - totalGridW) / 2;
    const startY = (SHEET_H_IN - totalGridH) / 2;
    return {
      cols,
      rows,
      totalLabels: cols * rows,
      startX,
      startY,
      totalGridW,
      totalGridH,
    };
  }, [cellWIn, cellHIn, gapIn, marginIn]);

  async function handleExportPdf() {
    if (exportStatus !== 'idle') return;
    setExportStatus('pdf');
    try {
      await new Promise((r) => setTimeout(r, 40));
      const canvas = renderSheetCanvas({
        cols: layout.cols,
        rows: layout.rows,
        cellWIn,
        cellHIn,
        gapIn,
        orientation,
        showCropMarks,
        stops: activeTone.stops,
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
      pdf.save(`plantilla-unguento-pulmonar-celeste-12x18-${layout.totalLabels}etq.pdf`);
      setExportedFeedback('pdf');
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
      const canvas = renderSheetCanvas({
        cols: layout.cols,
        rows: layout.rows,
        cellWIn,
        cellHIn,
        gapIn,
        orientation,
        showCropMarks,
        stops: activeTone.stops,
        extras,
      });

      const link = document.createElement('a');
      link.download = `plantilla-unguento-pulmonar-celeste-12x18-300dpi.png`;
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

  async function handleExportSingleLabel() {
    if (exportStatus !== 'idle') return;
    setExportStatus('single');
    try {
      const canvas = document.createElement('canvas');
      const wPx = Math.round(cellWIn * 600); // ultra crisp 600 DPI single label
      const hPx = Math.round(cellHIn * 600);
      canvas.width = wPx;
      canvas.height = hPx;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        if (orientation === 'rotated90') {
          ctx.translate(0, hPx);
          ctx.rotate(-Math.PI / 2);
          drawUprightLabelOnCanvas(ctx, hPx, wPx, activeTone.stops, extras);
        } else {
          drawUprightLabelOnCanvas(ctx, wPx, hPx, activeTone.stops, extras);
        }
      }
      const link = document.createElement('a');
      link.download = `etiqueta-unguento-pulmonar-celeste-600dpi.png`;
      link.href = canvas.toDataURL('image/png');
      document.body.appendChild(link);
      link.click();
      link.remove();
      setExportedFeedback('single');
      window.setTimeout(() => setExportedFeedback(null), 2500);
    } finally {
      setExportStatus('idle');
    }
  }

  // Generate SVG cell coordinates (in inches, viewBox="0 0 12 18")
  const cells = useMemo(() => {
    const list: { key: string; x: number; y: number }[] = [];
    for (let r = 0; r < layout.rows; r++) {
      for (let c = 0; c < layout.cols; c++) {
        list.push({
          key: `${r}-${c}`,
          x: layout.startX + c * (cellWIn + gapIn),
          y: layout.startY + r * (cellHIn + gapIn),
        });
      }
    }
    return list;
  }, [layout, cellWIn, cellHIn, gapIn]);

  const content = (
    <div className={embedded ? 'space-y-10' : 'max-w-6xl mx-auto px-6 py-16 space-y-10'}>
        {/* Section Heading */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
              <span>Ungüento Pulmonar del Viejito John</span>
              <span aria-hidden="true">·</span>
              <span>Pliego 12 × 18 pulgadas</span>
              <span aria-hidden="true">·</span>
              <span>Tono azul celeste</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Plantilla de etiquetas lista para imprenta (12 × 18 pulg.)
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Etiqueta reconstruida en alta definición con el degradado azul celeste de la foto generada por IA, acomodada en pliego exacto de 12 × 18 pulgadas (30.48 × 45.72 cm) a 300 DPI con guías de corte.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={exportStatus !== 'idle'}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
            >
              {exportedFeedback === 'pdf' ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>PDF 12×18 descargado</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {exportStatus === 'pdf' ? 'Generando PDF...' : 'Descargar PDF 12×18"'}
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
                  <span>
                    {exportStatus === 'png' ? 'Generando PNG...' : 'PNG 300 DPI'}
                  </span>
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
                    src={customProductSrc || '/assets/aistudio/image_55dcb5f9.png'}
                    alt="Imagen del producto Tubo 5 grs"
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

        {/* Interactive Studio Grid: Controls + Reference Left, Live 12x18 Sheet Right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Controls & Label Preview */}
          <div className="lg:col-span-5 space-y-6">
            {/* Single Label Live Preview + Reference Comparison */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Etiqueta renovada en azul celeste
                </h3>
                <button
                  type="button"
                  onClick={handleExportSingleLabel}
                  disabled={exportStatus !== 'idle'}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 hover:text-emerald-950 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {exportedFeedback === 'single' ? 'Descargada' : 'Etiqueta suelta PNG'}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-12 gap-4 items-center">
                <div className="col-span-7 bg-white border border-slate-200 rounded-xl p-3 flex items-center justify-center">
                  <svg
                    viewBox="0 0 300 323"
                    className="w-full max-w-[200px] h-auto rounded-sm shadow-xs"
                    role="img"
                    aria-label="Vista previa nítida de etiqueta Ungüento Pulmonar en azul celeste"
                  >
                    <LabelSvgContent
                      stops={activeTone.stops}
                      gradientId="preview-celeste-grad"
                      extras={extras}
                    />
                  </svg>
                </div>

                <div className="col-span-5 space-y-3">
                  <div className="bg-white border border-slate-200 rounded-lg p-1.5">
                    <img
                      src="/assets/aistudio/image_929ee62a.png"
                      alt="Referencia de envase con tono celeste"
                      referrerPolicy="no-referrer"
                      className="w-full aspect-3/4 object-cover rounded"
                    />
                    <p className="mt-1 text-[11px] text-slate-500 text-center">
                      Tono IA adoptado
                    </p>
                  </div>
                  <div className="bg-white border border-slate-200 rounded-lg p-1.5">
                    <img
                      src="/assets/aistudio/image_dd39170b.png"
                      alt="Etiqueta original azul oscuro"
                      referrerPolicy="no-referrer"
                      className="w-full aspect-square object-contain rounded"
                    />
                    <p className="mt-1 text-[11px] text-slate-500 text-center">
                      Archivo original
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Imposition Controls */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
              {/* Celeste Tone */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Tono azul celeste
                </label>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg">
                  {CELESTE_TONES.map((tone) => {
                    const active = tone.id === toneId;
                    return (
                      <button
                        key={tone.id}
                        type="button"
                        onClick={() => setToneId(tone.id)}
                        className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-all cursor-pointer truncate ${
                          active
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {tone.label.replace('Celeste ', '')}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Label Size */}
              <div className="space-y-2">
                <label
                  htmlFor="label-size-select"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Tamaño de cada etiqueta
                </label>
                <select
                  id="label-size-select"
                  value={sizePresetId}
                  onChange={(e) => setSizePresetId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus-visible:outline-2 focus-visible:outline-emerald-800"
                >
                  {SIZE_PRESETS.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Orientation on Sheet */}
              <div className="space-y-2">
                <span className="block text-xs font-semibold text-slate-700">
                  Orientación en la hoja 12 × 18"
                </span>
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg">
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
                    <span>Rotada 90° (original)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrientation('upright')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all cursor-pointer whitespace-nowrap ${
                      orientation === 'upright'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Vertical legible
                  </button>
                </div>
              </div>

              {/* Spacing & Margins */}
              <div className="grid grid-cols-2 gap-4 pt-1">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="gap-range" className="font-medium text-slate-700">
                      Separación
                    </label>
                    <span className="text-slate-500 tabular-nums">{gapIn.toFixed(2)}"</span>
                  </div>
                  <input
                    id="gap-range"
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
                    <label htmlFor="margin-range" className="font-medium text-slate-700">
                      Margen hoja
                    </label>
                    <span className="text-slate-500 tabular-nums">{marginIn.toFixed(2)}"</span>
                  </div>
                  <input
                    id="margin-range"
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

              {/* Crop marks toggle + Summary */}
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
            <div className="w-full flex items-center justify-between gap-4 mb-4 text-xs text-slate-600 tabular-nums">
              <span className="font-semibold text-slate-800">
                Documento 12.00" × 18.00" (30.48 × 45.72 cm)
              </span>
              <span>
                {layout.totalLabels} piezas · {cellWIn.toFixed(2)}" × {cellHIn.toFixed(2)}" c/u
              </span>
            </div>

            <div className="w-full max-w-[460px] bg-white shadow-md border border-slate-300">
              <svg
                viewBox={`0 0 ${SHEET_W_IN} ${SHEET_H_IN}`}
                className="w-full h-auto block"
                role="img"
                aria-label={`Plantilla de ${layout.totalLabels} etiquetas en hoja de 12 por 18 pulgadas`}
              >
                <defs>
                  <linearGradient id="sheet-celeste-grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={activeTone.stops[0]} />
                    <stop offset="45%" stopColor={activeTone.stops[1]} />
                    <stop offset="80%" stopColor={activeTone.stops[2]} />
                    <stop offset="100%" stopColor={activeTone.stops[3]} />
                  </linearGradient>
                  <symbol id="sheet-upright-label" viewBox="0 0 300 323">
                    <LabelSvgContent
                      stops={activeTone.stops}
                      gradientId="sheet-celeste-grad"
                      defineGradient={false}
                      extras={extras}
                    />
                  </symbol>
                </defs>

                <rect x="0" y="0" width={SHEET_W_IN} height={SHEET_H_IN} fill="#FFFFFF" />

                {cells.map((cell) => {
                  const rIn = getClampedCornerRadius(
                    cellWIn,
                    cellHIn,
                    extras.cornerRadiusMm,
                    1
                  );
                  const clipId = `tubo-clip-${cell.key}`;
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
                          <g
                            transform={`translate(${cell.x}, ${cell.y + cellHIn}) rotate(-90)`}
                          >
                            <use
                              href="#sheet-upright-label"
                              x="0"
                              y="0"
                              width={cellHIn}
                              height={cellWIn}
                              preserveAspectRatio="none"
                            />
                          </g>
                        ) : (
                          <use
                            href="#sheet-upright-label"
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
                        {/* TL */}
                        <line x1={cell.x - 0.1} y1={cell.y} x2={cell.x - 0.025} y2={cell.y} />
                        <line x1={cell.x} y1={cell.y - 0.1} x2={cell.x} y2={cell.y - 0.025} />
                        {/* TR */}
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
                        {/* BL */}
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
                        {/* BR */}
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
    <section id="plantilla-celeste" className="border-t border-slate-200 bg-white">
      {content}
    </section>
  );
}
