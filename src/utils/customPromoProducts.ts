/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ExplanatoryProductData } from './productCommercialDetails';
import type { PromoProductConfig, PromoProductId, SceneImageKey } from './promoVideoVariants';

export interface CustomPromoProductInput {
  id: string;
  name: string;
  subtitle: string;
  labelSrc: string | null;
  productSrc: string | null;
  thumbDataUrl?: string;
  labelWIn: number;
  labelHIn: number;
}

export function toCustomPromoProductId(templateId: string): `custom:${string}` {
  return `custom:${templateId}`;
}

export function fromCustomPromoProductId(productId: PromoProductId): string | null {
  return productId.startsWith('custom:') ? productId.slice('custom:'.length) : null;
}

function slugifyFilePart(text: string): string {
  const normalized = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return normalized || 'producto-personalizado';
}

export function buildCustomShortVoiceScript(item: CustomPromoProductInput): string {
  const name = item.name.trim() || 'Nuevo Producto';
  const desc = item.subtitle.trim();
  const detailSentence = desc
    ? `Presentación destacada: ${desc.replace(/\.+$/, '')}.`
    : 'Presentación lista para acompañar tu catálogo con calidad y cuidado.';
  return `Descubre ${name} de VJ Lab. ${detailSentence} Consulta presentaciones disponibles y haz tu pedido directo por WhatsApp. ¡Pídelo hoy!`;
}

export function buildCustomPromoConfig(item: CustomPromoProductInput): PromoProductConfig {
  const name = item.name.trim() || 'Nuevo Producto';
  const subtitle = item.subtitle.trim() || 'Producto agregado desde Plantillas 12×18';
  const hasProduct = Boolean(item.productSrc);
  const hasLabel = Boolean(item.labelSrc);
  const primaryKey: SceneImageKey = hasProduct ? 'customProduct' : 'customLabel';
  const secondaryKey: SceneImageKey = hasLabel ? 'customLabel' : 'customProduct';
  const slug = slugifyFilePart(name);
  const widthCm = (item.labelWIn * 2.54).toFixed(1);
  const heightCm = (item.labelHIn * 2.54).toFixed(1);

  return {
    label: name,
    shortDescription: `Espacio generado automáticamente al subir la etiqueta de "${name}" (${widthCm} × ${heightCm} cm). Puedes editar el guion, el llamado a la acción, los precios y exportar el video en 16:9, 9:16 o 1:1.`,
    brandPrimary: 'VIEJITO JOHN',
    brandPrimaryColor: '#b12224',
    brandSecondary: `${name.toUpperCase().slice(0, 26)} · VJ.LAB`,
    brandSecondaryColor: '#065f46',
    accentColor: '#10b981',
    accentTextColor: '#042f2e',
    dotColor: '#34d399',
    scrimTopRgb: '4, 24, 15',
    scrimBottomRgb: '3, 18, 12',
    bgHex: '#051f14',
    filePrefix: `video-promo-${slug}`,
    defaultCta: {
      headline: name,
      subtext: 'Disponible bajo pedido · Escríbenos por WhatsApp y recíbelo hoy.',
      buttonText: '¡Pídelo hoy!',
    },
    scenes: [
      {
        id: `${slug}-hero`,
        startSec: 0,
        endSec: 4.3,
        tag: 'NUEVO EN CATÁLOGO · VJ.LAB',
        title: name,
        subtitle,
        virtues: ['Presentación oficial', 'Calidad garantizada'],
        imageKey: primaryKey,
        fitMode: 'contain-card',
        zoomFrom: 1.0,
        zoomTo: 1.05,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.5,
      },
      {
        id: `${slug}-presentacion`,
        startSec: 4.3,
        endSec: 8.6,
        tag: 'DETALLES DEL PRODUCTO',
        title: `Conoce ${name}`,
        subtitle:
          'Personaliza estos textos o el guion de voz para destacar beneficios clave, aroma o modo de uso.',
        virtues: ['Listo para redes', 'Editable en el estudio'],
        imageKey: primaryKey,
        fitMode: 'protocol-split',
        protocolSteps: [
          {
            step: 'PRESENTACIÓN',
            title: name,
            detail: subtitle,
          },
          {
            step: 'IDENTIDAD VISUAL',
            title: `Etiqueta ${widthCm} × ${heightCm} cm`,
            detail: 'Imagen sincronizada automáticamente desde tus plantillas subidas.',
          },
        ],
        zoomFrom: 1.0,
        zoomTo: 1.04,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.5,
      },
      {
        id: `${slug}-galeria`,
        startSec: 8.6,
        endSec: 12.9,
        tag: hasProduct && hasLabel ? 'PRODUCTO Y ETIQUETA OFICIAL' : 'VISTA DESTACADA',
        title:
          hasProduct && hasLabel
            ? 'Diseño de etiqueta y envase listos para promocionar'
            : 'Imagen oficial lista para compartir en tus canales',
        subtitle: 'Exporta en horizontal (16:9), vertical (9:16) o cuadrado (1:1).',
        virtues: ['Alta resolución', 'Lista para WhatsApp e Instagram'],
        imageKey: secondaryKey,
        galleryCards:
          hasProduct && hasLabel
            ? [
                { imageKey: 'customProduct', label: 'Producto' },
                { imageKey: 'customLabel', label: 'Etiqueta' },
              ]
            : undefined,
        fitMode: hasProduct && hasLabel ? 'lineup-grid' : 'contain-card',
        zoomFrom: 1.0,
        zoomTo: 1.04,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.5,
      },
      {
        id: `${slug}-calidad`,
        startSec: 12.9,
        endSec: 17.2,
        tag: 'PEDIDOS Y DISTRIBUCIÓN',
        title: 'Solicítalo para uso personal o venta por mayoreo',
        subtitle:
          'Atención rápida por WhatsApp para resolver dudas, existencias y tiempos de entrega.',
        virtues: ['Atención directa', 'Envíos seguros'],
        imageKey: primaryKey,
        fitMode: 'protocol-split',
        protocolSteps: [
          {
            step: 'PASO 01 · CONSULTA',
            title: 'Confirma disponibilidad',
            detail: `Pregunta por las presentaciones vigentes de ${name}.`,
          },
          {
            step: 'PASO 02 · ENTREGA',
            title: 'Envío ágil a domicilio',
            detail: 'Coordina tu pago y envío directamente por WhatsApp.',
          },
        ],
        zoomFrom: 1.0,
        zoomTo: 1.04,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.5,
      },
      {
        id: 'cta',
        startSec: 17.2,
        endSec: 21.0,
        tag: 'HAZ TU PEDIDO',
        title: name,
        subtitle: 'Disponible bajo pedido · Escríbenos por WhatsApp y recíbelo hoy.',
        virtues: ['Pedido directo', 'Viejito John · VJ.Lab'],
        imageKey: primaryKey,
        fitMode: 'contain-card',
        zoomFrom: 1.0,
        zoomTo: 1.05,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.5,
      },
    ],
  };
}

export function buildCustomExplanatoryData(
  item: CustomPromoProductInput
): ExplanatoryProductData {
  const name = item.name.trim() || 'Nuevo Producto';
  const subtitle = item.subtitle.trim() || 'Presentación oficial de catálogo Viejito John';
  const hasProduct = Boolean(item.productSrc);
  const hasLabel = Boolean(item.labelSrc);
  const primaryKey: SceneImageKey = hasProduct ? 'customProduct' : 'customLabel';
  const secondaryKey: SceneImageKey = hasLabel ? 'customLabel' : 'customProduct';
  const slug = slugifyFilePart(name);

  return {
    defaultPricing: [
      { label: 'Individual', price: '$150 MXN', note: 'Edita este precio en el panel lateral' },
      { label: 'Dúo Ahorro (2 pzas)', price: '$270 MXN', note: 'Ideal para clientes frecuentes' },
    ],
    defaultOrderInfo: {
      whatsapp: '55 1234 5678',
      deliveryNote: 'Envíos a todo México y entregas locales rápidas.',
      paymentNote: 'Transferencia, tarjeta o pago contra entrega según zona.',
    },
    voiceScript: `Conoce ${name} de VJ Lab. ${subtitle}. Ahora puedes adquirirlo en presentación individual o en paquete dúo ahorro. Escríbenos por WhatsApp para confirmar existencias, precios y envío a tu domicilio. ¡Pídelo hoy!`,
    ctaHeadline: `Adquiere hoy ${name}`,
    ctaSubtext: 'Elige tu presentación, escríbenos por WhatsApp y recíbelo en tu domicilio.',
    ctaButtonText: '¡Pedir ahora!',
    scenes: [
      {
        id: `${slug}-info-virtudes`,
        startSec: 0,
        endSec: 5.2,
        tag: 'VIDEO EXPLICATIVO · PRESENTACIÓN',
        title: name,
        subtitle,
        virtues: ['Nuevo en catálogo', 'Calidad VJ.Lab'],
        imageKey: primaryKey,
        fitMode: 'contain-card',
        zoomFrom: 1.0,
        zoomTo: 1.05,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.5,
      },
      {
        id: `${slug}-info-detalles`,
        startSec: 5.2,
        endSec: 10.6,
        tag: hasProduct && hasLabel ? 'PRODUCTO Y ETIQUETA' : 'IMAGEN OFICIAL',
        title: `Presentación oficial de ${name}`,
        subtitle:
          'Personaliza la descripción, los precios y el WhatsApp desde los controles de la derecha.',
        virtues: ['Diseño listo', 'Editable al instante'],
        imageKey: secondaryKey,
        galleryCards:
          hasProduct && hasLabel
            ? [
                { imageKey: 'customProduct', label: 'Producto' },
                { imageKey: 'customLabel', label: 'Etiqueta' },
              ]
            : undefined,
        fitMode: hasProduct && hasLabel ? 'lineup-grid' : 'contain-card',
        zoomFrom: 1.0,
        zoomTo: 1.04,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.5,
      },
      {
        id: `${slug}-info-uso`,
        startSec: 10.6,
        endSec: 16.0,
        tag: 'BENEFICIOS Y ATENCIÓN',
        title: 'Ideal para clientes finales y distribuidores',
        subtitle: 'Combina este video con tu guion de voz personalizado para explicar cada detalle.',
        virtues: ['Fácil de compartir', 'Listo para redes'],
        imageKey: primaryKey,
        fitMode: 'protocol-split',
        protocolSteps: [
          {
            step: 'PASO 01 · CONOCE',
            title: name,
            detail: subtitle,
          },
          {
            step: 'PASO 02 · RESPALDO',
            title: 'Catálogo Viejito John',
            detail: 'Consulta indicaciones y presentaciones vigentes con tu asesor.',
          },
        ],
        zoomFrom: 1.0,
        zoomTo: 1.04,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.5,
      },
      {
        id: 'info-costos',
        startSec: 16.0,
        endSec: 21.2,
        tag: 'PRESENTACIONES Y COSTOS',
        title: 'Elige tu presentación ideal',
        subtitle: 'Edita estos costos en el panel para que aparezcan actualizados en tu video.',
        virtues: ['Precios editables', 'Paquete ahorro'],
        imageKey: primaryKey,
        fitMode: 'pricing-grid',
        zoomFrom: 1.0,
        zoomTo: 1.03,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.5,
      },
      {
        id: 'cta',
        startSec: 21.2,
        endSec: 26.0,
        tag: '¿CÓMO ADQUIRIRLO?',
        title: `Adquiere hoy ${name}`,
        subtitle: 'Elige tu presentación, escríbenos por WhatsApp y recíbelo en tu domicilio.',
        virtues: ['Envíos a todo México', 'Pedido directo'],
        imageKey: primaryKey,
        fitMode: 'protocol-split',
        zoomFrom: 1.0,
        zoomTo: 1.03,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.5,
      },
    ],
  };
}
