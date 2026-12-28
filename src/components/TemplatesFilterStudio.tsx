/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { jsPDF } from 'jspdf';
import {
  Check,
  Cloud,
  CloudOff,
  Download,
  ImagePlus,
  Layers,
  Loader2,
  LogIn,
  LogOut,
  Maximize2,
  Minus,
  Plus,
  RefreshCw,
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
import { useFirebase } from './FirebaseProvider';
import { formatFriendlyFirebaseError } from '../firebase';
import {
  DEFAULT_LABEL_EXTRAS,
  drawInsideExtrasOnCanvas,
  getClampedCornerRadius,
  type LabelExtrasConfig,
} from '../utils/labelExtras';
import { compressImageFile, loadHtmlImage } from '../utils/imageCompression';
import {
  createCloudCustomTemplate,
  deleteCloudBuiltinOverride,
  deleteCloudCustomTemplate,
  loadCloudCustomTemplates,
  loadCloudPreferences,
  saveCloudBuiltinOverride,
  saveCloudDeletedIds,
  updateCloudCustomTemplate,
} from '../utils/templatesCloudStore';
import { InsideExtrasSvg, LabelExtrasControls } from './LabelExtrasSvg';
import type { CustomPromoProductInput } from '../utils/customPromoProducts';
import type { VideoProductTemplateSeed } from './PromoVideoStudio';

export interface LightboxAsset {
  id: string;
  title: string;
  imageSrc: string;
  downloadName: string;
  dimensionsNote: string;
}

interface TemplatesFilterStudioProps {
  onOpenLightbox: (asset: LightboxAsset) => void;
  onCustomTemplatesChange?: (items: CustomPromoProductInput[]) => void;
  onOpenInVideoPromo?: (templateId: string) => void;
  videoProductSeeds?: VideoProductTemplateSeed[];
  requestedTemplateSelection?: { templateId: string; nonce: number } | null;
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
  adSrc?: string | null;
  thumbDataUrl?: string;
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
  adSrc?: string | null;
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
      tx.onerror = () => reject(tx.error ?? new Error('Error guardando en IndexedDB'));
    });
    db.close();
  } catch (idbError) {
    try {
      const raw = localStorage.getItem(LS_FALLBACK_KEY);
      const existing = raw ? (JSON.parse(raw) as CustomLabelTemplate[]) : [];
      const next = [item, ...(Array.isArray(existing) ? existing.filter((t) => t.id !== item.id) : [])];
      localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(next));
    } catch {
      const msg = idbError instanceof Error ? idbError.message : '';
      throw new Error(
        msg.toLowerCase().includes('quota')
          ? 'El almacenamiento local del navegador está lleno. Conecta tu cuenta de Google (Firebase) para guardar más etiquetas en la nube o elimina plantillas antiguas.'
          : 'No se pudo guardar en el almacenamiento local del navegador. Conecta tu cuenta de Google (Firebase) para guardar en la nube.'
      );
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

// Image loading & compression helpers are imported from ../utils/imageCompression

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

const CM_PER_IN = 2.54;
const MIN_LABEL_W_CM = 1.5;
const MAX_LABEL_W_CM = 28.5;
const MIN_LABEL_H_CM = 1.5;
const MAX_LABEL_H_CM = 43.0;

function inToCm(inches: number): number {
  return inches * CM_PER_IN;
}

function cmToIn(cm: number): number {
  return cm / CM_PER_IN;
}

function formatCmInput(cm: number): string {
  return Number(cm.toFixed(2)).toString();
}

interface CmDimensionInputProps {
  label: string;
  valueIn: number;
  minCm: number;
  maxCm: number;
  onChangeIn: (nextIn: number) => void;
  bgClass?: string;
}

function CmDimensionInput({
  label,
  valueIn,
  minCm,
  maxCm,
  onChangeIn,
  bgClass = 'bg-white',
}: CmDimensionInputProps) {
  const cmValue = inToCm(valueIn);
  const [isFocused, setIsFocused] = useState(false);
  const [draft, setDraft] = useState<string>(() => formatCmInput(cmValue));

  useEffect(() => {
    if (!isFocused) {
      setDraft(formatCmInput(cmValue));
    }
  }, [cmValue, isFocused]);

  function parseDraft(raw: string): number | null {
    const normalized = raw.trim().replace(',', '.');
    if (!normalized) return null;
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : null;
  }

  function handleTextChange(raw: string) {
    // Allow free entry of digits, dot or comma while typing
    if (!/^[0-9.,]*$/.test(raw)) return;
    setDraft(raw);
    const parsed = parseDraft(raw);
    if (parsed !== null && parsed >= minCm && parsed <= maxCm) {
      onChangeIn(Number(cmToIn(parsed).toFixed(4)));
    }
  }

  function commitDraft() {
    setIsFocused(false);
    const parsed = parseDraft(draft);
    if (parsed === null) {
      setDraft(formatCmInput(cmValue));
      return;
    }
    const clampedCm = clamp(Number(parsed.toFixed(2)), minCm, maxCm);
    setDraft(formatCmInput(clampedCm));
    onChangeIn(Number(cmToIn(clampedCm).toFixed(4)));
  }

  function handleStep(deltaCm: number) {
    const current = parseDraft(draft) ?? cmValue;
    const nextCm = clamp(Number((current + deltaCm).toFixed(2)), minCm, maxCm);
    setDraft(formatCmInput(nextCm));
    onChangeIn(Number(cmToIn(nextCm).toFixed(4)));
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium text-slate-700">{label}</span>
        <span className="font-mono text-[11px] text-slate-500 tabular-nums">
          ≈ {valueIn.toFixed(2)}"
        </span>
      </div>

      <div
        className={`flex items-stretch ${bgClass} border border-slate-300 rounded-xl overflow-hidden focus-within:border-emerald-700 focus-within:ring-2 focus-within:ring-emerald-800/20 transition-all`}
      >
        <button
          type="button"
          onClick={(e) => handleStep(e.shiftKey ? -0.5 : -0.1)}
          aria-label={`Reducir ${label.toLowerCase()}`}
          title="Reducir 0.1 cm (Shift: 0.5 cm)"
          className="px-2.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 active:bg-slate-200 transition-colors cursor-pointer flex items-center justify-center shrink-0"
        >
          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
        </button>

        <div className="flex-1 min-w-0 flex items-center border-x border-slate-200">
          <input
            type="text"
            inputMode="decimal"
            value={draft}
            aria-label={`${label} en centímetros`}
            onFocus={(e) => {
              setIsFocused(true);
              e.currentTarget.select();
            }}
            onBlur={commitDraft}
            onChange={(e) => handleTextChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commitDraft();
                e.currentTarget.blur();
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                handleStep(e.shiftKey ? 0.5 : 0.1);
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                handleStep(e.shiftKey ? -0.5 : -0.1);
              }
            }}
            className="w-full min-w-0 px-2.5 py-2 bg-transparent font-mono text-sm font-semibold text-slate-900 text-center tabular-nums focus:outline-none"
          />
          <span className="pr-2.5 text-xs font-semibold text-slate-500 select-none shrink-0">
            cm
          </span>
        </div>

        <button
          type="button"
          onClick={(e) => handleStep(e.shiftKey ? 0.5 : 0.1)}
          aria-label={`Aumentar ${label.toLowerCase()}`}
          title="Aumentar 0.1 cm (Shift: 0.5 cm)"
          className="px-2.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 active:bg-slate-200 transition-colors cursor-pointer flex items-center justify-center shrink-0"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </div>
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
  onReplaceLabel: (
    dataUrl: string,
    wIn: number,
    hIn: number,
    natW: number,
    natH: number,
    thumbDataUrl?: string
  ) => void;
  onRemoveLabel: () => void;
  onReplaceProduct: (dataUrl: string, thumbDataUrl?: string) => void;
  onRemoveProduct: () => void;
  onDimensionsChange?: (wIn: number, hIn: number) => void;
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
  onDimensionsChange,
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
  }, [templateId]);

  useEffect(() => {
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
  }, [templateId, labelSrc]);

  function handleUpdateExtras(next: LabelExtrasConfig) {
    setExtras(next);
    onExtrasChange(next);
  }

  const [assetError, setAssetError] = useState<string | null>(null);

  async function handleLabelInputChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAssetError(null);
    try {
      const compressed = await compressImageFile(file, 'label');
      const w = compressed.naturalWidth || 1200;
      const h = compressed.naturalHeight || 600;
      const ratio = w / h;
      const nextW = uprightWIn || 4.0;
      const nextH = clamp(Number((nextW / ratio).toFixed(2)), 0.6, 16);
      setUprightWIn(nextW);
      setUprightHIn(nextH);
      onReplaceLabel(
        compressed.dataUrl,
        nextW,
        nextH,
        w,
        h,
        compressed.thumbDataUrl
      );
    } catch (err) {
      setAssetError(err instanceof Error ? err.message : 'No se pudo procesar la etiqueta.');
    }
  }

  async function handleProductInputChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAssetError(null);
    try {
      const compressed = await compressImageFile(file, 'product');
      onReplaceProduct(compressed.dataUrl, compressed.thumbDataUrl);
    } catch (err) {
      setAssetError(err instanceof Error ? err.message : 'No se pudo procesar la foto del producto.');
    }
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

  function handleWidthChange(nextRawIn: number) {
    if (!Number.isFinite(nextRawIn)) return;
    const nextW = clamp(Number(nextRawIn.toFixed(4)), cmToIn(MIN_LABEL_W_CM), cmToIn(MAX_LABEL_W_CM));
    let nextH = uprightHIn;
    if (keepRatio && naturalDims) {
      const ratio = naturalDims.w / naturalDims.h;
      nextH = clamp(Number((nextW / ratio).toFixed(4)), cmToIn(MIN_LABEL_H_CM), cmToIn(MAX_LABEL_H_CM));
    }
    setUprightWIn(nextW);
    setUprightHIn(nextH);
    onDimensionsChange?.(Number(nextW.toFixed(3)), Number(nextH.toFixed(3)));
  }

  function handleHeightChange(nextRawIn: number) {
    if (!Number.isFinite(nextRawIn)) return;
    const nextH = clamp(Number(nextRawIn.toFixed(4)), cmToIn(MIN_LABEL_H_CM), cmToIn(MAX_LABEL_H_CM));
    let nextW = uprightWIn;
    if (keepRatio && naturalDims) {
      const ratio = naturalDims.w / naturalDims.h;
      nextW = clamp(Number((nextH * ratio).toFixed(4)), cmToIn(MIN_LABEL_W_CM), cmToIn(MAX_LABEL_W_CM));
    }
    setUprightWIn(nextW);
    setUprightHIn(nextH);
    onDimensionsChange?.(Number(nextW.toFixed(3)), Number(nextH.toFixed(3)));
  }

  function handleFitOriginalRatio() {
    if (!naturalDims) return;
    const ratio = naturalDims.w / naturalDims.h;
    setKeepRatio(true);
    const nextH = clamp(
      Number((uprightWIn / ratio).toFixed(4)),
      cmToIn(MIN_LABEL_H_CM),
      cmToIn(MAX_LABEL_H_CM)
    );
    setUprightHIn(nextH);
    onDimensionsChange?.(Number(uprightWIn.toFixed(3)), Number(nextH.toFixed(3)));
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
    const cornerRadiusPx = getClampedCornerRadius(
      uprightWPx,
      uprightArtHPx,
      extras.cornerRadiusMm,
      PRINT_DPI
    );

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

        if (cornerRadiusPx > 0) {
          ctx.beginPath();
          ctx.roundRect(0, 0, uprightWPx, uprightArtHPx, cornerRadiusPx);
          ctx.clip();
        }

        // Draw artwork
        ctx.drawImage(img, 0, 0, uprightWPx, uprightArtHPx);

        // Draw Expiry / Barcode inside the label
        if (hasExtras) {
          drawInsideExtrasOnCanvas(ctx, uprightWPx, uprightArtHPx, extras);
        }
        ctx.restore();

        if (cornerRadiusPx > 0 && showCropMarks) {
          ctx.save();
          ctx.strokeStyle = '#64748B';
          ctx.lineWidth = 2;
          ctx.setLineDash([14, 10]);
          ctx.beginPath();
          ctx.roundRect(x, y, cellWPx, cellHPx, cornerRadiusPx);
          ctx.stroke();
          ctx.restore();
        }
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
      {assetError && (
        <div className="flex items-center justify-between gap-3 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-4 py-2.5">
          <span>{assetError}</span>
          <button
            type="button"
            onClick={() => setAssetError(null)}
            aria-label="Cerrar aviso"
            className="text-rose-500 hover:text-rose-800 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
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
                  ? `${inToCm(uprightWIn).toFixed(1)} × ${inToCm(uprightHIn).toFixed(1)} cm (${uprightWIn.toFixed(2)}" × ${uprightHIn.toFixed(2)}")`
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
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800">
                Medida de etiqueta (cm)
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <CmDimensionInput
                label="Ancho"
                valueIn={uprightWIn}
                minCm={MIN_LABEL_W_CM}
                maxCm={MAX_LABEL_W_CM}
                onChangeIn={handleWidthChange}
              />

              <CmDimensionInput
                label="Alto"
                valueIn={uprightHIn}
                minCm={MIN_LABEL_H_CM}
                maxCm={MAX_LABEL_H_CM}
                onChangeIn={handleHeightChange}
              />
            </div>

            <p className="text-[11px] text-slate-500">
              Escribe con punto o coma, o usa − / + (Shift + clic avanza 0.5 cm).
            </p>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-0.5">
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
              <div className="font-semibold text-slate-800">
                {inToCm(cellWIn).toFixed(1)} × {inToCm(cellHIn).toFixed(1)} cm
              </div>
              <div>{cellWIn.toFixed(2)}" × {cellHIn.toFixed(2)}"</div>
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
                  {inToCm(uprightWIn).toFixed(1)} × {inToCm(uprightHIn).toFixed(1)} cm ({uprightWIn.toFixed(2)}" × {uprightHIn.toFixed(2)}")
                </span>
              </div>
              <div className="w-full flex justify-center bg-slate-50 rounded-lg p-3 border border-slate-100">
                {(() => {
                  const rIn = getClampedCornerRadius(
                    uprightWIn,
                    uprightHIn,
                    extras.cornerRadiusMm,
                    1
                  );
                  const singleClipId = `single-clip-${templateId}`;
                  return (
                    <svg
                      viewBox={`0 0 ${uprightWIn} ${uprightHIn}`}
                      className="w-full max-w-[420px] max-h-[220px] h-auto block drop-shadow-xs"
                      role="img"
                      aria-label={`Vista previa individual de ${name}`}
                    >
                      {rIn > 0 && (
                        <defs>
                          <clipPath id={singleClipId}>
                            <rect
                              x="0"
                              y="0"
                              width={uprightWIn}
                              height={uprightHIn}
                              rx={rIn}
                              ry={rIn}
                            />
                          </clipPath>
                        </defs>
                      )}
                      <g clipPath={rIn > 0 ? `url(#${singleClipId})` : undefined}>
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
                      </g>
                      {rIn > 0 && (
                        <rect
                          x="0.008"
                          y="0.008"
                          width={Math.max(0.01, uprightWIn - 0.016)}
                          height={Math.max(0.01, uprightHIn - 0.016)}
                          rx={rIn}
                          ry={rIn}
                          fill="none"
                          stroke="#64748B"
                          strokeWidth="0.016"
                          strokeDasharray="0.06 0.045"
                        />
                      )}
                    </svg>
                  );
                })()}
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

                {(() => {
                  const rIn = getClampedCornerRadius(
                    uprightWIn,
                    uprightHIn,
                    extras.cornerRadiusMm,
                    1
                  );
                  const sheetClipId = `sheet-clip-${templateId}`;
                  return (
                    <>
                      {rIn > 0 && (
                        <defs>
                          <clipPath id={sheetClipId}>
                            <rect
                              x="0"
                              y="0"
                              width={uprightWIn}
                              height={uprightHIn}
                              rx={rIn}
                              ry={rIn}
                            />
                          </clipPath>
                        </defs>
                      )}
                      {cells.map((cell) => (
                        <g key={cell.key}>
                          <g
                            transform={
                              orientation === 'rotated90'
                                ? `translate(${cell.x}, ${cell.y + cellHIn}) rotate(-90)`
                                : `translate(${cell.x}, ${cell.y})`
                            }
                          >
                            <g clipPath={rIn > 0 ? `url(#${sheetClipId})` : undefined}>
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
                        </g>
                      ))}
                    </>
                  );
                })()}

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

export function TemplatesFilterStudio({
  onOpenLightbox,
  onCustomTemplatesChange,
  onOpenInVideoPromo,
  videoProductSeeds = [],
  requestedTemplateSelection = null,
}: TemplatesFilterStudioProps) {
  const {
    user,
    authReady,
    isAuthenticating,
    authError,
    clearAuthError,
    signInWithGoogle,
    signOutUser,
  } = useFirebase();
  const isCloudReady = Boolean(authReady && user && user.emailVerified);
  const cloudUid = isCloudReady ? user!.uid : null;

  const [customTemplates, setCustomTemplates] = useState<CustomLabelTemplate[]>([]);
  const [localTemplatesForMigration, setLocalTemplatesForMigration] = useState<CustomLabelTemplate[]>([]);
  const [prefs, setPrefs] = useState<TemplatePreferences>({ deletedIds: [], overrides: {} });
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [isMigratingLocal, setIsMigratingLocal] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [syncNoticeTemplateId, setSyncNoticeTemplateId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<FilterCategory>('todas');
  const [selectedId, setSelectedId] = useState<string>('pulmonar-ambar');

  // Upload drawer state
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [uploadName, setUploadName] = useState('');
  const [uploadSubtitle, setUploadSubtitle] = useState('');
  const [uploadLabelSrc, setUploadLabelSrc] = useState<string | null>(null);
  const [uploadLabelThumb, setUploadLabelThumb] = useState<string>('');
  const [uploadLabelBytes, setUploadLabelBytes] = useState<number>(0);
  const [uploadProductSrc, setUploadProductSrc] = useState<string | null>(null);
  const [uploadProductThumb, setUploadProductThumb] = useState<string>('');
  const [uploadProductBytes, setUploadProductBytes] = useState<number>(0);
  const [uploadAdSrc, setUploadAdSrc] = useState<string | null>(null);
  const [uploadAdBytes, setUploadAdBytes] = useState<number>(0);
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
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [isProcessingAd, setIsProcessingAd] = useState(false);
  const [isCreatingAdTemplate, setIsCreatingAdTemplate] = useState(false);

  const extrasDebounceRef = useRef<Record<string, number>>({});

  const refreshFromSource = useCallback(async () => {
    setSyncError(null);
    if (cloudUid) {
      setIsSyncingCloud(true);
      try {
        const [cloudCustom, cloudPrefs, localCustom] = await Promise.all([
          loadCloudCustomTemplates(cloudUid),
          loadCloudPreferences(cloudUid),
          loadCustomTemplatesFromStorage(),
        ]);
        setCustomTemplates(cloudCustom);
        setPrefs(cloudPrefs);
        const cloudIds = new Set(cloudCustom.map((t) => t.id));
        setLocalTemplatesForMigration(localCustom.filter((t) => !cloudIds.has(t.id)));
      } catch (err) {
        setSyncError(formatFriendlyFirebaseError(err));
      } finally {
        setIsSyncingCloud(false);
      }
    } else {
      const [loadedCustom, loadedPrefs] = await Promise.all([
        loadCustomTemplatesFromStorage(),
        loadPrefsFromStorage(),
      ]);
      setCustomTemplates(loadedCustom);
      setPrefs(loadedPrefs);
      setLocalTemplatesForMigration([]);
    }
  }, [cloudUid]);

  useEffect(() => {
    if (!authReady) return;
    refreshFromSource();
  }, [authReady, refreshFromSource]);

  useEffect(() => {
    if (!onCustomTemplatesChange) return;
    onCustomTemplatesChange(
      customTemplates
        .filter((item) => !item.id.startsWith('pub-'))
        .map((item) => ({
          id: item.id,
          name: item.name,
          subtitle: item.subtitle,
          labelSrc: item.labelSrc,
          productSrc: item.productSrc,
          thumbDataUrl: item.thumbDataUrl,
          labelWIn: item.labelWIn,
          labelHIn: item.labelHIn,
        }))
    );
  }, [customTemplates, onCustomTemplatesChange]);

  useEffect(() => {
    return () => {
      Object.values(extrasDebounceRef.current).forEach((timerId) =>
        window.clearTimeout(timerId)
      );
    };
  }, []);

  function updatePrefs(updater: (prev: TemplatePreferences) => TemplatePreferences) {
    setPrefs((prev) => {
      const next = updater(prev);
      if (!cloudUid) {
        savePrefsToStorage(next);
      }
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
        badge: labelSrc ? 'Etiqueta 12×18' : 'Falta etiqueta',
      });
    }

    const existingIds = new Set<string>([
      'pulmonar-ambar',
      'pulmonar-tubo-5g',
      ...BUILTIN_IMAGE_TEMPLATES.map((t) => t.id),
      ...customTemplates.map((t) => t.id),
    ]);

    for (const seed of videoProductSeeds) {
      if (existingIds.has(seed.templateId) || deletedSet.has(seed.templateId)) continue;
      const ov = prefs.overrides[seed.templateId];
      const productSrc =
        ov && 'productSrc' in ov ? ov.productSrc ?? null : seed.productSrc;
      const labelSrc = ov && 'labelSrc' in ov ? ov.labelSrc ?? null : seed.labelSrc;
      builtins.push({
        kind: 'builtin-image',
        id: seed.templateId,
        name: seed.name,
        subtitle: seed.subtitle,
        category: 'otros',
        labelSrc,
        productSrc,
        labelWIn: ov?.labelWIn ?? seed.labelWIn,
        labelHIn: ov?.labelHIn ?? seed.labelHIn,
        extras: ov?.extras,
        thumbnailSrc: productSrc || labelSrc,
        badge: labelSrc ? 'Etiqueta 12×18' : 'Falta etiqueta',
      });
    }

    const customs: StudioTemplateItem[] = customTemplates.map((item) => ({
      kind: 'custom-image' as const,
      ...item,
      thumbnailSrc: item.productSrc || item.thumbDataUrl || item.labelSrc,
      badge: item.id.startsWith('pub-') ? 'Publicidad 12×18' : 'Subida',
    }));

    return [...customs, ...builtins];
  }, [customTemplates, prefs, videoProductSeeds]);

  useEffect(() => {
    if (!requestedTemplateSelection) return;
    const targetId = requestedTemplateSelection.templateId;
    setCategoryFilter('todas');
    setSearchQuery('');
    if (prefs.deletedIds.includes(targetId)) {
      const nextDeleted = prefs.deletedIds.filter((id) => id !== targetId);
      updatePrefs((prev) => ({ ...prev, deletedIds: nextDeleted }));
      if (cloudUid) {
        saveCloudDeletedIds(cloudUid, nextDeleted).catch((err) => {
          setSyncError(formatFriendlyFirebaseError(err));
        });
      }
    }
    setSelectedId(targetId);
  }, [requestedTemplateSelection]);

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
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    setIsProcessingImage(true);
    try {
      const compressed = await compressImageFile(file, 'label');
      const w = compressed.naturalWidth || 1200;
      const h = compressed.naturalHeight || 600;
      const ratio = w / h;
      const defaultW = 4.0;
      const defaultH = clamp(Number((defaultW / ratio).toFixed(2)), 0.8, 6.0);

      setUploadLabelSrc(compressed.dataUrl);
      setUploadLabelThumb(compressed.thumbDataUrl);
      setUploadLabelBytes(compressed.byteEstimate);
      setUploadNaturalDims({ w, h });
      setUploadWIn(defaultW);
      setUploadHIn(defaultH);
      if (!uploadName.trim()) {
        const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
        if (cleanName) setUploadName(cleanName);
      }
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : 'No se pudo cargar la imagen de la etiqueta. Intenta con PNG, JPG o WebP.'
      );
    } finally {
      setIsProcessingImage(false);
    }
  }

  async function handleProductFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    setIsProcessingImage(true);
    try {
      const compressed = await compressImageFile(file, 'product');
      setUploadProductSrc(compressed.dataUrl);
      setUploadProductThumb(compressed.thumbDataUrl);
      setUploadProductBytes(compressed.byteEstimate);
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : 'No se pudo cargar la fotografía del producto.'
      );
    } finally {
      setIsProcessingImage(false);
    }
  }

  function handleUploadWChange(valIn: number) {
    if (!Number.isFinite(valIn)) return;
    const nextW = clamp(Number(valIn.toFixed(4)), cmToIn(MIN_LABEL_W_CM), cmToIn(MAX_LABEL_W_CM));
    setUploadWIn(nextW);
    if (uploadLockRatio && uploadNaturalDims.h > 0) {
      const ratio = uploadNaturalDims.w / uploadNaturalDims.h;
      setUploadHIn(
        clamp(Number((nextW / ratio).toFixed(4)), cmToIn(MIN_LABEL_H_CM), cmToIn(MAX_LABEL_H_CM))
      );
    }
  }

  function handleUploadHChange(valIn: number) {
    if (!Number.isFinite(valIn)) return;
    const nextH = clamp(Number(valIn.toFixed(4)), cmToIn(MIN_LABEL_H_CM), cmToIn(MAX_LABEL_H_CM));
    setUploadHIn(nextH);
    if (uploadLockRatio && uploadNaturalDims.w > 0) {
      const ratio = uploadNaturalDims.w / uploadNaturalDims.h;
      setUploadWIn(
        clamp(Number((nextH * ratio).toFixed(4)), cmToIn(MIN_LABEL_W_CM), cmToIn(MAX_LABEL_W_CM))
      );
    }
  }

  async function handleSaveNewTemplate(e: FormEvent) {
    e.preventDefault();
    setUploadError(null);
    setSyncError(null);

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
      const thumb = uploadProductThumb || uploadLabelThumb;
      const newSubtitle =
        uploadSubtitle.trim() ||
        `Etiqueta personalizada · ${uploadWIn.toFixed(2)}" × ${uploadHIn.toFixed(2)}"`;

      let savedTemplate: CustomLabelTemplate;

      if (cloudUid) {
        const cloudSaved = await createCloudCustomTemplate(cloudUid, {
          name: uploadName.trim(),
          subtitle: newSubtitle,
          labelSrc: uploadLabelSrc,
          productSrc: uploadProductSrc,
          adSrc: uploadAdSrc,
          thumbDataUrl: thumb,
          labelWIn: uploadWIn,
          labelHIn: uploadHIn,
          naturalWidth: uploadNaturalDims.w,
          naturalHeight: uploadNaturalDims.h,
          extras: uploadExtras,
        });
        savedTemplate = cloudSaved;
        setSyncNotice(`"${cloudSaved.name}" guardada en Firebase y agregada a Video Promo.`);
        setSyncNoticeTemplateId(cloudSaved.id);
      } else {
        savedTemplate = {
          id: `custom-${Date.now()}`,
          name: uploadName.trim(),
          subtitle: newSubtitle,
          category: 'subidas',
          labelSrc: uploadLabelSrc,
          productSrc: uploadProductSrc,
          adSrc: uploadAdSrc,
          thumbDataUrl: thumb,
          labelWIn: uploadWIn,
          labelHIn: uploadHIn,
          naturalWidth: uploadNaturalDims.w,
          naturalHeight: uploadNaturalDims.h,
          extras: uploadExtras,
          createdAt: Date.now(),
        };
        await saveCustomTemplateToStorage(savedTemplate);
        setSyncNotice(`"${savedTemplate.name}" guardada y agregada a Video Promo.`);
        setSyncNoticeTemplateId(savedTemplate.id);
      }

      setCustomTemplates((prev) => [savedTemplate, ...prev]);
      setSelectedId(savedTemplate.id);
      setCategoryFilter('todas');
      setSearchQuery('');
      setShowUploadForm(false);

      // Reset form
      setUploadName('');
      setUploadSubtitle('');
      setUploadLabelSrc(null);
      setUploadLabelThumb('');
      setUploadLabelBytes(0);
      setUploadProductSrc(null);
      setUploadProductThumb('');
      setUploadProductBytes(0);
      setUploadAdSrc(null);
      setUploadAdBytes(0);
      setUploadExtras(DEFAULT_LABEL_EXTRAS);
    } catch (err) {
      setUploadError(formatFriendlyFirebaseError(err));
    } finally {
      setIsSavingUpload(false);
    }
  }

  async function handleUploadAdFormChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    setIsProcessingImage(true);
    try {
      const compressed = await compressImageFile(file, 'ad');
      setUploadAdSrc(compressed.dataUrl);
      setUploadAdBytes(compressed.byteEstimate);
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : 'No se pudo cargar la imagen de publicidad pegada.'
      );
    } finally {
      setIsProcessingImage(false);
    }
  }

  async function handleActiveTemplateAdFileChange(
    item: StudioTemplateItem,
    e: ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSyncError(null);
    setIsProcessingAd(true);
    try {
      const compressed = await compressImageFile(file, 'ad');
      if (item.kind === 'custom-image') {
        handleUpdateCustomTemplate(item.id, { adSrc: compressed.dataUrl });
      } else {
        handleUpdateBuiltinOverride(item.id, { adSrc: compressed.dataUrl });
      }
      setSyncNoticeTemplateId(null);
      setSyncNotice(
        cloudUid
          ? `Publicidad pegada guardada para "${item.name}" en Firebase.`
          : `Publicidad pegada guardada para "${item.name}".`
      );
    } catch (err) {
      setSyncError(
        err instanceof Error
          ? err.message
          : 'No se pudo cargar la imagen de publicidad pegada.'
      );
    } finally {
      setIsProcessingAd(false);
    }
  }

  function handleRemoveActiveTemplateAd(item: StudioTemplateItem) {
    if (item.kind === 'custom-image') {
      handleUpdateCustomTemplate(item.id, { adSrc: null });
    } else {
      handleUpdateBuiltinOverride(item.id, { adSrc: null });
    }
  }

  async function handleDownloadAdImage(item: StudioTemplateItem, adSrc: string) {
    const slug = sanitizeFileSlug(item.name);
    const mimeMatch = /^data:image\/([a-zA-Z0-9+.-]+)/.exec(adSrc);
    const rawExt = mimeMatch ? mimeMatch[1].toLowerCase() : 'png';
    const ext = rawExt === 'jpeg' ? 'jpg' : rawExt === 'svg+xml' ? 'svg' : rawExt;
    const downloadName = `${slug}-publicidad.${ext}`;
    try {
      const response = await fetch(adSrc);
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = downloadName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      const link = document.createElement('a');
      link.href = adSrc;
      link.download = downloadName;
      document.body.appendChild(link);
      link.click();
      link.remove();
    }
  }

  async function handleCreateAdTemplate(item: StudioTemplateItem, adSrc: string) {
    const adTemplateId = `pub-${item.id}`.slice(0, 128);
    const existing = customTemplates.find((t) => t.id === adTemplateId);
    if (existing) {
      setCategoryFilter('todas');
      setSearchQuery('');
      setSelectedId(existing.id);
      setSyncNoticeTemplateId(null);
      setSyncNotice(`Abierta la plantilla de publicidad de "${item.name}".`);
      return;
    }

    setIsCreatingAdTemplate(true);
    setSyncError(null);
    try {
      const img = await loadHtmlImage(adSrc);
      const natW = img.naturalWidth || 1200;
      const natH = img.naturalHeight || 800;
      const ratio = natW / Math.max(1, natH);
      const defaultWIn = 4.0;
      const defaultHIn = clamp(Number((defaultWIn / ratio).toFixed(2)), 0.8, 8.0);
      const adName = `Publicidad · ${item.name}`.slice(0, 120);
      const adSubtitle = `Material promocional pegado para ${item.name} · Planilla 12×18"`;
      const thumb = item.thumbnailSrc || '';

      let savedTemplate: CustomLabelTemplate;
      if (cloudUid) {
        savedTemplate = await createCloudCustomTemplate(cloudUid, {
          id: adTemplateId,
          name: adName,
          subtitle: adSubtitle,
          labelSrc: adSrc,
          productSrc: item.thumbnailSrc || null,
          thumbDataUrl: thumb.startsWith('data:') ? thumb : '',
          labelWIn: defaultWIn,
          labelHIn: defaultHIn,
          naturalWidth: natW,
          naturalHeight: natH,
          extras: DEFAULT_LABEL_EXTRAS,
        });
      } else {
        savedTemplate = {
          id: adTemplateId,
          name: adName,
          subtitle: adSubtitle,
          category: 'subidas',
          labelSrc: adSrc,
          productSrc: item.thumbnailSrc || null,
          thumbDataUrl: thumb.startsWith('data:') ? thumb : '',
          labelWIn: defaultWIn,
          labelHIn: defaultHIn,
          naturalWidth: natW,
          naturalHeight: natH,
          extras: DEFAULT_LABEL_EXTRAS,
          createdAt: Date.now(),
        };
        await saveCustomTemplateToStorage(savedTemplate);
      }

      setCustomTemplates((prev) => [savedTemplate, ...prev]);
      setCategoryFilter('todas');
      setSearchQuery('');
      setSelectedId(savedTemplate.id);
      setSyncNoticeTemplateId(null);
      setSyncNotice(
        cloudUid
          ? `Se creó "${savedTemplate.name}" lista para imprimir en planilla 12×18" y guardada en Firebase.`
          : `Se creó "${savedTemplate.name}" lista para imprimir en planilla 12×18".`
      );
    } catch (err) {
      setSyncError(formatFriendlyFirebaseError(err));
    } finally {
      setIsCreatingAdTemplate(false);
    }
  }

  async function handleMigrateLocalToCloud() {
    if (!cloudUid || localTemplatesForMigration.length === 0 || isMigratingLocal) return;
    setIsMigratingLocal(true);
    setSyncError(null);
    let migratedCount = 0;
    const migratedItems: CustomLabelTemplate[] = [];
    try {
      for (const tpl of localTemplatesForMigration) {
        const cloudSaved = await createCloudCustomTemplate(cloudUid, {
          id: tpl.id,
          name: tpl.name,
          subtitle: tpl.subtitle,
          labelSrc: tpl.labelSrc,
          productSrc: tpl.productSrc,
          adSrc: tpl.adSrc,
          thumbDataUrl: tpl.thumbDataUrl,
          labelWIn: tpl.labelWIn,
          labelHIn: tpl.labelHIn,
          naturalWidth: tpl.naturalWidth,
          naturalHeight: tpl.naturalHeight,
          extras: tpl.extras,
        });
        migratedItems.push(cloudSaved);
        migratedCount += 1;
      }
      setCustomTemplates((prev) => {
        const existingIds = new Set(prev.map((x) => x.id));
        return [...migratedItems.filter((x) => !existingIds.has(x.id)), ...prev];
      });
      setLocalTemplatesForMigration([]);
      setSyncNoticeTemplateId(null);
      setSyncNotice(`${migratedCount} plantilla(s) local(es) respaldadas en Firebase.`);
      window.setTimeout(() => setSyncNotice(null), 4000);
    } catch (err) {
      setSyncError(formatFriendlyFirebaseError(err));
    } finally {
      setIsMigratingLocal(false);
    }
  }

  async function handleDeleteTemplate(item: StudioTemplateItem) {
    setSyncError(null);
    if (item.kind === 'custom-image') {
      try {
        if (cloudUid) {
          await deleteCloudCustomTemplate(cloudUid, item.id);
        } else {
          await deleteCustomTemplateFromStorage(item.id);
        }
        setCustomTemplates((prev) => prev.filter((t) => t.id !== item.id));
      } catch (err) {
        setSyncError(formatFriendlyFirebaseError(err));
        return;
      }
    } else {
      const nextDeleted = prefs.deletedIds.includes(item.id)
        ? prefs.deletedIds
        : [...prefs.deletedIds, item.id];
      updatePrefs((prev) => ({ ...prev, deletedIds: nextDeleted }));
      if (cloudUid) {
        try {
          await saveCloudDeletedIds(cloudUid, nextDeleted);
        } catch (err) {
          setSyncError(formatFriendlyFirebaseError(err));
        }
      }
    }
    if (selectedId === item.id) {
      const nextFallback = allTemplates.find((t) => t.id !== item.id);
      if (nextFallback) setSelectedId(nextFallback.id);
    }
  }

  function handleUpdateCustomTemplate(
    id: string,
    patch: Partial<CustomLabelTemplate>,
    options?: { debounce?: boolean }
  ) {
    setSyncError(null);
    setCustomTemplates((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const updated = { ...item, ...patch };
        if (!cloudUid) {
          saveCustomTemplateToStorage(updated).catch((err) => {
            setSyncError(formatFriendlyFirebaseError(err));
          });
        }
        return updated;
      })
    );

    if (cloudUid) {
      const persist = () => {
        updateCloudCustomTemplate(cloudUid, id, patch).catch((err) => {
          setSyncError(formatFriendlyFirebaseError(err));
        });
      };
      if (options?.debounce) {
        const key = `custom-${id}`;
        if (extrasDebounceRef.current[key]) {
          window.clearTimeout(extrasDebounceRef.current[key]);
        }
        extrasDebounceRef.current[key] = window.setTimeout(persist, 900);
      } else {
        persist();
      }
    }
  }

  function handleUpdateBuiltinOverride(
    id: string,
    patch: Partial<BuiltinTemplateOverride>,
    options?: { debounce?: boolean }
  ) {
    setSyncError(null);
    const merged: BuiltinTemplateOverride = {
      ...prefs.overrides[id],
      ...patch,
    };
    updatePrefs((prev) => ({
      ...prev,
      overrides: {
        ...prev.overrides,
        [id]: merged,
      },
    }));

    if (cloudUid) {
      const persist = () => {
        saveCloudBuiltinOverride(cloudUid, id, merged, {
          labelSrc: 'labelSrc' in patch,
          productSrc: 'productSrc' in patch,
          adSrc: 'adSrc' in patch,
        }).catch((err) => {
          setSyncError(formatFriendlyFirebaseError(err));
        });
      };
      if (options?.debounce) {
        const key = `builtin-${id}`;
        if (extrasDebounceRef.current[key]) {
          window.clearTimeout(extrasDebounceRef.current[key]);
        }
        extrasDebounceRef.current[key] = window.setTimeout(persist, 900);
      } else {
        persist();
      }
    }
  }

  function handleRestoreBuiltinOverride(id: string) {
    setSyncError(null);
    updatePrefs((prev) => {
      const nextOverrides = { ...prev.overrides };
      delete nextOverrides[id];
      return {
        ...prev,
        overrides: nextOverrides,
      };
    });
    if (cloudUid) {
      deleteCloudBuiltinOverride(cloudUid, id).catch((err) => {
        setSyncError(formatFriendlyFirebaseError(err));
      });
    }
  }

  function handleRestoreAllDeletedBuiltins() {
    setSyncError(null);
    updatePrefs((prev) => ({
      ...prev,
      deletedIds: [],
    }));
    if (cloudUid) {
      saveCloudDeletedIds(cloudUid, []).catch((err) => {
        setSyncError(formatFriendlyFirebaseError(err));
      });
    }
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

        {/* Firebase Cloud Sync Bar */}
        <div className="bg-slate-50 border border-slate-200 rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                isCloudReady
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-slate-200 text-slate-600'
              }`}
            >
              {isCloudReady ? (
                <Cloud className="w-4 h-4" aria-hidden="true" />
              ) : (
                <CloudOff className="w-4 h-4" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900">
                {isCloudReady
                  ? `Respaldo activo en Firebase · ${user?.displayName || user?.email || 'Cuenta Google'}`
                  : 'Guardado solo en este navegador (imágenes comprimidas)'}
              </p>
              <p className="text-xs text-slate-600">
                {isCloudReady
                  ? 'Tus etiquetas nuevas se optimizan y se sincronizan en Firestore en tu cuenta.'
                  : 'Inicia sesión con Google para guardar tus etiquetas en Firebase y no perderlas ni llenar tu navegador.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isCloudReady ? (
              <>
                {localTemplatesForMigration.length > 0 && (
                  <button
                    type="button"
                    onClick={handleMigrateLocalToCloud}
                    disabled={isMigratingLocal}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-900 bg-emerald-100 hover:bg-emerald-200 disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {isMigratingLocal ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {isMigratingLocal
                        ? 'Subiendo...'
                        : `Subir locales (${localTemplatesForMigration.length})`}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={refreshFromSource}
                  disabled={isSyncingCloud}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${isSyncingCloud ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{isSyncingCloud ? 'Sincronizando...' : 'Actualizar'}</span>
                </button>
                <button
                  type="button"
                  onClick={signOutUser}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Salir</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={signInWithGoogle}
                disabled={isAuthenticating || !authReady}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                {isAuthenticating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>
                  {isAuthenticating ? 'Conectando...' : 'Conectar con Google'}
                </span>
              </button>
            )}
          </div>
        </div>

        {(authError || syncError) && (
          <div className="flex items-center justify-between gap-3 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-4 py-3">
            <span>{authError || syncError}</span>
            <button
              type="button"
              onClick={() => {
                clearAuthError();
                setSyncError(null);
              }}
              aria-label="Cerrar error"
              className="text-rose-500 hover:text-rose-800 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {syncNotice && (
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-medium text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5">
            <div className="flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>{syncNotice}</span>
            </div>
            <div className="flex items-center gap-2">
              {syncNoticeTemplateId && onOpenInVideoPromo && (
                <button
                  type="button"
                  onClick={() => onOpenInVideoPromo(syncNoticeTemplateId)}
                  className="px-3 py-1 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  Abrir en Video Promo
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setSyncNotice(null);
                  setSyncNoticeTemplateId(null);
                }}
                aria-label="Cerrar aviso"
                className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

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
                  {isCloudReady
                    ? 'Las imágenes se comprimen automáticamente y se guardan en Firebase Firestore.'
                    : 'Las imágenes se comprimen automáticamente y se guardan en tu navegador (o inicia sesión con Google para guardarlas en Firebase).'}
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

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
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
                        ? `${uploadNaturalDims.w} × ${uploadNaturalDims.h} px · ${Math.max(1, Math.round(uploadLabelBytes / 1024))} KB optimizada`
                        : 'PNG, JPG, WebP o SVG · Se optimiza automáticamente'}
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
                      {uploadProductSrc
                        ? `Lista · ${Math.max(1, Math.round(uploadProductBytes / 1024))} KB optimizada`
                        : 'Se muestra como miniatura en el filtro y en la ficha de plantilla'}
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

              {/* Attached advertising upload (optional) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800">
                    Publicidad pegada (opcional)
                  </span>
                  {uploadAdSrc && (
                    <button
                      type="button"
                      onClick={() => {
                        setUploadAdSrc(null);
                        setUploadAdBytes(0);
                      }}
                      className="text-[11px] font-medium text-rose-700 hover:underline cursor-pointer"
                    >
                      Quitar publicidad
                    </button>
                  )}
                </div>
                <label className="flex items-center gap-4 p-4 bg-white border-2 border-dashed border-slate-300 hover:border-sky-700 rounded-xl cursor-pointer transition-colors">
                  <div className="w-20 h-16 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0">
                    {uploadAdSrc ? (
                      <img
                        src={uploadAdSrc}
                        alt="Vista previa publicidad pegada"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <Layers className="w-5 h-5 text-slate-400" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 text-xs">
                    <span className="block font-semibold text-slate-800">
                      {uploadAdSrc ? 'Cambiar publicidad' : 'Adjuntar publicidad'}
                    </span>
                    <span className="block text-slate-500 mt-0.5">
                      {uploadAdSrc
                        ? `Lista · ${Math.max(1, Math.round(uploadAdBytes / 1024))} KB optimizada`
                        : 'Folleto, collarín o sticker para descargar y hacer planilla 12×18"'}
                    </span>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleUploadAdFormChange}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>

            {/* Size setup */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-semibold text-slate-800">
                  Tamaño real de impresión de cada etiqueta (en cm)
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

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
                <CmDimensionInput
                  label="Ancho"
                  valueIn={uploadWIn}
                  minCm={MIN_LABEL_W_CM}
                  maxCm={MAX_LABEL_W_CM}
                  onChangeIn={handleUploadWChange}
                  bgClass="bg-slate-50"
                />
                <CmDimensionInput
                  label="Alto"
                  valueIn={uploadHIn}
                  minCm={MIN_LABEL_H_CM}
                  maxCm={MAX_LABEL_H_CM}
                  onChangeIn={handleUploadHChange}
                  bgClass="bg-slate-50"
                />
                <div className="sm:col-span-2 space-y-1.5">
                  <span className="block text-[11px] font-medium text-slate-500">
                    Medidas rápidas
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { label: '9.1 × 4.2 cm (50g)', w: 3.6, h: 1.65 },
                      { label: '11.4 × 5.0 cm (100g)', w: 4.5, h: 1.95 },
                      { label: '5.9 × 6.4 cm (Tubo)', w: 2.32, h: 2.5 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setUploadLockRatio(false);
                          setUploadWIn(preset.w);
                          setUploadHIn(preset.h);
                        }}
                        className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <p className="text-[11px] text-slate-500">
                Puedes borrar libremente, escribir con punto o coma, o ajustar con − / + (Shift + clic avanza 0.5 cm).
              </p>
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
                disabled={isSavingUpload || isProcessingImage}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 disabled:opacity-60 rounded-lg cursor-pointer"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>
                  {isProcessingImage
                    ? 'Optimizando imagen...'
                    : isSavingUpload
                      ? isCloudReady
                        ? 'Guardando en Firebase...'
                        : 'Guardando...'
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
                            item.badge === 'Falta etiqueta'
                              ? 'text-amber-700'
                              : item.badge === 'Publicidad 12×18'
                                ? 'text-sky-700'
                                : isSelected
                                  ? 'text-emerald-800'
                                  : 'text-slate-500'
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
                onDimensionsChange={(labelWIn, labelHIn) =>
                  handleUpdateBuiltinOverride(
                    activeTemplate.id,
                    { labelWIn, labelHIn },
                    { debounce: true }
                  )
                }
                onExtrasChange={(extras) =>
                  handleUpdateBuiltinOverride(
                    activeTemplate.id,
                    { extras },
                    { debounce: true }
                  )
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
                onReplaceLabel={(
                  labelSrc,
                  labelWIn,
                  labelHIn,
                  naturalWidth,
                  naturalHeight,
                  thumbDataUrl
                ) =>
                  handleUpdateCustomTemplate(activeTemplate.id, {
                    labelSrc,
                    labelWIn,
                    labelHIn,
                    naturalWidth,
                    naturalHeight,
                    ...(thumbDataUrl && !activeTemplate.productSrc
                      ? { thumbDataUrl }
                      : {}),
                  })
                }
                onRemoveLabel={() =>
                  handleUpdateCustomTemplate(activeTemplate.id, { labelSrc: null })
                }
                onReplaceProduct={(productSrc, thumbDataUrl) =>
                  handleUpdateCustomTemplate(activeTemplate.id, {
                    productSrc,
                    ...(thumbDataUrl ? { thumbDataUrl } : {}),
                  })
                }
                onRemoveProduct={() =>
                  handleUpdateCustomTemplate(activeTemplate.id, { productSrc: null })
                }
                onDimensionsChange={(labelWIn, labelHIn) =>
                  handleUpdateCustomTemplate(
                    activeTemplate.id,
                    { labelWIn, labelHIn },
                    { debounce: true }
                  )
                }
                onExtrasChange={(extras) =>
                  handleUpdateCustomTemplate(
                    activeTemplate.id,
                    { extras },
                    { debounce: true }
                  )
                }
                onDeleteTemplate={() => handleDeleteTemplate(activeTemplate)}
                onOpenLightbox={onOpenLightbox}
              />
            )}

            {/* Attached Advertising / Promotional Insert Section */}
            {(() => {
              const isAdTemplate = activeTemplate.id.startsWith('pub-');
              if (isAdTemplate) {
                const parentId = activeTemplate.id.slice('pub-'.length);
                const parentItem = allTemplates.find((t) => t.id === parentId);
                return (
                  <div className="mt-6 bg-sky-50 border border-sky-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-sky-950">
                      <span className="font-semibold">Plantilla de publicidad pegada</span>
                      {parentItem ? ` para ${parentItem.name}` : ''}. Ajusta la medida en cm, esquinas redondeadas o descarga la planilla 12×18" arriba.
                    </div>
                    {parentItem && (
                      <button
                        type="button"
                        onClick={() => setSelectedId(parentItem.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-sky-900 bg-white border border-sky-300 hover:bg-sky-100 rounded-lg transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Volver a {parentItem.name}</span>
                      </button>
                    )}
                  </div>
                );
              }

              const currentAdSrc =
                activeTemplate.kind === 'custom-image'
                  ? activeTemplate.adSrc ?? null
                  : prefs.overrides[activeTemplate.id]?.adSrc ?? null;
              const existingAdTemplateId = `pub-${activeTemplate.id}`.slice(0, 128);
              const hasAdTemplate = customTemplates.some((t) => t.id === existingAdTemplateId);

              return (
                <article className="mt-6 bg-slate-50 border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center gap-4">
                  <button
                    type="button"
                    disabled={!currentAdSrc}
                    onClick={() =>
                      currentAdSrc &&
                      onOpenLightbox({
                        id: `${activeTemplate.id}-publicidad`,
                        title: `${activeTemplate.name} · Publicidad pegada`,
                        imageSrc: currentAdSrc,
                        downloadName: `${sanitizeFileSlug(activeTemplate.name)}-publicidad.png`,
                        dimensionsNote: 'Material promocional adjunto al producto',
                      })
                    }
                    className="w-28 h-24 rounded-xl bg-white border border-slate-200 p-2 shrink-0 flex items-center justify-center overflow-hidden cursor-pointer disabled:cursor-default"
                  >
                    {currentAdSrc ? (
                      <img
                        src={currentAdSrc}
                        alt={`Publicidad pegada de ${activeTemplate.name}`}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <Layers className="w-6 h-6 text-slate-300" aria-hidden="true" />
                    )}
                  </button>

                  <div className="min-w-0 flex-1 space-y-2">
                    <div>
                      <span className="text-xs font-semibold text-slate-800">
                        Publicidad pegada (opcional)
                      </span>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {currentAdSrc
                          ? 'Descarga esta publicidad o conviértela en su propia plantilla 12×18" lista para imprimir.'
                          : '¿Este producto lleva folleto, collarín o sticker promocional pegado? Súbelo aquí para descargarlo y hacer su plantilla.'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer transition-colors">
                        {isProcessingAd ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>{currentAdSrc ? 'Cambiar publicidad' : 'Subir publicidad'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={isProcessingAd}
                          onChange={(e) => handleActiveTemplateAdFileChange(activeTemplate, e)}
                          className="sr-only"
                        />
                      </label>

                      {currentAdSrc && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDownloadAdImage(activeTemplate, currentAdSrc)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer transition-colors"
                          >
                            <Download className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Descargar</span>
                          </button>

                          <button
                            type="button"
                            disabled={isCreatingAdTemplate}
                            onClick={() => handleCreateAdTemplate(activeTemplate, currentAdSrc)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-sky-800 hover:bg-sky-900 rounded-lg cursor-pointer transition-colors disabled:opacity-60"
                          >
                            {isCreatingAdTemplate ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            <span>
                              {hasAdTemplate
                                ? 'Abrir plantilla de publicidad'
                                : 'Hacer plantilla 12×18"'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              onOpenLightbox({
                                id: `${activeTemplate.id}-publicidad`,
                                title: `${activeTemplate.name} · Publicidad pegada`,
                                imageSrc: currentAdSrc,
                                downloadName: `${sanitizeFileSlug(activeTemplate.name)}-publicidad.png`,
                                dimensionsNote: 'Material promocional adjunto al producto',
                              })
                            }
                            className="inline-flex items-center gap-1 text-xs font-medium text-sky-800 hover:text-sky-950 cursor-pointer px-1"
                          >
                            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Ampliar</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleRemoveActiveTemplateAd(activeTemplate)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-700 bg-white border border-rose-200 hover:bg-rose-50 rounded-lg cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Quitar</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })()}
          </div>
        )}
      </div>
    </section>
  );
}
