/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { DEFAULT_LABEL_EXTRAS, type LabelExtrasConfig } from './labelExtras';
import {
  compressDataUrl,
  inferMimeType,
  MAX_AD_CHUNKS,
  MAX_LABEL_CHUNKS,
  MAX_PRODUCT_CHUNKS,
  MAX_THUMB_CHARS,
  splitIntoChunks,
} from './imageCompression';

export interface CloudCustomTemplate {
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
  extras: LabelExtrasConfig;
  createdAt: number;
}

export interface CloudBuiltinOverride {
  labelSrc?: string | null;
  productSrc?: string | null;
  adSrc?: string | null;
  labelWIn?: number;
  labelHIn?: number;
  extras?: LabelExtrasConfig;
}

export interface CloudPreferences {
  deletedIds: string[];
  overrides: Record<string, CloudBuiltinOverride>;
}

const ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 128);
  return cleaned && ID_PATTERN.test(cleaned) ? cleaned : `tpl-${Date.now()}`;
}

export function sanitizeExtras(raw?: Partial<LabelExtrasConfig>): LabelExtrasConfig {
  const base = DEFAULT_LABEL_EXTRAS;
  return {
    showExpiry: Boolean(raw?.showExpiry ?? base.showExpiry),
    expiryLabel: String(raw?.expiryLabel ?? base.expiryLabel).slice(0, 24),
    expiryValue: String(raw?.expiryValue ?? base.expiryValue).slice(0, 32),
    expiryBlankBox: Boolean(raw?.expiryBlankBox ?? base.expiryBlankBox),
    expiryX: clamp(Number(raw?.expiryX ?? base.expiryX), 0, 100),
    expiryY: clamp(Number(raw?.expiryY ?? base.expiryY), 0, 100),
    expiryScale: clamp(Number(raw?.expiryScale ?? base.expiryScale), 0.5, 2.0),
    showBarcode: Boolean(raw?.showBarcode ?? base.showBarcode),
    barcodeValue: String(raw?.barcodeValue ?? base.barcodeValue).slice(0, 40),
    barcodeX: clamp(Number(raw?.barcodeX ?? base.barcodeX), 0, 100),
    barcodeY: clamp(Number(raw?.barcodeY ?? base.barcodeY), 0, 100),
    barcodeScale: clamp(Number(raw?.barcodeScale ?? base.barcodeScale), 0.5, 2.0),
    cornerRadiusMm: clamp(Number(raw?.cornerRadiusMm ?? base.cornerRadiusMm ?? 0), 0, 50),
  };
}

function timestampToMs(val: unknown): number {
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  return Date.now();
}

const ensureProfileInFlight = new Map<string, Promise<void>>();

export async function ensureUserProfile(user: User): Promise<void> {
  const uid = user.uid;
  const existingPromise = ensureProfileInFlight.get(uid);
  if (existingPromise) {
    return existingPromise;
  }

  const userPath = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const displayName = (user.displayName || 'Usuario Viejito John').slice(0, 120);

  const task = (async () => {
    try {
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) {
          tx.set(ref, {
            ownerId: uid,
            displayName,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else if (snap.data()?.displayName !== displayName) {
          tx.update(ref, {
            displayName,
            updatedAt: serverTimestamp(),
          });
        }
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, userPath);
    } finally {
      ensureProfileInFlight.delete(uid);
    }
  })();

  ensureProfileInFlight.set(uid, task);
  return task;
}

async function ensureCurrentUserProfileExists(ownerId: string): Promise<void> {
  if (auth.currentUser && auth.currentUser.uid === ownerId && auth.currentUser.emailVerified) {
    await ensureUserProfile(auth.currentUser);
  }
}

async function fetchAssetsMap(
  ownerId: string,
  parentCollection: 'templates' | 'builtinOverrides',
  templateId: string
): Promise<{ labelSrc: string | null; productSrc: string | null; adSrc: string | null }> {
  const assetsPath = `users/${ownerId}/${parentCollection}/${templateId}/assets`;
  try {
    const q = query(
      collection(db, 'users', ownerId, parentCollection, templateId, 'assets'),
      where('ownerId', '==', ownerId),
      limit(36)
    );
    const snap = await getDocs(q);
    const labelChunks: { index: number; data: string }[] = [];
    const productChunks: { index: number; data: string }[] = [];
    const adChunks: { index: number; data: string }[] = [];

    snap.forEach((docSnap) => {
      const d = docSnap.data();
      if (d.kind === 'label' && typeof d.data === 'string' && typeof d.index === 'number') {
        labelChunks.push({ index: d.index, data: d.data });
      } else if (d.kind === 'product' && typeof d.data === 'string' && typeof d.index === 'number') {
        productChunks.push({ index: d.index, data: d.data });
      } else if (d.kind === 'ad' && typeof d.data === 'string' && typeof d.index === 'number') {
        adChunks.push({ index: d.index, data: d.data });
      }
    });

    labelChunks.sort((a, b) => a.index - b.index);
    productChunks.sort((a, b) => a.index - b.index);
    adChunks.sort((a, b) => a.index - b.index);

    return {
      labelSrc: labelChunks.length > 0 ? labelChunks.map((c) => c.data).join('') : null,
      productSrc: productChunks.length > 0 ? productChunks.map((c) => c.data).join('') : null,
      adSrc: adChunks.length > 0 ? adChunks.map((c) => c.data).join('') : null,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, assetsPath);
  }
}

export async function loadCloudCustomTemplates(ownerId: string): Promise<CloudCustomTemplate[]> {
  const path = `users/${ownerId}/templates`;
  try {
    const q = query(
      collection(db, 'users', ownerId, 'templates'),
      where('ownerId', '==', ownerId),
      limit(100)
    );
    const snap = await getDocs(q);
    const results: CloudCustomTemplate[] = [];

    for (const docSnap of snap.docs) {
      const d = docSnap.data();
      results.push({
        id: docSnap.id,
        name: String(d.name || 'Plantilla sin nombre'),
        subtitle: String(d.subtitle || ''),
        category: 'subidas',
        labelSrc: null,
        productSrc: null,
        adSrc: null,
        thumbDataUrl: typeof d.thumbDataUrl === 'string' ? d.thumbDataUrl : '',
        labelWIn: clamp(Number(d.labelWIn ?? 4), 0.5, 12),
        labelHIn: clamp(Number(d.labelHIn ?? 2), 0.5, 18),
        naturalWidth: clamp(Number(d.naturalWidth ?? 1200), 1, 20000),
        naturalHeight: clamp(Number(d.naturalHeight ?? 600), 1, 20000),
        extras: sanitizeExtras(d.extras),
        createdAt: timestampToMs(d.createdAt),
      });
    }

    // Load full compressed image chunks in parallel (bounded)
    await Promise.all(
      results.map(async (item) => {
        const assets = await fetchAssetsMap(ownerId, 'templates', item.id);
        item.labelSrc = assets.labelSrc;
        item.productSrc = assets.productSrc;
        item.adSrc = assets.adSrc;
      })
    );

    return results.sort((a, b) => b.createdAt - a.createdAt);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createCloudCustomTemplate(
  ownerId: string,
  input: {
    id?: string;
    name: string;
    subtitle: string;
    labelSrc: string | null;
    productSrc: string | null;
    adSrc?: string | null;
    thumbDataUrl?: string;
    labelWIn: number;
    labelHIn: number;
    naturalWidth: number;
    naturalHeight: number;
    extras?: LabelExtrasConfig;
  }
): Promise<CloudCustomTemplate> {
  const id = sanitizeId(input.id || `custom-${Date.now()}`);
  const tplPath = `users/${ownerId}/templates/${id}`;

  let labelDataUrl = input.labelSrc;
  let productDataUrl = input.productSrc;
  let adDataUrl = input.adSrc ?? null;
  let thumb = (input.thumbDataUrl || '').slice(0, MAX_THUMB_CHARS);
  let natW = input.naturalWidth || 1200;
  let natH = input.naturalHeight || 600;

  if (labelDataUrl && labelDataUrl.length > MAX_LABEL_CHUNKS * 200_000) {
    const compressed = await compressDataUrl(labelDataUrl, 'label');
    labelDataUrl = compressed.dataUrl;
    natW = compressed.naturalWidth;
    natH = compressed.naturalHeight;
    if (!thumb) thumb = compressed.thumbDataUrl;
  } else if (labelDataUrl && !thumb && !productDataUrl) {
    try {
      const compressed = await compressDataUrl(labelDataUrl, 'label');
      thumb = compressed.thumbDataUrl;
    } catch {
      thumb = '';
    }
  }

  if (productDataUrl && productDataUrl.length > MAX_PRODUCT_CHUNKS * 200_000) {
    const compressed = await compressDataUrl(productDataUrl, 'product');
    productDataUrl = compressed.dataUrl;
    if (!thumb) thumb = compressed.thumbDataUrl;
  }

  if (adDataUrl && adDataUrl.length > MAX_AD_CHUNKS * 200_000) {
    const compressed = await compressDataUrl(adDataUrl, 'ad');
    adDataUrl = compressed.dataUrl;
  }

  const labelChunks = labelDataUrl ? splitIntoChunks(labelDataUrl) : [];
  const productChunks = productDataUrl ? splitIntoChunks(productDataUrl) : [];
  const adChunks = adDataUrl ? splitIntoChunks(adDataUrl) : [];

  if (labelChunks.length > MAX_LABEL_CHUNKS) {
    throw new Error('La etiqueta comprimida excede el tamaño máximo permitido.');
  }
  if (productChunks.length > MAX_PRODUCT_CHUNKS) {
    throw new Error('La foto del producto comprimida excede el tamaño máximo permitido.');
  }
  if (adChunks.length > MAX_AD_CHUNKS) {
    throw new Error('La imagen de publicidad comprimida excede el tamaño máximo permitido.');
  }

  const extras = sanitizeExtras(input.extras);
  const safeName = input.name.trim().slice(0, 120) || 'Etiqueta personalizada';
  const safeSubtitle = input.subtitle.trim().slice(0, 240);
  const safeW = clamp(Number(input.labelWIn), 0.5, 12);
  const safeH = clamp(Number(input.labelHIn), 0.5, 18);

  try {
    await ensureCurrentUserProfileExists(ownerId);

    const tplRef = doc(db, 'users', ownerId, 'templates', id);
    const existingSnap = await getDoc(tplRef);
    const isNew = !existingSnap.exists();

    const basePayload = {
      name: safeName,
      subtitle: safeSubtitle,
      labelWIn: safeW,
      labelHIn: safeH,
      naturalWidth: clamp(Math.round(natW), 1, 20000),
      naturalHeight: clamp(Math.round(natH), 1, 20000),
      hasLabel: labelChunks.length > 0,
      hasProduct: productChunks.length > 0,
      hasAd: adChunks.length > 0,
      labelChunkCount: labelChunks.length,
      productChunkCount: productChunks.length,
      adChunkCount: adChunks.length,
      thumbDataUrl: thumb.slice(0, MAX_THUMB_CHARS),
      extras,
      updatedAt: serverTimestamp(),
    };

    if (isNew) {
      await setDoc(tplRef, {
        ownerId,
        category: 'subidas',
        ...basePayload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(tplRef, basePayload);
      await deleteExistingAssetChunksByKind(ownerId, 'templates', id, 'label');
      await deleteExistingAssetChunksByKind(ownerId, 'templates', id, 'product');
      await deleteExistingAssetChunksByKind(ownerId, 'templates', id, 'ad');
    }

    if (labelChunks.length > 0 || productChunks.length > 0 || adChunks.length > 0) {
      const gen = Date.now();
      const batch = writeBatch(db);

      const labelMime = labelDataUrl ? inferMimeType(labelDataUrl) : 'image/webp';
      labelChunks.forEach((chunk, index) => {
        const chunkRef = doc(
          db,
          'users',
          ownerId,
          'templates',
          id,
          'assets',
          `label-${gen}-${index}`
        );
        batch.set(chunkRef, {
          ownerId,
          kind: 'label',
          index,
          total: labelChunks.length,
          mimeType: labelMime,
          data: chunk,
          createdAt: serverTimestamp(),
        });
      });

      const productMime = productDataUrl ? inferMimeType(productDataUrl) : 'image/webp';
      productChunks.forEach((chunk, index) => {
        const chunkRef = doc(
          db,
          'users',
          ownerId,
          'templates',
          id,
          'assets',
          `product-${gen}-${index}`
        );
        batch.set(chunkRef, {
          ownerId,
          kind: 'product',
          index,
          total: productChunks.length,
          mimeType: productMime,
          data: chunk,
          createdAt: serverTimestamp(),
        });
      });

      const adMime = adDataUrl ? inferMimeType(adDataUrl) : 'image/webp';
      adChunks.forEach((chunk, index) => {
        const chunkRef = doc(
          db,
          'users',
          ownerId,
          'templates',
          id,
          'assets',
          `ad-${gen}-${index}`
        );
        batch.set(chunkRef, {
          ownerId,
          kind: 'ad',
          index,
          total: adChunks.length,
          mimeType: adMime,
          data: chunk,
          createdAt: serverTimestamp(),
        });
      });

      try {
        await batch.commit();
      } catch (chunkErr) {
        if (isNew) {
          await deleteDoc(tplRef).catch(() => {});
        }
        throw chunkErr;
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, tplPath);
  }

  return {
    id,
    name: safeName,
    subtitle: safeSubtitle,
    category: 'subidas',
    labelSrc: labelDataUrl,
    productSrc: productDataUrl,
    adSrc: adDataUrl,
    thumbDataUrl: thumb,
    labelWIn: safeW,
    labelHIn: safeH,
    naturalWidth: Math.round(natW),
    naturalHeight: Math.round(natH),
    extras,
    createdAt: Date.now(),
  };
}

async function deleteExistingAssetChunksByKind(
  ownerId: string,
  parentCollection: 'templates' | 'builtinOverrides',
  templateId: string,
  kind: 'label' | 'product' | 'ad'
): Promise<void> {
  const path = `users/${ownerId}/${parentCollection}/${templateId}/assets`;
  try {
    const q = query(
      collection(db, 'users', ownerId, parentCollection, templateId, 'assets'),
      where('ownerId', '==', ownerId),
      limit(36)
    );
    const snap = await getDocs(q);
    if (snap.empty) return;
    const batch = writeBatch(db);
    let deleteCount = 0;
    snap.forEach((docSnap) => {
      if (docSnap.data()?.kind === kind) {
        batch.delete(docSnap.ref);
        deleteCount += 1;
      }
    });
    if (deleteCount === 0) return;
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function updateCloudCustomTemplate(
  ownerId: string,
  templateId: string,
  patch: Partial<{
    name: string;
    subtitle: string;
    labelSrc: string | null;
    productSrc: string | null;
    adSrc: string | null;
    thumbDataUrl: string;
    labelWIn: number;
    labelHIn: number;
    naturalWidth: number;
    naturalHeight: number;
    extras: LabelExtrasConfig;
  }>
): Promise<void> {
  const tplPath = `users/${ownerId}/templates/${templateId}`;
  const updatePayload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (patch.name !== undefined) {
    updatePayload.name = patch.name.trim().slice(0, 120) || 'Etiqueta';
  }
  if (patch.subtitle !== undefined) {
    updatePayload.subtitle = patch.subtitle.trim().slice(0, 240);
  }
  if (patch.labelWIn !== undefined) {
    updatePayload.labelWIn = clamp(Number(patch.labelWIn), 0.5, 12);
  }
  if (patch.labelHIn !== undefined) {
    updatePayload.labelHIn = clamp(Number(patch.labelHIn), 0.5, 18);
  }
  if (patch.naturalWidth !== undefined) {
    updatePayload.naturalWidth = clamp(Math.round(patch.naturalWidth), 1, 20000);
  }
  if (patch.naturalHeight !== undefined) {
    updatePayload.naturalHeight = clamp(Math.round(patch.naturalHeight), 1, 20000);
  }
  if (patch.extras !== undefined) {
    updatePayload.extras = sanitizeExtras(patch.extras);
  }
  if (patch.thumbDataUrl !== undefined) {
    updatePayload.thumbDataUrl = patch.thumbDataUrl.slice(0, MAX_THUMB_CHARS);
  }

  try {
    if ('labelSrc' in patch) {
      await deleteExistingAssetChunksByKind(ownerId, 'templates', templateId, 'label');
      if (patch.labelSrc) {
        let dataUrl = patch.labelSrc;
        if (dataUrl.length > MAX_LABEL_CHUNKS * 200_000) {
          const compressed = await compressDataUrl(dataUrl, 'label');
          dataUrl = compressed.dataUrl;
          updatePayload.naturalWidth = compressed.naturalWidth;
          updatePayload.naturalHeight = compressed.naturalHeight;
        }
        const chunks = splitIntoChunks(dataUrl);
        const mimeType = inferMimeType(dataUrl);
        const gen = Date.now();
        const batch = writeBatch(db);
        chunks.forEach((chunk, index) => {
          const chunkRef = doc(
            db,
            'users',
            ownerId,
            'templates',
            templateId,
            'assets',
            `label-${gen}-${index}`
          );
          batch.set(chunkRef, {
            ownerId,
            kind: 'label',
            index,
            total: chunks.length,
            mimeType,
            data: chunk,
            createdAt: serverTimestamp(),
          });
        });
        await batch.commit();
        updatePayload.hasLabel = true;
        updatePayload.labelChunkCount = chunks.length;
      } else {
        updatePayload.hasLabel = false;
        updatePayload.labelChunkCount = 0;
      }
    }

    if ('productSrc' in patch) {
      await deleteExistingAssetChunksByKind(ownerId, 'templates', templateId, 'product');
      if (patch.productSrc) {
        let dataUrl = patch.productSrc;
        if (dataUrl.length > MAX_PRODUCT_CHUNKS * 200_000) {
          const compressed = await compressDataUrl(dataUrl, 'product');
          dataUrl = compressed.dataUrl;
          if (!patch.thumbDataUrl) {
            updatePayload.thumbDataUrl = compressed.thumbDataUrl.slice(0, MAX_THUMB_CHARS);
          }
        }
        const chunks = splitIntoChunks(dataUrl);
        const mimeType = inferMimeType(dataUrl);
        const gen = Date.now();
        const batch = writeBatch(db);
        chunks.forEach((chunk, index) => {
          const chunkRef = doc(
            db,
            'users',
            ownerId,
            'templates',
            templateId,
            'assets',
            `product-${gen}-${index}`
          );
          batch.set(chunkRef, {
            ownerId,
            kind: 'product',
            index,
            total: chunks.length,
            mimeType,
            data: chunk,
            createdAt: serverTimestamp(),
          });
        });
        await batch.commit();
        updatePayload.hasProduct = true;
        updatePayload.productChunkCount = chunks.length;
      } else {
        updatePayload.hasProduct = false;
        updatePayload.productChunkCount = 0;
      }
    }

    if ('adSrc' in patch) {
      await deleteExistingAssetChunksByKind(ownerId, 'templates', templateId, 'ad');
      if (patch.adSrc) {
        let dataUrl = patch.adSrc;
        if (dataUrl.length > MAX_AD_CHUNKS * 200_000) {
          dataUrl = (await compressDataUrl(dataUrl, 'ad')).dataUrl;
        }
        const chunks = splitIntoChunks(dataUrl);
        const mimeType = inferMimeType(dataUrl);
        const gen = Date.now();
        const batch = writeBatch(db);
        chunks.forEach((chunk, index) => {
          const chunkRef = doc(
            db,
            'users',
            ownerId,
            'templates',
            templateId,
            'assets',
            `ad-${gen}-${index}`
          );
          batch.set(chunkRef, {
            ownerId,
            kind: 'ad',
            index,
            total: chunks.length,
            mimeType,
            data: chunk,
            createdAt: serverTimestamp(),
          });
        });
        await batch.commit();
        updatePayload.hasAd = true;
        updatePayload.adChunkCount = chunks.length;
      } else {
        updatePayload.hasAd = false;
        updatePayload.adChunkCount = 0;
      }
    }

    await updateDoc(doc(db, 'users', ownerId, 'templates', templateId), updatePayload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, tplPath);
  }
}

export async function deleteCloudCustomTemplate(
  ownerId: string,
  templateId: string
): Promise<void> {
  const tplPath = `users/${ownerId}/templates/${templateId}`;
  try {
    const q = query(
      collection(db, 'users', ownerId, 'templates', templateId, 'assets'),
      where('ownerId', '==', ownerId),
      limit(36)
    );
    const snap = await getDocs(q);
    const batch = writeBatch(db);
    snap.forEach((docSnap) => batch.delete(docSnap.ref));
    batch.delete(doc(db, 'users', ownerId, 'templates', templateId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, tplPath);
  }
}

export async function loadCloudPreferences(ownerId: string): Promise<CloudPreferences> {
  const prefsPath = `users/${ownerId}/preferences/templates`;
  const overridesPath = `users/${ownerId}/builtinOverrides`;
  let deletedIds: string[] = [];
  const overrides: Record<string, CloudBuiltinOverride> = {};

  try {
    const prefSnap = await getDoc(doc(db, 'users', ownerId, 'preferences', 'templates'));
    if (prefSnap.exists()) {
      const list = prefSnap.data()?.deletedIds;
      if (Array.isArray(list)) {
        deletedIds = list.filter((x): x is string => typeof x === 'string').slice(0, 20);
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, prefsPath);
  }

  try {
    const q = query(
      collection(db, 'users', ownerId, 'builtinOverrides'),
      where('ownerId', '==', ownerId),
      limit(20)
    );
    const snap = await getDocs(q);
    for (const docSnap of snap.docs) {
      const d = docSnap.data();
      const assets = await fetchAssetsMap(ownerId, 'builtinOverrides', docSnap.id);
      const ov: CloudBuiltinOverride = {};

      if (d.labelRemoved) {
        ov.labelSrc = null;
      } else if (d.hasCustomLabel && assets.labelSrc) {
        ov.labelSrc = assets.labelSrc;
      }

      if (d.productRemoved) {
        ov.productSrc = null;
      } else if (d.hasCustomProduct && assets.productSrc) {
        ov.productSrc = assets.productSrc;
      }

      if (d.adRemoved) {
        ov.adSrc = null;
      } else if (d.hasCustomAd && assets.adSrc) {
        ov.adSrc = assets.adSrc;
      }

      if (typeof d.labelWIn === 'number' && d.labelWIn > 0) ov.labelWIn = d.labelWIn;
      if (typeof d.labelHIn === 'number' && d.labelHIn > 0) ov.labelHIn = d.labelHIn;
      if (d.hasExtras && d.extras) ov.extras = sanitizeExtras(d.extras);

      overrides[docSnap.id] = ov;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, overridesPath);
  }

  return { deletedIds, overrides };
}

export async function saveCloudDeletedIds(
  ownerId: string,
  deletedIds: string[]
): Promise<void> {
  const path = `users/${ownerId}/preferences/templates`;
  const safeList = deletedIds.filter((x) => typeof x === 'string' && x.length <= 128).slice(0, 20);
  try {
    await ensureCurrentUserProfileExists(ownerId);
    await setDoc(doc(db, 'users', ownerId, 'preferences', 'templates'), {
      ownerId,
      deletedIds: safeList,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveCloudBuiltinOverride(
  ownerId: string,
  templateId: string,
  fullOverride: CloudBuiltinOverride,
  changedKeys: Partial<{
    labelSrc: boolean;
    productSrc: boolean;
    adSrc: boolean;
  }>
): Promise<void> {
  const id = sanitizeId(templateId);
  const ovPath = `users/${ownerId}/builtinOverrides/${id}`;
  const ref = doc(db, 'users', ownerId, 'builtinOverrides', id);

  try {
    await ensureCurrentUserProfileExists(ownerId);
    const existingSnap = await getDoc(ref);
    const existingData = existingSnap.exists() ? existingSnap.data() : null;

    let labelChunkCount = Number(existingData?.labelChunkCount ?? 0);
    let productChunkCount = Number(existingData?.productChunkCount ?? 0);
    let adChunkCount = Number(existingData?.adChunkCount ?? 0);

    // Ensure parent doc exists before saving asset chunks if needed
    const payload = {
      ownerId,
      hasCustomLabel: Boolean('labelSrc' in fullOverride && fullOverride.labelSrc),
      labelRemoved: 'labelSrc' in fullOverride && fullOverride.labelSrc === null,
      labelChunkCount,
      hasCustomProduct: Boolean('productSrc' in fullOverride && fullOverride.productSrc),
      productRemoved: 'productSrc' in fullOverride && fullOverride.productSrc === null,
      productChunkCount,
      hasCustomAd: Boolean('adSrc' in fullOverride && fullOverride.adSrc),
      adRemoved: 'adSrc' in fullOverride && fullOverride.adSrc === null,
      adChunkCount,
      labelWIn: typeof fullOverride.labelWIn === 'number' ? clamp(fullOverride.labelWIn, 0, 12) : 0,
      labelHIn: typeof fullOverride.labelHIn === 'number' ? clamp(fullOverride.labelHIn, 0, 18) : 0,
      hasExtras: Boolean(fullOverride.extras),
      extras: sanitizeExtras(fullOverride.extras),
      updatedAt: serverTimestamp(),
    };

    if (!existingSnap.exists()) {
      await setDoc(ref, payload);
    }

    if (changedKeys.labelSrc) {
      await deleteExistingAssetChunksByKind(ownerId, 'builtinOverrides', id, 'label');
      if (fullOverride.labelSrc) {
        let dataUrl = fullOverride.labelSrc;
        if (dataUrl.length > MAX_LABEL_CHUNKS * 200_000) {
          dataUrl = (await compressDataUrl(dataUrl, 'label')).dataUrl;
        }
        const chunks = splitIntoChunks(dataUrl);
        const mimeType = inferMimeType(dataUrl);
        const gen = Date.now();
        const batch = writeBatch(db);
        chunks.forEach((chunk, index) => {
          batch.set(
            doc(db, 'users', ownerId, 'builtinOverrides', id, 'assets', `label-${gen}-${index}`),
            {
              ownerId,
              kind: 'label',
              index,
              total: chunks.length,
              mimeType,
              data: chunk,
              createdAt: serverTimestamp(),
            }
          );
        });
        await batch.commit();
        labelChunkCount = chunks.length;
      } else {
        labelChunkCount = 0;
      }
    }

    if (changedKeys.productSrc) {
      await deleteExistingAssetChunksByKind(ownerId, 'builtinOverrides', id, 'product');
      if (fullOverride.productSrc) {
        let dataUrl = fullOverride.productSrc;
        if (dataUrl.length > MAX_PRODUCT_CHUNKS * 200_000) {
          dataUrl = (await compressDataUrl(dataUrl, 'product')).dataUrl;
        }
        const chunks = splitIntoChunks(dataUrl);
        const mimeType = inferMimeType(dataUrl);
        const gen = Date.now();
        const batch = writeBatch(db);
        chunks.forEach((chunk, index) => {
          batch.set(
            doc(db, 'users', ownerId, 'builtinOverrides', id, 'assets', `product-${gen}-${index}`),
            {
              ownerId,
              kind: 'product',
              index,
              total: chunks.length,
              mimeType,
              data: chunk,
              createdAt: serverTimestamp(),
            }
          );
        });
        await batch.commit();
        productChunkCount = chunks.length;
      } else {
        productChunkCount = 0;
      }
    }

    if (changedKeys.adSrc) {
      await deleteExistingAssetChunksByKind(ownerId, 'builtinOverrides', id, 'ad');
      if (fullOverride.adSrc) {
        let dataUrl = fullOverride.adSrc;
        if (dataUrl.length > MAX_AD_CHUNKS * 200_000) {
          dataUrl = (await compressDataUrl(dataUrl, 'ad')).dataUrl;
        }
        const chunks = splitIntoChunks(dataUrl);
        const mimeType = inferMimeType(dataUrl);
        const gen = Date.now();
        const batch = writeBatch(db);
        chunks.forEach((chunk, index) => {
          batch.set(
            doc(db, 'users', ownerId, 'builtinOverrides', id, 'assets', `ad-${gen}-${index}`),
            {
              ownerId,
              kind: 'ad',
              index,
              total: chunks.length,
              mimeType,
              data: chunk,
              createdAt: serverTimestamp(),
            }
          );
        });
        await batch.commit();
        adChunkCount = chunks.length;
      } else {
        adChunkCount = 0;
      }
    }

    await updateDoc(ref, {
      hasCustomLabel: payload.hasCustomLabel,
      labelRemoved: payload.labelRemoved,
      labelChunkCount,
      hasCustomProduct: payload.hasCustomProduct,
      productRemoved: payload.productRemoved,
      productChunkCount,
      hasCustomAd: payload.hasCustomAd,
      adRemoved: payload.adRemoved,
      adChunkCount,
      labelWIn: payload.labelWIn,
      labelHIn: payload.labelHIn,
      hasExtras: payload.hasExtras,
      extras: payload.extras,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, ovPath);
  }
}

export async function deleteCloudBuiltinOverride(
  ownerId: string,
  templateId: string
): Promise<void> {
  const id = sanitizeId(templateId);
  const ovPath = `users/${ownerId}/builtinOverrides/${id}`;
  try {
    const q = query(
      collection(db, 'users', ownerId, 'builtinOverrides', id, 'assets'),
      where('ownerId', '==', ownerId),
      limit(36)
    );
    const snap = await getDocs(q);
    const batch = writeBatch(db);
    snap.forEach((docSnap) => batch.delete(docSnap.ref));
    batch.delete(doc(db, 'users', ownerId, 'builtinOverrides', id));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, ovPath);
  }
}
