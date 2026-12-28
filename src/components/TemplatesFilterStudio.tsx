/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { jsPDF } from 'jspdf';
import {
  Check,
  Download,
  ImagePlus,
  Layers,
  Maximize2,
  Plus,
  RotateCcw,
  RotateCw,
  Scissors,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { PulmonaryAmberJarStudio } from './PulmonaryAmberJarStudio';
import { LungOintmentSheetStudio } from './LungOintmentSheetStudio';
import {
  DEFAULT_LABEL_EXTRAS,
  drawInsideExtrasOnCanvas,
  type LabelExtrasConfig,
} from '../utils/labelExtras';
import { InsideExtrasSvg, LabelExtrasControls } from './LabelExtrasSvg';

export interface LightboxAsset {
  id: string;
  title: string;
  imageSrc: string;
  downloadName: string;
  dimensionsNote: string;
}

interface TemplatesFilterStudioProps {
  onOpenLightbox: (asset: LightboxAsset) => void;
}

type FilterCategory = 'todas' | 'pulmonar' | 'otros' | 'subidas';
type ImpositionOrientation = 'horizontal' | 'rotated90';

interface CustomLabelTemplate {
  id: string;
  name: string;
  subtitle: string;
  category: 'subidas';
  labelSrc: string | null;
  productSrc: string | null;
  labelWIn: number;
  labelHIn: number;
  naturalWidth: number;
  naturalHeight: number;
  extras?: LabelExtrasConfig;
  createdAt: number;
}

interface BuiltinTemplateOverride {
  labelSrc?: string | null;
  productSrc?: string | null;
  labelWIn?: number;
  labelHIn?: number;
  extras?: LabelExtrasConfig;
}

interface TemplatePreferences {
  deletedIds: string[];
  overrides: Record<string, BuiltinTemplateOverride>;
}

interface BuiltinImageTemplate {
  id: string;
  name: string;
  subtitle: string;
  category: 'otros';
  labelSrc: string;
  productSrc: string;
  labelWIn: number;
  labelHIn: number;
}

type StudioTemplateItem =
  | {
      kind: 'pulmonar-ambar';
      id: 'pulmonar-ambar';
      name: string;
      subtitle: string;
      category: 'pulmonar';
      thumbnailSrc: string | null;
      badge: string;
    }
  | {
      kind: 'pulmonar-tubo-5g';
      id: 'pulmonar-tubo-5g';
      name: string;
      subtitle: string;
      category: 'pulmonar';
      thumbnailSrc: string | null;
      badge: string;
    }
  | {
      kind: 'builtin-image';
      id: string;
      name: string;
      subtitle: string;
      category: 'otros';
      labelSrc: string | null;
      productSrc: string | null;
      labelWIn: number;
      labelHIn: number;
      extras?: LabelExtrasConfig;
      thumbnailSrc: string | null;
      badge: string;
    }
  | ({
      kind: 'custom-image';
      thumbnailSrc: string | null;
      badge: string;
    } & CustomLabelTemplate);

const BUILTIN_IMAGE_TEMPLATES: BuiltinImageTemplate[] = [
  {
    id: 'fungiderm-pomada',
    name: 'Fungiderm Pomada',
    subtitle: 'Etiqueta oficial VJ.Lab · Azufre, gobernadora y óxido de zinc',
    category: 'otros',
    labelSrc: '/assets/aistudio/image_449dd463.png',
    productSrc: '/assets/aistudio/image_a16b459d.png',
    labelWIn: 4.0,
    labelHIn: 2.0,
  },
  {
    id: 'johny-boy-crema',
    name: 'Johny Boy Crema',
    subtitle: 'Lámina / empaque facial · Cuidado nocturno',
    category: 'otros',
    labelSrc: '/assets/aistudio/image_adf78f59.png',
    productSrc: '/assets/aistudio/image_bb8d3035.png',
    labelWIn: 3.6,
    labelHIn: 2.55,
  },
];

const SHEET_W_IN = 12;
const SHEET_H_IN = 18;
const PRINT_DPI = 300;
const IDB_NAME = 'vjlab_templates_db';
const IDB_STORE = 'custom_templates';
const IDB_PREFS_STORE = 'template_prefs';
const LS_FALLBACK_KEY = 'vjlab_custom_templates_fallback_v1';
const LS_PREFS_KEY = 'vjlab_template_prefs_v1';

function openTemplatesDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(IDB_NAME, 2);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(IDB_PREFS_STORE)) {
        db.createObjectStore(IDB_PREFS_STORE, { keyPath: 'key' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB error'));
  });
}

async function loadCustomTemplatesFromStorage(): Promise<CustomLabelTemplate[]> {
  try {
    const db = await openTemplatesDb();
    const items = await new Promise<CustomLabelTemplate[]>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as CustomLabelTemplate[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return items.sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    try {
      const raw = localStorage.getItem(LS_FALLBACK_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as CustomLabelTemplate[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
}

async function saveCustomTemplateToStorage(item: CustomLabelTemplate): Promise<void> {
  try {
    const db = await openTemplatesDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    try {
      const existing = await loadCustomTemplatesFromStorage();
      const next = [item, ...existing.filter((t) => t.id !== item.id)];
      localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota fallback errors
    }
  }
}

async function deleteCustomTemplateFromStorage(id: string): Promise<void> {
  try {
    const db = await openTemplatesDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    try {
      const raw = localStorage.getItem(LS_FALLBACK_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as CustomLabelTemplate[];
      localStorage.setItem(
        LS_FALLBACK_KEY,
        JSON.stringify(parsed.filter((t) => t.id !== id))
      );
    } catch {
      // Ignore
    }
  }
}

async function loadPrefsFromStorage(): Promise<TemplatePreferences> {
  try {
    const db = await openTemplatesDb();
    const record = await new Promise<{ key: string; value: TemplatePreferences } | undefined>(
      (resolve, reject) => {
        const tx = db.transaction(IDB_PREFS_STORE, 'readonly');
        const store = tx.objectStore(IDB_PREFS_STORE);
        const req = store.get('prefs');
        req.onsuccess = () =>
          resolve(req.result as { key: string; value: TemplatePreferences } | undefined);
        req.onerror = () => reject(req.error);
      }
    );
    db.close();
    if (record?.value) {
      return {
        deletedIds: record.value.deletedIds ?? [],
        overrides: record.value.overrides ?? {},
      };
    }
  } catch {
    // fallback below
  }
  try {
    const raw = localStorage.getItem(LS_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as TemplatePreferences;
      return {
        deletedIds: parsed.deletedIds ?? [],
        overrides: parsed.overrides ?? {},
      };
    }
  } catch {
    // Ignore
  }
  return { deletedIds: [], overrides: {} };
}

async function savePrefsToStorage(prefs: TemplatePreferences): Promise<void> {
  try {
    const db = await openTemplatesDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_PREFS_STORE, 'readwrite');
      const store = tx.objectStore(IDB_PREFS_STORE);
      store.put({ key: 'prefs', value: prefs });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    try {
      localStorage.setItem(LS_PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore
    }
  }
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('No se pudo leer el archivo'));
    reader.readAsDataURL(file);
  });
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('No se pudo cargar la imagen'));
    img.src = src;
  });
}

function clamp(val: number, min: number, max: number) {
  return Math.min(max, Math.max(min, val));
}

function sanitizeFileSlug(name: string) {
  return (
    name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'producto'
  );
}

interface ImageTemplateImposerProps {
  templateId: string;
  name: string;
  subtitle: string;
  labelSrc: string | null;
  productSrc: string | null;
  initialWIn: number;
  initialHIn: number;
  initialExtras?: LabelExtrasConfig;
  isCustom: boolean;
  onReplaceLabel: (dataUrl: string, wIn: number, hIn: number, natW: number, natH: number) => void;
  onRemoveLabel: () => void;
  onReplaceProduct: (dataUrl: string) => void;
  onRemoveProduct: () => void;
  onExtrasChange: (extras: LabelExtrasConfig) => void;
  onDeleteTemplate: () => void;
  onRestoreBuiltin?: () => void;
  hasOverride?: boolean;
  onOpenLightbox: (asset: LightboxAsset) => void;
}

function ImageTemplateImposer({
  templateId,
  name,
  subtitle,
  labelSrc,
  productSrc,
  initialWIn,
  initialHIn,
  initialExtras,
  isCustom,
  onReplaceLabel,
  onRemoveLabel,
  onReplaceProduct,
  onRemoveProduct,
  onExtrasChange,
  onDeleteTemplate,
  onRestoreBuiltin,
  hasOverride,
  onOpenLightbox,
}: ImageTemplateImposerProps) {
  const [uprightWIn, setUprightWIn] = useState(initialWIn);
  const [uprightHIn, setUprightHIn] = useState(initialHIn);
  const [keepRatio, setKeepRatio] = useState(true);
  const [naturalDims, setNaturalDims] = useState<{ w: number; h: number } | null>(null);
  const [orientation, setOrientation] = useState<ImpositionOrientation>('horizontal');
  const [gapIn, setGapIn] = useState(0.12);
  const [marginIn, setMarginIn] = useState(0.35);
  const [showCropMarks, setShowCropMarks] = useState(true);
  const [extras, setExtras] = useState<LabelExtrasConfig>(initialExtras ?? DEFAULT_LABEL_EXTRAS);
  const [exportStatus, setExportStatus] = useState<'idle' | 'pdf' | 'png'>('idle');
  const [exportedFeedback, setExportedFeedback] = useState<'pdf' | 'png' | null>(null);

  useEffect(() => {
    setUprightWIn(initialWIn);
    setUprightHIn(initialHIn);
    setExtras(initialExtras ?? DEFAULT_LABEL_EXTRAS);
    setNaturalDims(null);
    if (!labelSrc) return;
    let cancelled = false;
    loadHtmlImage(labelSrc)
      .then((img) => {
        if (!cancelled && img.naturalWidth > 0 && img.naturalHeight > 0) {
          setNaturalDims({ w: img.naturalWidth, h: img.naturalHeight });
        }
      })
      .catch(() => {
        // Ignore
      });
    return () => {
      cancelled = true;
    };
  }, [templateId, labelSrc, initialWIn, initialHIn, initialExtras]);

  function handleUpdateExtras(next: LabelExtrasConfig) {
    setExtras(next);
    onExtrasChange(next);
  }

  async function handleLabelInputChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const dataUrl = await readFileAsDataUrl(file);
    const img = await loadHtmlImage(dataUrl);
    const w = img.naturalWidth || 1200;
    const h = img.naturalHeight || 600;
    const ratio = w / h;
    const nextW = uprightWIn || 4.0;
    const nextH = clamp(Number((nextW / ratio).toFixed(2)), 0.6, 16);
    setUprightWIn(nextW);
    setUprightHIn(nextH);
    onReplaceLabel(dataUrl, nextW, nextH, w, h);
  }

  async function handleProductInputChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const dataUrl = await readFileAsDataUrl(file);
    onReplaceProduct(dataUrl);
  }

  const hasExtras = extras.showExpiry || extras.showBarcode;
  const cellWIn = orientation === 'rotated90' ? uprightHIn : uprightWIn;
  const cellHIn = orientation === 'rotated90' ? uprightWIn : uprightHIn;

  const layout = useMemo(() => {
    const usableW = SHEET_W_IN - marginIn * 2;
    const usableH = SHEET_H_IN - marginIn * 2;
    const cols = Math.max(1, Math.floor((usableW + gapIn) / (cellWIn + gapIn)));
    const rows = Math.max(1, Math.floor((usableH + gapIn) / (cellHIn + gapIn)));
    const gridW = cols * cellWIn + (cols - 1) * gapIn;
    const gridH = rows * cellHIn + (rows - 1) * gapIn;
    const startX = (SHEET_W_IN - gridW) / 2;
    const startY = (SHEET_H_IN - gridH) / 2;
    return {
      cols,
      rows,
      totalLabels: cols * rows,
      gridW,
      gridH,
      startX,
      startY,
    };
  }, [cellWIn, cellHIn, gapIn, marginIn]);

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

  const cropLines = useMemo(() => {
    const lines: { key: string; x1: number; y1: number; x2: number; y2: number }[] = [];
    const offset = 0.04;
    const markLen = 0.14;
    for (let c = 0; c < layout.cols; c++) {
      const xL = layout.startX + c * (cellWIn + gapIn);
      const xR = xL + cellWIn;
      const topY = layout.startY;
      const botY = layout.startY + layout.gridH;
      lines.push(
        { key: `vt-l-${c}`, x1: xL, y1: topY - offset - markLen, x2: xL, y2: topY - offset },
        { key: `vt-r-${c}`, x1: xR, y1: topY - offset - markLen, x2: xR, y2: topY - offset },
        { key: `vb-l-${c}`, x1: xL, y1: botY + offset, x2: xL, y2: botY + offset + markLen },
        { key: `vb-r-${c}`, x1: xR, y1: botY + offset, x2: xR, y2: botY + offset + markLen }
      );
    }
    for (let r = 0; r < layout.rows; r++) {
      const yT = layout.startY + r * (cellHIn + gapIn);
      const yB = yT + cellHIn;
      const leftX = layout.startX;
      const rightX = layout.startX + layout.gridW;
      lines.push(
        { key: `hl-t-${r}`, x1: leftX - offset - markLen, y1: yT, x2: leftX - offset, y2: yT },
        { key: `hl-b-${r}`, x1: leftX - offset - markLen, y1: yB, x2: leftX - offset, y2: yB },
        { key: `hr-t-${r}`, x1: rightX + offset, y1: yT, x2: rightX + offset + markLen, y2: yT },
        { key: `hr-b-${r}`, x1: rightX + offset, y1: yB, x2: rightX + offset + markLen, y2: yB }
      );
    }
    return lines;
  }, [layout, cellWIn, cellHIn, gapIn]);

  function handleWidthChange(nextRaw: number) {
    if (!Number.isFinite(nextRaw)) return;
    const nextW = clamp(Number(nextRaw.toFixed(2)), 0.8, 11);
    setUprightWIn(nextW);
    if (keepRatio && naturalDims) {
      const ratio = naturalDims.w / naturalDims.h;
      setUprightHIn(clamp(Number((nextW / ratio).toFixed(2)), 0.6, 16));
    }
  }

  function handleHeightChange(nextRaw: number) {
    if (!Number.isFinite(nextRaw)) return;
    const nextH = clamp(Number(nextRaw.toFixed(2)), 0.6, 16);
    setUprightHIn(nextH);
    if (keepRatio && naturalDims) {
      const ratio = naturalDims.w / naturalDims.h;
      setUprightWIn(clamp(Number((nextH * ratio).toFixed(2)), 0.8, 11));
    }
  }

  function handleFitOriginalRatio() {
    if (!naturalDims) return;
    const ratio = naturalDims.w / naturalDims.h;
    setKeepRatio(true);
    setUprightHIn(clamp(Number((uprightWIn / ratio).toFixed(2)), 0.6, 16));
  }

  async function renderImposedSheetCanvas(): Promise<HTMLCanvasElement> {
    if (!labelSrc) throw new Error('Falta imagen de etiqueta');
    const img = await loadHtmlImage(labelSrc);
    const canvas = document.createElement('canvas');
    canvas.width = SHEET_W_IN * PRINT_DPI;
    canvas.height = SHEET_H_IN * PRINT_DPI;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas no disponible');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const cellWPx = cellWIn * PRINT_DPI;
    const cellHPx = cellHIn * PRINT_DPI;
    const gapPx = gapIn * PRINT_DPI;
    const startXPx = layout.startX * PRINT_DPI;
    const startYPx = layout.startY * PRINT_DPI;

    const uprightWPx = uprightWIn * PRINT_DPI;
    const uprightArtHPx = uprightHIn * PRINT_DPI;

    for (let r = 0; r < layout.rows; r++) {
      for (let c = 0; c < layout.cols; c++) {
        const x = startXPx + c * (cellWPx + gapPx);
        const y = startYPx + r * (cellHPx + gapPx);
        ctx.save();
        if (orientation === 'rotated90') {
          ctx.translate(x, y + cellHPx);
          ctx.rotate(-Math.PI / 2);
        } else {
          ctx.translate(x, y);
        }

        // Draw artwork
        ctx.drawImage(img, 0, 0, uprightWPx, uprightArtHPx);

        // Draw Expiry / Barcode inside the label
        if (hasExtras) {
          drawInsideExtrasOnCanvas(ctx, uprightWPx, uprightArtHPx, extras);
        }
        ctx.restore();
      }
    }

    if (showCropMarks) {
      ctx.save();
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      const offsetPx = 0.04 * PRINT_DPI;
      const markLenPx = 0.14 * PRINT_DPI;
      const gridWPx = layout.gridW * PRINT_DPI;
      const gridHPx = layout.gridH * PRINT_DPI;

      for (let c = 0; c < layout.cols; c++) {
        const xL = startXPx + c * (cellWPx + gapPx);
        const xR = xL + cellWPx;
        ctx.beginPath();
        ctx.moveTo(xL, startYPx - offsetPx - markLenPx);
        ctx.lineTo(xL, startYPx - offsetPx);
        ctx.moveTo(xR, startYPx - offsetPx - markLenPx);
        ctx.lineTo(xR, startYPx - offsetPx);
        ctx.moveTo(xL, startYPx + gridHPx + offsetPx);
        ctx.lineTo(xL, startYPx + gridHPx + offsetPx + markLenPx);
        ctx.moveTo(xR, startYPx + gridHPx + offsetPx);
        ctx.lineTo(xR, startYPx + gridHPx + offsetPx + markLenPx);
        ctx.stroke();
      }
      for (let r = 0; r < layout.rows; r++) {
        const yT = startYPx + r * (cellHPx + gapPx);
        const yB = yT + cellHPx;
        ctx.beginPath();
        ctx.moveTo(startXPx - offsetPx - markLenPx, yT);
        ctx.lineTo(startXPx - offsetPx, yT);
        ctx.moveTo(startXPx - offsetPx - markLenPx, yB);
        ctx.lineTo(startXPx - offsetPx, yB);
        ctx.moveTo(startXPx + gridWPx + offsetPx, yT);
        ctx.lineTo(startXPx + gridWPx + offsetPx + markLenPx, yT);
        ctx.moveTo(startXPx + gridWPx + offsetPx, yB);
        ctx.lineTo(startXPx + gridWPx + offsetPx + markLenPx, yB);
        ctx.stroke();
      }
      ctx.restore();
    }

    return canvas;
  }

  async function handleExportPdf() {
    if (exportStatus !== 'idle' || !labelSrc) return;
    setExportStatus('pdf');
    try {
      await new Promise((r) => setTimeout(r, 30));
      const canvas = await renderImposedSheetCanvas();
      const imgData = canvas.toDataURL('image/jpeg', 0.96);
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'in',
        format: [SHEET_W_IN, SHEET_H_IN],
        compress: true,
      });
      pdf.addImage(imgData, 'JPEG', 0, 0, SHEET_W_IN, SHEET_H_IN);
      pdf.save(`plantilla-${sanitizeFileSlug(name)}-12x18-${layout.totalLabels}etq.pdf`);
      setExportedFeedback('pdf');
      window.setTimeout(() => setExportedFeedback(null), 2500);
    } finally {
      setExportStatus('idle');
    }
  }

  async function handleExportPng() {
    if (exportStatus !== 'idle' || !labelSrc) return;
    setExportStatus('png');
    try {
      await new Promise((r) => setTimeout(r, 30));
      const canvas = await renderImposedSheetCanvas();
      const link = document.createElement('a');
      link.download = `plantilla-${sanitizeFileSlug(name)}-12x18-300dpi.png`;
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

  const slug = sanitizeFileSlug(name);

  return (
    <div className="space-y-8">
      {/* Paired Product + Label Cards with Edit & Remove Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <article className="bg-slate-50 border border-slate-200 rounded-2xl p-5 flex items-center gap-4">
          <button
            type="button"
            onClick={() =>
              productSrc &&
              onOpenLightbox({
                id: `${templateId}-product`,
                title: `${name} · Producto`,
                imageSrc: productSrc,
                downloadName: `${slug}-producto.png`,
                dimensionsNote: subtitle,
              })
            }
            disabled={!productSrc}
            className="w-24 h-24 rounded-xl bg-white border border-slate-200 p-2 shrink-0 flex items-center justify-center overflow-hidden cursor-pointer disabled:cursor-default"
          >
            {productSrc ? (
              <img
                src={productSrc}
                alt={name}
                className="w-full h-full object-contain"
              />
            ) : (
              <ImagePlus className="w-7 h-7 text-slate-300" aria-hidden="true" />
            )}
          </button>
          <div className="min-w-0 flex-1 space-y-2">
            <div>
              <span className="text-xs font-semibold text-emerald-800">
                Imagen del producto
              </span>
              <h3 className="font-display text-base font-bold text-slate-900 truncate">
                {name}
              </h3>
              <p className="text-xs text-slate-600 line-clamp-1">{subtitle}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <label className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer transition-colors">
                <Upload className="w-3 h-3" aria-hidden="true" />
                <span>{productSrc ? 'Cambiar imagen' : 'Subir imagen'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleProductInputChange}
                  className="sr-only"
                />
              </label>

              {productSrc && (
                <button
                  type="button"
                  onClick={onRemoveProduct}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-rose-700 bg-white border border-rose-200 hover:bg-rose-50 rounded-lg cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                  <span>Quitar imagen</span>
                </button>
              )}

              <button
                type="button"
                onClick={onDeleteTemplate}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer transition-colors"
              >
                <X className="w-3 h-3" aria-hidden="true" />
                <span>Eliminar plantilla</span>
              </button>
            </div>
          </div>
        </article>

        <article className="bg-slate-50 border border-slate-200 rounded-2xl p-5 flex items-center gap-4">
          <button
            type="button"
            onClick={() =>
              labelSrc &&
              onOpenLightbox({
                id: `${templateId}-label`,
                title: `${name} · Etiqueta para impresión`,
                imageSrc: labelSrc,
                downloadName: `${slug}-etiqueta.png`,
                dimensionsNote: `${uprightWIn.toFixed(2)}" × ${uprightHIn.toFixed(2)}" · Lista para planilla 12×18"`,
              })
            }
            disabled={!labelSrc}
            className="w-28 h-24 rounded-xl bg-white border border-slate-200 p-2 shrink-0 flex items-center justify-center overflow-hidden cursor-pointer disabled:cursor-default"
          >
            {labelSrc ? (
              <img
                src={labelSrc}
                alt={`Etiqueta de ${name}`}
                className="w-full h-full object-contain"
              />
            ) : (
              <Upload className="w-6 h-6 text-slate-300" aria-hidden="true" />
            )}
          </button>
          <div className="min-w-0 flex-1 space-y-2">
            <div>
              <span className="text-xs font-semibold text-slate-600">
                Etiqueta para planilla 12×18"
              </span>
              <p className="font-mono text-xs text-slate-800 tabular-nums mt-0.5">
                {labelSrc
                  ? `${uprightWIn.toFixed(2)}" × ${uprightHIn.toFixed(2)}" (${(uprightWIn * 2.54).toFixed(1)} × ${(uprightHIn * 2.54).toFixed(1)} cm)`
                  : 'Sin etiqueta asignada'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <label className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer transition-colors">
                <Upload className="w-3 h-3" aria-hidden="true" />
                <span>{labelSrc ? 'Cambiar etiqueta' : 'Subir etiqueta'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLabelInputChange}
                  className="sr-only"
                />
              </label>

              {labelSrc && (
                <button
                  type="button"
                  onClick={onRemoveLabel}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-rose-700 bg-white border border-rose-200 hover:bg-rose-50 rounded-lg cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                  <span>Quitar etiqueta</span>
                </button>
              )}

              {labelSrc && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenLightbox({
                      id: `${templateId}-label`,
                      title: `${name} · Etiqueta`,
                      imageSrc: labelSrc,
                      downloadName: `${slug}-etiqueta.png`,
                      dimensionsNote: `${uprightWIn.toFixed(2)}" × ${uprightHIn.toFixed(2)}"`,
                    })
                  }
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-800 hover:text-emerald-900 cursor-pointer"
                >
                  <Maximize2 className="w-3 h-3" aria-hidden="true" />
                  <span>Ampliar</span>
                </button>
              )}
            </div>

            {!isCustom && hasOverride && onRestoreBuiltin && (
              <button
                type="button"
                onClick={onRestoreBuiltin}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Restaurar imágenes originales</span>
              </button>
            )}
          </div>
        </article>
      </div>

      {/* Main Imposition Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-5 bg-slate-50 border border-slate-200 rounded-2xl p-6">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800">
                Medida de etiqueta (pulgadas)
              </span>
              {naturalDims && (
                <button
                  type="button"
                  onClick={handleFitOriginalRatio}
                  className="text-xs font-medium text-emerald-800 hover:underline cursor-pointer"
                >
                  Ajustar a proporción original
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1 text-xs text-slate-600">
                <span>Ancho (pulg.)</span>
                <input
                  type="number"
                  step="0.05"
                  min={0.8}
                  max={11}
                  value={uprightWIn}
                  onChange={(e) => handleWidthChange(parseFloat(e.target.value))}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono text-sm text-slate-900 tabular-nums focus:outline-2 focus:outline-emerald-800"
                />
              </label>

              <label className="block space-y-1 text-xs text-slate-600">
                <span>Alto (pulg.)</span>
                <input
                  type="number"
                  step="0.05"
                  min={0.6}
                  max={16}
                  value={uprightHIn}
                  onChange={(e) => handleHeightChange(parseFloat(e.target.value))}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono text-sm text-slate-900 tabular-nums focus:outline-2 focus:outline-emerald-800"
                />
              </label>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={keepRatio}
                onChange={(e) => setKeepRatio(e.target.checked)}
                className="accent-emerald-800"
              />
              <span>Mantener proporción de la imagen al cambiar medida</span>
            </label>
          </div>

          {/* Expiry Date & Barcode Controls */}
          <LabelExtrasControls
            extras={extras}
            onChange={handleUpdateExtras}
            showPositionControls
          />

          {/* Orientation */}
          <div className="space-y-2 pt-2 border-t border-slate-200">
            <span className="block text-xs font-semibold text-slate-800">
              Orientación en hoja 12×18"
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setOrientation('horizontal')}
                className={`px-3 py-2.5 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  orientation === 'horizontal'
                    ? 'bg-emerald-800 text-white border-emerald-800'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Horizontal directa</span>
              </button>
              <button
                type="button"
                onClick={() => setOrientation('rotated90')}
                className={`px-3 py-2.5 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  orientation === 'rotated90'
                    ? 'bg-emerald-800 text-white border-emerald-800'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Vertical 90°</span>
              </button>
            </div>
          </div>

          {/* Spacing & Margin */}
          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-200">
            <label className="block space-y-1.5 text-xs">
              <span className="font-semibold text-slate-700">Separación (pulg.)</span>
              <input
                type="range"
                min={0}
                max={0.25}
                step={0.01}
                value={gapIn}
                onChange={(e) => setGapIn(parseFloat(e.target.value))}
                className="w-full accent-emerald-800"
              />
              <span className="block font-mono text-slate-500 tabular-nums">
                {gapIn.toFixed(2)}" ({(gapIn * 25.4).toFixed(1)} mm)
              </span>
            </label>

            <label className="block space-y-1.5 text-xs">
              <span className="font-semibold text-slate-700">Margen hoja (pulg.)</span>
              <input
                type="range"
                min={0.25}
                max={0.5}
                step={0.05}
                value={marginIn}
                onChange={(e) => setMarginIn(parseFloat(e.target.value))}
                className="w-full accent-emerald-800"
              />
              <span className="block font-mono text-slate-500 tabular-nums">
                {marginIn.toFixed(2)}" ({(marginIn * 25.4).toFixed(1)} mm)
              </span>
            </label>
          </div>

          <label className="flex items-center justify-between gap-3 pt-2 border-t border-slate-200 text-xs cursor-pointer">
            <span className="flex items-center gap-2 font-medium text-slate-700">
              <Scissors className="w-4 h-4 text-slate-500" aria-hidden="true" />
              <span>Incluir guías de corte en bordes</span>
            </span>
            <input
              type="checkbox"
              checked={showCropMarks}
              onChange={(e) => setShowCropMarks(e.target.checked)}
              className="accent-emerald-800"
            />
          </label>

          {/* Layout summary */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-4">
            <div>
              <span className="block text-xs text-slate-500">Capacidad por pliego 12×18"</span>
              <span className="font-display text-lg font-bold text-slate-900 tabular-nums">
                {layout.totalLabels} etiquetas ({layout.cols} × {layout.rows})
              </span>
            </div>
            <div className="text-right font-mono text-xs text-slate-600 tabular-nums">
              <div>{cellWIn.toFixed(2)}" × {cellHIn.toFixed(2)}"</div>
              <div>{(cellWIn * 2.54).toFixed(1)} × {(cellHIn * 2.54).toFixed(1)} cm</div>
            </div>
          </div>

          {/* Export Buttons */}
          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={exportStatus !== 'idle' || !labelSrc}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {exportedFeedback === 'pdf' ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>PDF 12×18" descargado</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {exportStatus === 'pdf'
                      ? 'Generando PDF 300 DPI...'
                      : `Descargar PDF 12×18" (${layout.totalLabels} etiquetas)`}
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleExportPng}
              disabled={exportStatus !== 'idle' || !labelSrc}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {exportedFeedback === 'png' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  <span>PNG 300 DPI descargado</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {exportStatus === 'png'
                      ? 'Exportando PNG 300 DPI...'
                      : 'Descargar Planilla PNG (3600 × 5400 px)'}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right: Single Label Live Preview + 12x18 SVG Preview */}
        <div className="lg:col-span-7 bg-slate-50 border border-slate-200 rounded-2xl p-5 sm:p-7 flex flex-col items-center gap-5">
          {labelSrc && (
            <div className="w-full bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span className="font-semibold text-slate-800">
                  Vista previa de 1 etiqueta (caducidad y código dentro)
                </span>
                <span className="font-mono tabular-nums">
                  {uprightWIn.toFixed(2)}" × {uprightHIn.toFixed(2)}"
                </span>
              </div>
              <div className="w-full flex justify-center bg-slate-50 rounded-lg p-3 border border-slate-100">
                <svg
                  viewBox={`0 0 ${uprightWIn} ${uprightHIn}`}
                  className="w-full max-w-[420px] max-h-[220px] h-auto block shadow-xs rounded"
                  role="img"
                  aria-label={`Vista previa individual de ${name}`}
                >
                  <image
                    href={labelSrc}
                    x="0"
                    y="0"
                    width={uprightWIn}
                    height={uprightHIn}
                    preserveAspectRatio="none"
                  />
                  {hasExtras && (
                    <InsideExtrasSvg w={uprightWIn} h={uprightHIn} extras={extras} />
                  )}
                </svg>
              </div>
            </div>
          )}

          <div className="w-full flex items-center justify-between text-xs text-slate-600">
            <span className="font-semibold text-slate-800 truncate">
              Vista previa de planilla · {name}
            </span>
            <span className="font-mono tabular-nums shrink-0">12.00" × 18.00"</span>
          </div>

          {!labelSrc ? (
            <div className="w-full max-w-[490px] aspect-[12/18] bg-white rounded-xl shadow-sm border border-dashed border-slate-300 p-8 flex flex-col items-center justify-center text-center gap-3">
              <Upload className="w-10 h-10 text-slate-300" aria-hidden="true" />
              <p className="text-sm font-semibold text-slate-800">
                Esta plantilla no tiene imagen de etiqueta asignada
              </p>
              <p className="text-xs text-slate-500 max-w-xs">
                Haz clic en &ldquo;Subir etiqueta&rdquo; en la tarjeta superior para colocar una nueva imagen en esta planilla 12×18".
              </p>
              <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer">
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Subir etiqueta</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLabelInputChange}
                  className="sr-only"
                />
              </label>
            </div>
          ) : (
            <div className="w-full max-w-[490px] bg-white rounded-xl shadow-md border border-slate-200 p-2">
              <svg
                viewBox="0 0 12 18"
                className="w-full h-auto block"
                role="img"
                aria-label={`Planilla de impresión 12 por 18 pulgadas para ${name} con ${layout.totalLabels} etiquetas`}
              >
                <rect x="0" y="0" width="12" height="18" fill="#FFFFFF" />
                <rect
                  x={marginIn}
                  y={marginIn}
                  width={SHEET_W_IN - marginIn * 2}
                  height={SHEET_H_IN - marginIn * 2}
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="0.015"
                  strokeDasharray="0.12 0.12"
                />

                {cells.map((cell) => (
                  <g key={cell.key}>
                    <g
                      transform={
                        orientation === 'rotated90'
                          ? `translate(${cell.x}, ${cell.y + cellHIn}) rotate(-90)`
                          : `translate(${cell.x}, ${cell.y})`
                      }
                    >
                      <image
                        href={labelSrc}
                        x="0"
                        y="0"
                        width={uprightWIn}
                        height={uprightHIn}
                        preserveAspectRatio="none"
                      />
                      {hasExtras && (
                        <InsideExtrasSvg
                          w={uprightWIn}
                          h={uprightHIn}
                          extras={extras}
                        />
                      )}
                    </g>
                  </g>
                ))}

                {showCropMarks &&
                  cropLines.map((line) => (
                    <line
                      key={line.key}
                      x1={line.x1}
                      y1={line.y1}
                      x2={line.x2}
                      y2={line.y2}
                      stroke="#64748B"
                      strokeWidth="0.015"
                    />
                  ))}
              </svg>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function TemplatesFilterStudio({ onOpenLightbox }: TemplatesFilterStudioProps) {
  const [customTemplates, setCustomTemplates] = useState<CustomLabelTemplate[]>([]);
  const [prefs, setPrefs] = useState<TemplatePreferences>({ deletedIds: [], overrides: {} });
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<FilterCategory>('todas');
  const [selectedId, setSelectedId] = useState<string>('pulmonar-ambar');

  // Upload drawer state
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [uploadName, setUploadName] = useState('');
  const [uploadSubtitle, setUploadSubtitle] = useState('');
  const [uploadLabelSrc, setUploadLabelSrc] = useState<string | null>(null);
  const [uploadProductSrc, setUploadProductSrc] = useState<string | null>(null);
  const [uploadNaturalDims, setUploadNaturalDims] = useState<{ w: number; h: number }>({
    w: 1200,
    h: 600,
  });
  const [uploadWIn, setUploadWIn] = useState(4.0);
  const [uploadHIn, setUploadHIn] = useState(2.0);
  const [uploadLockRatio, setUploadLockRatio] = useState(true);
  const [uploadExtras, setUploadExtras] = useState<LabelExtrasConfig>(DEFAULT_LABEL_EXTRAS);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isSavingUpload, setIsSavingUpload] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([loadCustomTemplatesFromStorage(), loadPrefsFromStorage()]).then(
      ([loadedCustom, loadedPrefs]) => {
        if (active) {
          setCustomTemplates(loadedCustom);
          setPrefs(loadedPrefs);
        }
      }
    );
    return () => {
      active = false;
    };
  }, []);

  function updatePrefs(updater: (prev: TemplatePreferences) => TemplatePreferences) {
    setPrefs((prev) => {
      const next = updater(prev);
      savePrefsToStorage(next);
      return next;
    });
  }

  const allTemplates: StudioTemplateItem[] = useMemo(() => {
    const deletedSet = new Set(prefs.deletedIds);

    const builtins: StudioTemplateItem[] = [];

    if (!deletedSet.has('pulmonar-ambar')) {
      const ov = prefs.overrides['pulmonar-ambar'];
      builtins.push({
        kind: 'pulmonar-ambar',
        id: 'pulmonar-ambar',
        name: 'Ungüento Pulmonar · Frasco Ámbar',
        subtitle: '50 grs y 100 grs · Envase ámbar tapa negra',
        category: 'pulmonar',
        thumbnailSrc:
          ov && 'productSrc' in ov
            ? ov.productSrc ?? null
            : '/src/assets/images/pulmonar_ambar_50grs_v2_1796539606759.jpg',
        badge: '50 y 100 grs',
      });
    }

    if (!deletedSet.has('pulmonar-tubo-5g')) {
      const ov = prefs.overrides['pulmonar-tubo-5g'];
      builtins.push({
        kind: 'pulmonar-tubo-5g',
        id: 'pulmonar-tubo-5g',
        name: 'Ungüento Pulmonar · Tubo 5 grs',
        subtitle: 'Etiqueta celeste original para tubo aplicador',
        category: 'pulmonar',
        thumbnailSrc:
          ov && 'productSrc' in ov
            ? ov.productSrc ?? null
            : '/assets/aistudio/image_55dcb5f9.png',
        badge: 'Tubo 5 grs',
      });
    }

    for (const item of BUILTIN_IMAGE_TEMPLATES) {
      if (deletedSet.has(item.id)) continue;
      const ov = prefs.overrides[item.id];
      const productSrc =
        ov && 'productSrc' in ov ? ov.productSrc ?? null : item.productSrc;
      const labelSrc = ov && 'labelSrc' in ov ? ov.labelSrc ?? null : item.labelSrc;
      builtins.push({
        kind: 'builtin-image',
        id: item.id,
        name: item.name,
        subtitle: item.subtitle,
        category: item.category,
        labelSrc,
        productSrc,
        labelWIn: ov?.labelWIn ?? item.labelWIn,
        labelHIn: ov?.labelHIn ?? item.labelHIn,
        extras: ov?.extras,
        thumbnailSrc: productSrc || labelSrc,
        badge: 'Etiqueta 12×18',
      });
    }

    const customs: StudioTemplateItem[] = customTemplates.map((item) => ({
      kind: 'custom-image' as const,
      ...item,
      thumbnailSrc: item.productSrc || item.labelSrc,
      badge: 'Subida',
    }));

    return [...customs, ...builtins];
  }, [customTemplates, prefs]);

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allTemplates.filter((item) => {
      if (categoryFilter !== 'todas' && item.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.badge.toLowerCase().includes(q)
      );
    });
  }, [allTemplates, categoryFilter, searchQuery]);

  const activeTemplate = useMemo(() => {
    return (
      allTemplates.find((item) => item.id === selectedId) ??
      filteredTemplates[0] ??
      allTemplates[0] ??
      null
    );
  }, [allTemplates, filteredTemplates, selectedId]);

  async function handleLabelFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const img = await loadHtmlImage(dataUrl);
      const w = img.naturalWidth || 1200;
      const h = img.naturalHeight || 600;
      const ratio = w / h;
      const defaultW = 4.0;
      const defaultH = clamp(Number((defaultW / ratio).toFixed(2)), 0.8, 6.0);

      setUploadLabelSrc(dataUrl);
      setUploadNaturalDims({ w, h });
      setUploadWIn(defaultW);
      setUploadHIn(defaultH);
      if (!uploadName.trim()) {
        const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
        if (cleanName) setUploadName(cleanName);
      }
    } catch {
      setUploadError('No se pudo cargar la imagen de la etiqueta. Intenta con PNG, JPG o WebP.');
    }
  }

  async function handleProductFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setUploadProductSrc(dataUrl);
    } catch {
      setUploadError('No se pudo cargar la fotografía del producto.');
    }
  }

  function handleUploadWChange(val: number) {
    if (!Number.isFinite(val)) return;
    const nextW = clamp(Number(val.toFixed(2)), 0.8, 11);
    setUploadWIn(nextW);
    if (uploadLockRatio && uploadNaturalDims.h > 0) {
      const ratio = uploadNaturalDims.w / uploadNaturalDims.h;
      setUploadHIn(clamp(Number((nextW / ratio).toFixed(2)), 0.6, 16));
    }
  }

  function handleUploadHChange(val: number) {
    if (!Number.isFinite(val)) return;
    const nextH = clamp(Number(val.toFixed(2)), 0.6, 16);
    setUploadHIn(nextH);
    if (uploadLockRatio && uploadNaturalDims.w > 0) {
      const ratio = uploadNaturalDims.w / uploadNaturalDims.h;
      setUploadWIn(clamp(Number((nextH * ratio).toFixed(2)), 0.8, 11));
    }
  }

  async function handleSaveNewTemplate(e: FormEvent) {
    e.preventDefault();
    setUploadError(null);

    if (!uploadName.trim()) {
      setUploadError('Escribe el nombre del producto para identificar la plantilla.');
      return;
    }
    if (!uploadLabelSrc) {
      setUploadError('Sube la imagen de la etiqueta que deseas acomodar en la planilla 12×18".');
      return;
    }

    setIsSavingUpload(true);
    try {
      const newTemplate: CustomLabelTemplate = {
        id: `custom-${Date.now()}`,
        name: uploadName.trim(),
        subtitle:
          uploadSubtitle.trim() ||
          `Etiqueta personalizada · ${uploadWIn.toFixed(2)}" × ${uploadHIn.toFixed(2)}"`,
        category: 'subidas',
        labelSrc: uploadLabelSrc,
        productSrc: uploadProductSrc,
        labelWIn: uploadWIn,
        labelHIn: uploadHIn,
        naturalWidth: uploadNaturalDims.w,
        naturalHeight: uploadNaturalDims.h,
        extras: uploadExtras,
        createdAt: Date.now(),
      };

      await saveCustomTemplateToStorage(newTemplate);
      setCustomTemplates((prev) => [newTemplate, ...prev]);
      setSelectedId(newTemplate.id);
      setCategoryFilter('todas');
      setSearchQuery('');
      setShowUploadForm(false);

      // Reset form
      setUploadName('');
      setUploadSubtitle('');
      setUploadLabelSrc(null);
      setUploadProductSrc(null);
      setUploadExtras(DEFAULT_LABEL_EXTRAS);
    } finally {
      setIsSavingUpload(false);
    }
  }

  async function handleDeleteTemplate(item: StudioTemplateItem) {
    if (item.kind === 'custom-image') {
      await deleteCustomTemplateFromStorage(item.id);
      setCustomTemplates((prev) => prev.filter((t) => t.id !== item.id));
    } else {
      updatePrefs((prev) => ({
        ...prev,
        deletedIds: prev.deletedIds.includes(item.id)
          ? prev.deletedIds
          : [...prev.deletedIds, item.id],
      }));
    }
    if (selectedId === item.id) {
      const nextFallback = allTemplates.find((t) => t.id !== item.id);
      if (nextFallback) setSelectedId(nextFallback.id);
    }
  }

  async function handleUpdateCustomTemplate(
    id: string,
    patch: Partial<CustomLabelTemplate>
  ) {
    setCustomTemplates((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const updated = { ...item, ...patch };
        saveCustomTemplateToStorage(updated);
        return updated;
      })
    );
  }

  function handleUpdateBuiltinOverride(
    id: string,
    patch: Partial<BuiltinTemplateOverride>
  ) {
    updatePrefs((prev) => ({
      ...prev,
      overrides: {
        ...prev.overrides,
        [id]: {
          ...prev.overrides[id],
          ...patch,
        },
      },
    }));
  }

  function handleRestoreBuiltinOverride(id: string) {
    updatePrefs((prev) => {
      const nextOverrides = { ...prev.overrides };
      delete nextOverrides[id];
      return {
        ...prev,
        overrides: nextOverrides,
      };
    });
  }

  function handleRestoreAllDeletedBuiltins() {
    updatePrefs((prev) => ({
      ...prev,
      deletedIds: [],
    }));
  }

  return (
    <section id="plantillas" className="border-t border-slate-200 bg-white">
      <div className="max-w-6xl mx-auto px-6 py-16 space-y-8">
        {/* Section Header + Upload Action */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-emerald-800">
              <span>Planillas de impresión 12 × 18 pulgadas</span>
              <span aria-hidden="true">·</span>
              <span>Filtro por producto</span>
              <span aria-hidden="true">·</span>
              <span>Caducidad y código de barras</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Plantillas por producto y carga de nuevas etiquetas
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Filtra y selecciona cualquier plantilla, cambia o elimina la etiqueta o la imagen del producto, y agrega espacio para fecha de caducidad y código de barras listo para imprimir en 12×18".
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
            {prefs.deletedIds.length > 0 && (
              <button
                type="button"
                onClick={handleRestoreAllDeletedBuiltins}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Restaurar eliminadas ({prefs.deletedIds.length})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowUploadForm((prev) => !prev)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {showUploadForm ? (
                <>
                  <X className="w-4 h-4" aria-hidden="true" />
                  <span>Cerrar carga</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Subir etiqueta y producto</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Inline Upload Form */}
        {showUploadForm && (
          <form
            onSubmit={handleSaveNewTemplate}
            className="bg-slate-50 border border-emerald-200 rounded-2xl p-6 space-y-6 shadow-xs"
          >
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  Agregar nueva plantilla con etiqueta y producto
                </h3>
                <p className="text-xs text-slate-600">
                  La plantilla se guarda en tu navegador para que puedas filtrarla, editarla o generar PDF 12×18" cuando quieras.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <label className="block space-y-1.5 text-xs">
                <span className="font-semibold text-slate-800">
                  Nombre del producto *
                </span>
                <input
                  type="text"
                  required
                  placeholder="Ej. Pomada de Árnica 60 grs"
                  value={uploadName}
                  onChange={(e) => setUploadName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-2 focus:outline-emerald-800"
                />
              </label>

              <label className="block space-y-1.5 text-xs">
                <span className="font-semibold text-slate-800">
                  Presentación o notas (opcional)
                </span>
                <input
                  type="text"
                  placeholder="Ej. Frasco vidrio ámbar · Cont. Neto 60 grs"
                  value={uploadSubtitle}
                  onChange={(e) => setUploadSubtitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-2 focus:outline-emerald-800"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Label image upload */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800">
                    Archivo de la etiqueta (PNG, JPG, WebP o SVG) *
                  </span>
                  {uploadLabelSrc && (
                    <button
                      type="button"
                      onClick={() => setUploadLabelSrc(null)}
                      className="text-[11px] font-medium text-rose-700 hover:underline cursor-pointer"
                    >
                      Quitar etiqueta
                    </button>
                  )}
                </div>
                <label className="flex items-center gap-4 p-4 bg-white border-2 border-dashed border-slate-300 hover:border-emerald-700 rounded-xl cursor-pointer transition-colors">
                  <div className="w-20 h-16 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                    {uploadLabelSrc ? (
                      <img
                        src={uploadLabelSrc}
                        alt="Vista previa etiqueta"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <Upload className="w-5 h-5 text-slate-400" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 text-xs">
                    <span className="block font-semibold text-slate-800">
                      {uploadLabelSrc ? 'Cambiar imagen de etiqueta' : 'Seleccionar etiqueta'}
                    </span>
                    <span className="block text-slate-500 mt-0.5">
                      {uploadLabelSrc
                        ? `${uploadNaturalDims.w} × ${uploadNaturalDims.h} px detectados`
                        : 'Esta imagen se acomodará en la planilla 12×18"'}
                    </span>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLabelFileChange}
                    className="sr-only"
                  />
                </label>
              </div>

              {/* Product photo upload */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800">
                    Foto del producto / envase (opcional)
                  </span>
                  {uploadProductSrc && (
                    <button
                      type="button"
                      onClick={() => setUploadProductSrc(null)}
                      className="text-[11px] font-medium text-rose-700 hover:underline cursor-pointer"
                    >
                      Quitar imagen
                    </button>
                  )}
                </div>
                <label className="flex items-center gap-4 p-4 bg-white border-2 border-dashed border-slate-300 hover:border-emerald-700 rounded-xl cursor-pointer transition-colors">
                  <div className="w-20 h-16 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                    {uploadProductSrc ? (
                      <img
                        src={uploadProductSrc}
                        alt="Vista previa producto"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <ImagePlus className="w-5 h-5 text-slate-400" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 text-xs">
                    <span className="block font-semibold text-slate-800">
                      {uploadProductSrc ? 'Cambiar foto del producto' : 'Seleccionar foto del producto'}
                    </span>
                    <span className="block text-slate-500 mt-0.5">
                      Se muestra como miniatura en el filtro y en la ficha de plantilla
                    </span>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleProductFileChange}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>

            {/* Size setup */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-semibold text-slate-800">
                  Tamaño real de impresión de cada etiqueta (en pulgadas)
                </span>
                <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={uploadLockRatio}
                    onChange={(e) => setUploadLockRatio(e.target.checked)}
                    className="accent-emerald-800"
                  />
                  <span>Bloquear proporción original</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
                <label className="block space-y-1 text-xs text-slate-600">
                  <span>Ancho (pulg.)</span>
                  <input
                    type="number"
                    step="0.05"
                    min={0.8}
                    max={11}
                    value={uploadWIn}
                    onChange={(e) => handleUploadWChange(parseFloat(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono text-sm text-slate-900 tabular-nums"
                  />
                </label>
                <label className="block space-y-1 text-xs text-slate-600">
                  <span>Alto (pulg.)</span>
                  <input
                    type="number"
                    step="0.05"
                    min={0.6}
                    max={16}
                    value={uploadHIn}
                    onChange={(e) => handleUploadHChange(parseFloat(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono text-sm text-slate-900 tabular-nums"
                  />
                </label>
                <div className="sm:col-span-2 flex flex-wrap gap-2">
                  {[
                    { label: '3.60" × 1.65" (50g)', w: 3.6, h: 1.65 },
                    { label: '4.50" × 1.95" (100g)', w: 4.5, h: 1.95 },
                    { label: '2.32" × 2.50" (Tubo)', w: 2.32, h: 2.5 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setUploadLockRatio(false);
                        setUploadWIn(preset.w);
                        setUploadHIn(preset.h);
                      }}
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Optional Caducidad & Barcode right at upload */}
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <LabelExtrasControls
                extras={uploadExtras}
                onChange={setUploadExtras}
                showPositionControls
              />
            </div>

            {uploadError && (
              <p className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3.5 py-2.5">
                {uploadError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowUploadForm(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSavingUpload}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 disabled:opacity-60 rounded-lg cursor-pointer"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>
                  {isSavingUpload
                    ? 'Guardando...'
                    : 'Guardar plantilla y abrir en 12×18"'}
                </span>
              </button>
            </div>
          </form>
        )}

        {/* Filter Bar: Search + Category Filter + Product Cards */}
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filtrar plantilla por producto (ej. Pulmonar, Fungiderm, Johny Boy...)"
                aria-label="Filtrar plantilla por producto"
                className="w-full pl-10 pr-4 py-2 bg-white border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-2 focus:outline-emerald-800"
              />
            </div>

            {/* Category Filter Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'todas', label: `Todas (${allTemplates.length})` },
                  { id: 'pulmonar', label: 'Pulmonar' },
                  { id: 'otros', label: 'Fungiderm y otros' },
                  { id: 'subidas', label: `Subidas (${customTemplates.length})` },
                ] as { id: FilterCategory; label: string }[]
              ).map((tab) => {
                const active = categoryFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCategoryFilter(tab.id)}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-emerald-800 text-white border-emerald-800'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Filtered Selectable Product Template Cards */}
          {filteredTemplates.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-xl p-8 text-center space-y-3">
              <p className="text-sm font-medium text-slate-700">
                No hay plantillas que coincidan con tu filtro actual.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setCategoryFilter('todas');
                  }}
                  className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Mostrar todas
                </button>
                <button
                  type="button"
                  onClick={() => setShowUploadForm(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Subir etiqueta y producto</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {filteredTemplates.map((item) => {
                const isSelected = activeTemplate?.id === item.id;
                return (
                  <div
                    key={item.id}
                    className={`relative group rounded-xl border transition-all flex items-center gap-3 p-3 ${
                      isSelected
                        ? 'bg-emerald-50/90 border-emerald-700 ring-1 ring-emerald-700'
                        : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/60'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div className="w-12 h-12 rounded-lg bg-white border border-slate-200 p-1 shrink-0 flex items-center justify-center overflow-hidden">
                        {item.thumbnailSrc ? (
                          <img
                            src={item.thumbnailSrc}
                            alt={item.name}
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <ImagePlus className="w-5 h-5 text-slate-300" aria-hidden="true" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <span
                          className={`block text-[11px] font-semibold ${
                            isSelected ? 'text-emerald-800' : 'text-slate-500'
                          }`}
                        >
                          {item.badge}
                        </span>
                        <span className="block text-xs font-bold text-slate-900 truncate">
                          {item.name}
                        </span>
                        <span className="block text-[11px] text-slate-500 truncate">
                          {item.subtitle}
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteTemplate(item)}
                      title="Eliminar plantilla"
                      aria-label={`Eliminar plantilla ${item.name}`}
                      className="p-1.5 text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Active Template Studio View */}
        {activeTemplate && (
          <div className="pt-2">
            {activeTemplate.kind === 'pulmonar-ambar' && (
              <PulmonaryAmberJarStudio
                embedded
                onOpenLightbox={onOpenLightbox}
                customProductSrc={prefs.overrides['pulmonar-ambar']?.productSrc}
                onChangeProductSrc={(src) =>
                  handleUpdateBuiltinOverride('pulmonar-ambar', { productSrc: src })
                }
                onDeleteTemplate={() => handleDeleteTemplate(activeTemplate)}
              />
            )}

            {activeTemplate.kind === 'pulmonar-tubo-5g' && (
              <LungOintmentSheetStudio
                embedded
                customProductSrc={prefs.overrides['pulmonar-tubo-5g']?.productSrc}
                onChangeProductSrc={(src) =>
                  handleUpdateBuiltinOverride('pulmonar-tubo-5g', { productSrc: src })
                }
                onDeleteTemplate={() => handleDeleteTemplate(activeTemplate)}
              />
            )}

            {activeTemplate.kind === 'builtin-image' && (
              <ImageTemplateImposer
                templateId={activeTemplate.id}
                name={activeTemplate.name}
                subtitle={activeTemplate.subtitle}
                labelSrc={activeTemplate.labelSrc}
                productSrc={activeTemplate.productSrc}
                initialWIn={activeTemplate.labelWIn}
                initialHIn={activeTemplate.labelHIn}
                initialExtras={activeTemplate.extras}
                isCustom={false}
                hasOverride={Boolean(prefs.overrides[activeTemplate.id])}
                onRestoreBuiltin={() => handleRestoreBuiltinOverride(activeTemplate.id)}
                onReplaceLabel={(labelSrc, labelWIn, labelHIn) =>
                  handleUpdateBuiltinOverride(activeTemplate.id, {
                    labelSrc,
                    labelWIn,
                    labelHIn,
                  })
                }
                onRemoveLabel={() =>
                  handleUpdateBuiltinOverride(activeTemplate.id, { labelSrc: null })
                }
                onReplaceProduct={(productSrc) =>
                  handleUpdateBuiltinOverride(activeTemplate.id, { productSrc })
                }
                onRemoveProduct={() =>
                  handleUpdateBuiltinOverride(activeTemplate.id, { productSrc: null })
                }
                onExtrasChange={(extras) =>
                  handleUpdateBuiltinOverride(activeTemplate.id, { extras })
                }
                onDeleteTemplate={() => handleDeleteTemplate(activeTemplate)}
                onOpenLightbox={onOpenLightbox}
              />
            )}

            {activeTemplate.kind === 'custom-image' && (
              <ImageTemplateImposer
                templateId={activeTemplate.id}
                name={activeTemplate.name}
                subtitle={activeTemplate.subtitle}
                labelSrc={activeTemplate.labelSrc}
                productSrc={activeTemplate.productSrc}
                initialWIn={activeTemplate.labelWIn}
                initialHIn={activeTemplate.labelHIn}
                initialExtras={activeTemplate.extras}
                isCustom
                onReplaceLabel={(labelSrc, labelWIn, labelHIn, naturalWidth, naturalHeight) =>
                  handleUpdateCustomTemplate(activeTemplate.id, {
                    labelSrc,
                    labelWIn,
                    labelHIn,
                    naturalWidth,
                    naturalHeight,
                  })
                }
                onRemoveLabel={() =>
                  handleUpdateCustomTemplate(activeTemplate.id, { labelSrc: null })
                }
                onReplaceProduct={(productSrc) =>
                  handleUpdateCustomTemplate(activeTemplate.id, { productSrc })
                }
                onRemoveProduct={() =>
                  handleUpdateCustomTemplate(activeTemplate.id, { productSrc: null })
                }
                onExtrasChange={(extras) =>
                  handleUpdateCustomTemplate(activeTemplate.id, { extras })
                }
                onDeleteTemplate={() => handleDeleteTemplate(activeTemplate)}
                onOpenLightbox={onOpenLightbox}
              />
            )}
          </div>
        )}
      </div>
    </section>
  );
}
