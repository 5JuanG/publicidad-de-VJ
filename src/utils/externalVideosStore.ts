/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { PromoProductId } from './promoVideoVariants';

export interface ExternalVideoRecord {
  id: string;
  productId: PromoProductId;
  title: string;
  sourceNote: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  durationSec?: number;
  blob: Blob;
  createdAt: number;
}

const DB_NAME = 'vjlab_external_videos_db';
const DB_VERSION = 1;
const STORE_NAME = 'videos';
export const MAX_EXTERNAL_VIDEO_BYTES = 150 * 1024 * 1024; // 150 MB

const ALLOWED_EXTENSIONS = ['.mp4', '.webm', '.mov', '.m4v'];

export function validateExternalVideoFile(file: File): string | null {
  const lower = file.name.toLowerCase();
  const hasAllowedExt = ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
  const hasAllowedMime =
    file.type === 'video/mp4' ||
    file.type === 'video/webm' ||
    file.type === 'video/quicktime' ||
    file.type === 'video/x-m4v';

  if (!hasAllowedMime && !hasAllowedExt) {
    return 'Formato no compatible. Sube un video MP4, WebM o MOV.';
  }
  if (file.size === 0) {
    return 'El archivo de video está vacío.';
  }
  if (file.size > MAX_EXTERNAL_VIDEO_BYTES) {
    return 'El video supera el máximo recomendado de 150 MB.';
  }
  return null;
}

export function formatVideoBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatVideoDuration(sec?: number): string | null {
  if (typeof sec !== 'number' || !Number.isFinite(sec) || sec <= 0) return null;
  const total = Math.round(sec);
  const mins = Math.floor(total / 60);
  const rem = total % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

export function readVideoDurationSec(file: Blob): Promise<number | undefined> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined' || typeof URL === 'undefined') {
      resolve(undefined);
      return;
    }
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    let settled = false;

    const finish = (val?: number) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
      resolve(val);
    };

    const timer = window.setTimeout(() => finish(undefined), 4000);
    video.onloadedmetadata = () => {
      const d = video.duration;
      finish(Number.isFinite(d) && d > 0 ? d : undefined);
    };
    video.onerror = () => finish(undefined);
    video.src = url;
  });
}

function openVideosDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Tu navegador no admite almacenamiento local de videos (IndexedDB).'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('productId', 'productId', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(new Error('No se pudo abrir la biblioteca local de videos en tu navegador.'));
  });
}

function wrapStorageError(err: unknown): Error {
  if (err && typeof err === 'object' && 'name' in err && (err as { name?: string }).name === 'QuotaExceededError') {
    return new Error(
      'No hay suficiente espacio en tu navegador para guardar este video. Elimina otros videos externos o usa un archivo más ligero.'
    );
  }
  if (err instanceof Error) return err;
  return new Error('No se pudo guardar el video en tu navegador.');
}

export async function listExternalVideosByProduct(
  productId: PromoProductId
): Promise<ExternalVideoRecord[]> {
  try {
    const db = await openVideosDb();
    return await new Promise<ExternalVideoRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const index = store.index('productId');
      const req = index.getAll(IDBKeyRange.only(productId));
      req.onsuccess = () => {
        const items = (req.result as ExternalVideoRecord[]) ?? [];
        items.sort((a, b) => b.createdAt - a.createdAt);
        resolve(items);
      };
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
    });
  } catch {
    return [];
  }
}

export async function countExternalVideosByProduct(): Promise<Record<string, number>> {
  try {
    const db = await openVideosDb();
    return await new Promise<Record<string, number>>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const counts: Record<string, number> = {};
        const items = (req.result as ExternalVideoRecord[]) ?? [];
        for (const item of items) {
          counts[item.productId] = (counts[item.productId] ?? 0) + 1;
        }
        resolve(counts);
      };
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
    });
  } catch {
    return {};
  }
}

export async function saveExternalVideo(input: {
  productId: PromoProductId;
  title: string;
  sourceNote: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  durationSec?: number;
  blob: Blob;
}): Promise<ExternalVideoRecord> {
  const record: ExternalVideoRecord = {
    id: `extvid-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    productId: input.productId,
    title: input.title.trim().slice(0, 120) || 'Video externo',
    sourceNote: input.sourceNote.trim().slice(0, 80),
    fileName: input.fileName,
    mimeType: input.mimeType || 'video/mp4',
    sizeBytes: input.sizeBytes,
    durationSec: input.durationSec,
    blob: input.blob,
    createdAt: Date.now(),
  };

  try {
    const db = await openVideosDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(record);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
    });
    return record;
  } catch (err) {
    throw wrapStorageError(err);
  }
}

export async function updateExternalVideoMeta(
  id: string,
  patch: { title?: string; sourceNote?: string }
): Promise<ExternalVideoRecord | null> {
  const db = await openVideosDb();
  return await new Promise<ExternalVideoRecord | null>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      const existing = getReq.result as ExternalVideoRecord | undefined;
      if (!existing) {
        resolve(null);
        return;
      }
      const updated: ExternalVideoRecord = {
        ...existing,
        ...(patch.title !== undefined
          ? { title: patch.title.trim().slice(0, 120) || existing.title }
          : {}),
        ...(patch.sourceNote !== undefined
          ? { sourceNote: patch.sourceNote.trim().slice(0, 80) }
          : {}),
      };
      const putReq = store.put(updated);
      putReq.onsuccess = () => resolve(updated);
      putReq.onerror = () => reject(putReq.error);
    };
    getReq.onerror = () => reject(getReq.error);
    tx.oncomplete = () => db.close();
  });
}

export async function deleteExternalVideo(id: string): Promise<void> {
  const db = await openVideosDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}
