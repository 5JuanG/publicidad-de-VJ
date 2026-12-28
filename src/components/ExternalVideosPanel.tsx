/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  Check,
  Download,
  Film,
  Loader2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { PromoProductId } from '../utils/promoVideoVariants';
import {
  deleteExternalVideo,
  formatVideoBytes,
  formatVideoDuration,
  listExternalVideosByProduct,
  readVideoDurationSec,
  saveExternalVideo,
  updateExternalVideoMeta,
  validateExternalVideoFile,
  type ExternalVideoRecord,
} from '../utils/externalVideosStore';

interface ExternalVideosPanelProps {
  productId: PromoProductId;
  productLabel: string;
}

export function ExternalVideosPanel({
  productId,
  productLabel,
}: ExternalVideosPanelProps) {
  const [videos, setVideos] = useState<ExternalVideoRecord[]>([]);
  const [objectUrls, setObjectUrls] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [draftTitle, setDraftTitle] = useState('');
  const [draftSource, setDraftSource] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editSource, setEditSource] = useState('');

  const urlsRef = useRef<Record<string, string>>({});

  useEffect(() => {
    urlsRef.current = objectUrls;
  }, [objectUrls]);

  useEffect(() => {
    return () => {
      Object.values(urlsRef.current).forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError(null);
    setNotice(null);
    setEditingId(null);

    listExternalVideosByProduct(productId)
      .then((items) => {
        if (!active) return;
        Object.values(urlsRef.current).forEach((u) => URL.revokeObjectURL(u));
        const nextUrls: Record<string, string> = {};
        items.forEach((v) => {
          nextUrls[v.id] = URL.createObjectURL(v.blob);
        });
        setVideos(items);
        setObjectUrls(nextUrls);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [productId]);

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    setNotice(null);

    const validationError = validateExternalVideoFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsUploading(true);
    try {
      const durationSec = await readVideoDurationSec(file);
      const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
      const saved = await saveExternalVideo({
        productId,
        title: draftTitle.trim() || baseName || `Video de ${productLabel}`,
        sourceNote: draftSource.trim(),
        fileName: file.name,
        mimeType: file.type || 'video/mp4',
        sizeBytes: file.size,
        durationSec,
        blob: file,
      });

      const nextUrl = URL.createObjectURL(saved.blob);
      setVideos((prev) => [saved, ...prev]);
      setObjectUrls((prev) => ({ ...prev, [saved.id]: nextUrl }));
      setDraftTitle('');
      setDraftSource('');
      setNotice(`"${saved.title}" agregado al espacio de ${productLabel}.`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar el video externo.'
      );
    } finally {
      setIsUploading(false);
    }
  }

  function handleDownload(item: ExternalVideoRecord) {
    const url = objectUrls[item.id];
    if (!url) return;
    const link = document.createElement('a');
    link.href = url;
    link.download = item.fileName || `${item.title}.mp4`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  async function handleDelete(item: ExternalVideoRecord) {
    setError(null);
    setNotice(null);
    try {
      await deleteExternalVideo(item.id);
      const url = objectUrls[item.id];
      if (url) URL.revokeObjectURL(url);
      setVideos((prev) => prev.filter((v) => v.id !== item.id));
      setObjectUrls((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      if (editingId === item.id) {
        setEditingId(null);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo eliminar el video.'
      );
    }
  }

  function startEdit(item: ExternalVideoRecord) {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditSource(item.sourceNote);
  }

  async function saveEdit(item: ExternalVideoRecord) {
    try {
      const updated = await updateExternalVideoMeta(item.id, {
        title: editTitle,
        sourceNote: editSource,
      });
      if (updated) {
        setVideos((prev) =>
          prev.map((v) =>
            v.id === item.id
              ? { ...v, title: updated.title, sourceNote: updated.sourceNote }
              : v
          )
        );
      }
    } catch {
      setError('No se pudo actualizar el título del video.');
    } finally {
      setEditingId(null);
    }
  }

  return (
    <div className="mt-10 pt-8 border-t border-slate-200 space-y-5">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h3 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
            <Film className="w-4 h-4 text-emerald-800 shrink-0" aria-hidden="true" />
            <span>Videos externos (otra IA) · {productLabel}</span>
          </h3>
          <p className="text-xs text-slate-600 max-w-2xl">
            Agrega clips en MP4, WebM o MOV generados con otras herramientas de IA para tenerlos organizados junto a este producto, reproducirlos y descargarlos cuando quieras. Se guardan localmente en este navegador (hasta 150 MB por archivo).
          </p>
        </div>

        <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0">
          {isUploading ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <Upload className="w-4 h-4" aria-hidden="true" />
          )}
          <span>{isUploading ? 'Guardando video...' : 'Subir video MP4 / WebM'}</span>
          <input
            type="file"
            accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v"
            disabled={isUploading}
            onChange={handleFileChange}
            className="sr-only"
          />
        </label>
      </div>

      {/* Optional metadata inputs before uploading */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="space-y-1 text-xs">
          <span className="block font-medium text-slate-700">
            Nombre del video antes de subir (opcional)
          </span>
          <input
            type="text"
            placeholder={`Ej. Spot reel 15s · ${productLabel}`}
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-emerald-700"
          />
        </label>
        <label className="space-y-1 text-xs">
          <span className="block font-medium text-slate-700">
            Herramienta / IA de origen (opcional)
          </span>
          <input
            type="text"
            placeholder="Ej. Kling, Runway, Sora, Veo, CapCut..."
            value={draftSource}
            onChange={(e) => setDraftSource(e.target.value)}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-emerald-700"
          />
        </label>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-4 py-2.5"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Cerrar error"
            className="text-rose-500 hover:text-rose-800 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {notice && (
        <div className="flex items-center justify-between gap-3 text-xs font-medium text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5">
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
            <span>{notice}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Cerrar aviso"
            className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 text-center text-xs text-slate-500">
          Cargando videos guardados...
        </div>
      ) : videos.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-8 flex flex-col items-center justify-center text-center gap-2.5">
          <Film className="w-8 h-8 text-slate-300" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-800">
            Aún no hay videos externos para {productLabel}
          </p>
          <p className="text-xs text-slate-500 max-w-md">
            Sube cualquier video MP4, WebM o MOV creado con otra IA para reproducirlo y tenerlo a la mano junto a las versiones del estudio.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {videos.map((item) => {
            const url = objectUrls[item.id];
            const durationText = formatVideoDuration(item.durationSec);
            const extLabel = (item.fileName.split('.').pop() || 'mp4').toUpperCase();
            const isEditing = editingId === item.id;

            return (
              <article
                key={item.id}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col shadow-xs"
              >
                <div className="bg-slate-950 aspect-video flex items-center justify-center">
                  {url ? (
                    <video
                      src={url}
                      controls
                      playsInline
                      preload="metadata"
                      className="w-full h-full object-contain bg-slate-950"
                    />
                  ) : (
                    <Film className="w-8 h-8 text-slate-600" aria-hidden="true" />
                  )}
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  {isEditing ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') saveEdit(item);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        aria-label="Editar título del video"
                        className="w-full px-2.5 py-1.5 text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                      />
                      <input
                        type="text"
                        value={editSource}
                        placeholder="Herramienta / IA de origen"
                        onChange={(e) => setEditSource(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') saveEdit(item);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        aria-label="Editar herramienta de origen"
                        className="w-full px-2.5 py-1.5 text-xs text-slate-700 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:border-emerald-700"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => saveEdit(item)}
                          className="px-2.5 py-1 text-[11px] font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-md cursor-pointer"
                        >
                          Guardar
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <h4 className="text-sm font-bold text-slate-900 line-clamp-1">
                        {item.title}
                      </h4>
                      <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                        {extLabel} · {formatVideoBytes(item.sizeBytes)}
                        {durationText ? ` · ${durationText}` : ''}
                        {item.sourceNote ? ` · ${item.sourceNote}` : ''}
                      </p>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => handleDownload(item)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Descargar</span>
                    </button>

                    {!isEditing && (
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                      >
                        Renombrar
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      aria-label={`Eliminar video ${item.title}`}
                      className="ml-auto inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Eliminar</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
