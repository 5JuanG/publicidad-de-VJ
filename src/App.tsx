/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useMemo } from 'react';
import { Download, X } from 'lucide-react';
import {
  BUILTIN_VIDEO_TEMPLATE_SEEDS,
  PromoVideoStudio,
  type PromoProductId,
} from './components/PromoVideoStudio';
import { TemplatesFilterStudio } from './components/TemplatesFilterStudio';
import {
  toCustomPromoProductId,
  type CustomPromoProductInput,
} from './utils/customPromoProducts';
import { parseCustomerShareParams } from './utils/productCommercialDetails';

interface DownloadableAsset {
  id: string;
  title: string;
  imageSrc: string;
  downloadName: string;
  dimensionsNote: string;
}

function ProductImage({
  src,
  alt,
  className = '',
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-slate-100 text-slate-600 p-6 text-center ${className}`}
      >
        <span className="font-display text-sm font-semibold text-slate-800">{alt}</span>
        <span className="mt-1 text-xs text-slate-500">Imagen de estudio no disponible</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}

export default function App() {
  const shareParams = useMemo(
    () =>
      typeof window !== 'undefined'
        ? parseCustomerShareParams(window.location.search)
        : { isCustomerView: false },
    []
  );
  const [isCustomerView, setIsCustomerView] = useState<boolean>(shareParams.isCustomerView);
  const [lightboxItem, setLightboxItem] = useState<DownloadableAsset | null>(null);
  const [customProducts, setCustomProducts] = useState<CustomPromoProductInput[]>([]);
  const [requestedVideoSelection, setRequestedVideoSelection] = useState<{
    productId: PromoProductId;
    nonce: number;
  } | null>(null);
  const [requestedTemplateSelection, setRequestedTemplateSelection] = useState<{
    templateId: string;
    nonce: number;
  } | null>(null);

  function handleOpenInVideoPromo(templateId: string) {
    setRequestedVideoSelection({
      productId: toCustomPromoProductId(templateId),
      nonce: Date.now(),
    });
    const el = document.getElementById('video-promo');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function handleOpenInTemplates(templateId: string) {
    setRequestedTemplateSelection({
      templateId,
      nonce: Date.now(),
    });
    const el = document.getElementById('plantillas');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setLightboxItem(null);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  async function downloadSingleImage(item: DownloadableAsset) {
    try {
      const response = await fetch(item.imageSrc);
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = item.downloadName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      const link = document.createElement('a');
      link.href = item.imageSrc;
      link.download = item.downloadName;
      document.body.appendChild(link);
      link.click();
      link.remove();
    }
  }

  function handleExitCustomerView() {
    setIsCustomerView(false);
    if (typeof window !== 'undefined' && window.location.search) {
      window.history.replaceState({}, '', `${window.location.pathname}#video-promo`);
    }
  }

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#inicio"
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Viejito John
          </a>

          {!isCustomerView ? (
            <nav
              aria-label="Navegación principal"
              className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
            >
              <a
                href="#video-promo"
                className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                Video Promo
              </a>
              <a
                href="#plantillas"
                className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                Plantillas 12×18
              </a>
            </nav>
          ) : (
            <div className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
              <span className="whitespace-nowrap shrink-0">Ficha y video del producto</span>
            </div>
          )}

          <div className="flex items-center shrink-0">
            {isCustomerView ? (
              <button
                type="button"
                onClick={handleExitCustomerView}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Abrir estudio completo
              </button>
            ) : (
              <a
                href="#video-promo"
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"
              >
                Estudio de Video
              </a>
            )}
          </div>
        </div>
      </header>

      <main id="inicio">
        {/* Promotional Animated Commercial Video Studio */}
        <PromoVideoStudio
          initialProductId={shareParams.productId}
          initialClipMode={shareParams.clipMode}
          isCustomerView={isCustomerView}
          onEnterCustomerPreview={() => setIsCustomerView(true)}
          onExitCustomerView={handleExitCustomerView}
          initialWhatsapp={shareParams.whatsapp}
          initialPrices={shareParams.prices}
          customProducts={customProducts}
          requestedProductSelection={requestedVideoSelection}
          onOpenInTemplates={handleOpenInTemplates}
        />

        {/* Unified Product Templates Filter & Custom Label Uploader */}
        {!isCustomerView && (
          <TemplatesFilterStudio
            onOpenLightbox={setLightboxItem}
            onCustomTemplatesChange={setCustomProducts}
            onOpenInVideoPromo={handleOpenInVideoPromo}
            videoProductSeeds={BUILTIN_VIDEO_TEMPLATE_SEEDS}
            requestedTemplateSelection={requestedTemplateSelection}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span>VJ.Lab · Estudio de Video y Etiquetas Viejito John</span>
          {!isCustomerView && (
            <div className="flex flex-wrap items-center gap-5">
              <a href="#video-promo" className="hover:text-slate-900 transition-colors">
                Video Promo
              </a>
              <a href="#plantillas" className="hover:text-slate-900 transition-colors">
                Plantillas 12×18
              </a>
            </div>
          )}
        </div>
      </footer>

      {/* Lightbox Modal for Full Inspection */}
      {lightboxItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxItem.title}
          onClick={() => setLightboxItem(null)}
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 sm:p-8"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl w-full max-w-2xl overflow-hidden shadow-xl border border-slate-200"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  {lightboxItem.title}
                </h3>
                <p className="text-xs text-slate-500">{lightboxItem.dimensionsNote}</p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                aria-label="Cerrar vista ampliada"
                className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-6 sm:p-8 bg-white flex items-center justify-center">
              <div className="w-full aspect-square max-w-lg flex items-center justify-center rounded-xl overflow-hidden">
                <ProductImage
                  src={lightboxItem.imageSrc}
                  alt={lightboxItem.title}
                  className="w-full h-full object-contain"
                />
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-4">
              <span className="text-xs text-slate-500 truncate">
                {lightboxItem.downloadName}
              </span>
              <button
                type="button"
                onClick={() => downloadSingleImage(lightboxItem)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Descargar imagen</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
