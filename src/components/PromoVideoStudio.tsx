/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Check,
  Film,
  Square,
  Music,
  Mic,
  Upload,
  Loader2,
  Shuffle,
  Link2,
  Copy,
  ExternalLink,
  MessageCircle,
  Tag,
  ArrowUpRight,
  Info,
} from 'lucide-react';
import {
  MUSIC_PRESETS,
  VOICE_OPTIONS,
  type MusicPresetId,
  type VoiceOptionId,
  decodeAudioBufferFromBase64,
  decodeAudioBufferFromFile,
  startPromoAudioSession,
} from '../utils/promoAudioEngine';
import {
  buildVideoVariantForProduct,
  isCustomPromoProductId,
  type BuiltinPromoProductId,
  type CtaCopyState,
  type GalleryCardSpec,
  type PromoProductConfig,
  type PromoProductId,
  type PromoScene,
  type ProtocolStep,
  type SceneImageKey,
  type VideoStylePreset,
  type VideoTransitionMode,
} from '../utils/promoVideoVariants';
import {
  buildCustomExplanatoryData,
  buildCustomPromoConfig,
  buildCustomShortVoiceScript,
  fromCustomPromoProductId,
  toCustomPromoProductId,
  type CustomPromoProductInput,
} from '../utils/customPromoProducts';
import {
  EXPLANATORY_DURATION_SEC,
  EXPLANATORY_PRODUCT_DATA,
  buildCustomerVideoShareUrl,
  buildExplanatoryVideoConfig,
  buildPurchaseProtocolSteps,
  buildWhatsAppOrderLink,
  type ExplanatoryProductData,
  type PresentationPriceItem,
  type ProductOrderInfo,
  type VideoClipMode,
} from '../utils/productCommercialDetails';
import { ExternalVideosPanel } from './ExternalVideosPanel';

export type VideoAspectMode = '16:9' | '9:16' | '1:1';
export type { PromoProductId, VideoClipMode };

export interface VideoProductTemplateSeed {
  videoProductId: BuiltinPromoProductId;
  templateId: string;
  name: string;
  subtitle: string;
  productSrc: string | null;
  labelSrc: string | null;
  labelWIn: number;
  labelHIn: number;
}

export interface PromoVideoStudioProps {
  initialProductId?: PromoProductId;
  initialClipMode?: VideoClipMode;
  isCustomerView?: boolean;
  onEnterCustomerPreview?: () => void;
  onExitCustomerView?: () => void;
  initialWhatsapp?: string;
  initialPrices?: string[];
  customProducts?: CustomPromoProductInput[];
  requestedProductSelection?: { productId: PromoProductId; nonce: number } | null;
  onOpenInTemplates?: (templateId: string) => void;
}

type VoiceCacheKey = `${PromoProductId}-${VideoClipMode}`;

const BASE_DURATION_SEC = 21;
const CROSSFADE_SEC = 0.65;
const COMPANY_LOGO_SRC = '/assets/aistudio/image_6d896d4f.png';

const DEFAULT_VOICE_SCRIPTS: Record<BuiltinPromoProductId, string> = {
  spray:
    '¿Buscas descanso tras el entrenamiento o fatiga muscular? Spray Balsámico del Viejito John es utilizado por atletas de alto rendimiento como auxiliar de masaje corporal para brindar sensación refrescante en sobrecarga muscular, calambres y rigidez articular. Su fórmula con árnica, gaulteria, mentol, eucalipto, alcanfor, clavo y ajo actúa al contacto sin ensuciar tus manos. Uso tópico externo; no es un medicamento. Si persisten las molestias, consulta a tu médico. ¡Pídelo hoy!',
  gel: '¿Buscas descanso tras el esfuerzo físico o sobrecarga muscular? Gel Balsámico del Viejito John es un auxiliar cosmético de masaje corporal con árnica, gaulteria, mentol, eucalipto, alcanfor, clavo y ajo que brinda sensación refrescante en rodillas, espalda y músculos fatigados tras entrenar. Elige tu presentación de noventa, ciento ochenta, trescientos o setecientos gramos. Uso tópico externo; no es un medicamento. Si persisten las molestias, consulta a tu médico.',
  keratex:
    '¿Hongos en las uñas, verrugas, callos o mezquinos? Con Keratex tienes tres presentaciones ideales: pomada en tarro para suavizar y lubricar, solución en gotero de rápida penetración para uñas, y tubo aplicador sin contacto directo. No duele, no arde, no quema ni deja mancha. Elige tu formato Keratex y pídelo hoy.',
  johnyboy:
    '¿Barros, espinillas, acné, paño o manchas por el sol? Johny Boy Crema es ideal para hombres y mujeres que buscan cuidar su rostro. Aplícala veinte minutos durante la noche y lava tu cara con jabón neutro, incrementando poco a poco el periodo de aplicación para que tu piel se acostumbre al ingrediente activo. Porque la belleza también está en tu rostro, cuídalo con Johny Boy Crema.',
  fungiderm:
    '¿Hongos en la piel, pie de atleta, sudoración excesiva, mal olor o comezón? Cuida tus pies con la línea Fungiderm de VJ Lab. Aplica la pomada con azufre, gobernadora, ácido bórico y óxido de zinc entre los dedos, planta del pie o ingle. Usa el talco en piel y calzado, rocía el spray en la zona afectada, y disuelve un sobre de sulfato de cobre de un gramo en un litro de agua por veinte minutos, un día sí y un día no.',
  inhalador:
    '¿Gripa, congestión nasal o problemas respiratorios? Respira libremente con el Inhalador Nasal del Viejito John. Su fórmula tradicional con mentol, alcanfor y eucalipto actúa como expectorante natural para despejar tus vías respiratorias al instante. Llévalo siempre contigo, siente su frescura y pídelo hoy mismo.',
  pulmonar:
    '¿Congestión nasal, tos o síntomas del resfriado? Alíviate con el Ungüento Pulmonar del Viejito John en sus tres presentaciones: práctico tubo aplicador de cinco gramos y frascos ámbar de cincuenta y cien gramos. Aplícalo en el pecho y en las fosas nasales por fuera para lograr alivio respiratorio. Su fórmula con mentol, alcanfor y eucalipto descongestiona las vías respiratorias y actúa como expectorante natural. ¡Pídelo hoy!',
};

const IMAGE_SOURCES = {
  sprayBottle: '/assets/aistudio/image_2766d715.png',
  botanical: '/src/assets/images/viejito_john_formula_botanica_1796445088671.jpg',
  elderly: '/src/assets/images/viejito_john_alivio_articulacion_1796361709794.jpg',
  athlete: '/src/assets/images/deportista_lesion_muscular_1796445088396.jpg',
  family: '/src/assets/images/viejito_john_banner_pc_alivio_1796362038337.jpg',
  jar90: '/src/assets/images/viejito_john_90grs_1796360039268.jpg',
  jar180: '/src/assets/images/viejito_john_180grs_1796360773609.jpg',
  jar300: '/src/assets/images/viejito_john_300grs_1796360037638.jpg',
  jar700: '/src/assets/images/viejito_john_700grs_1796360038150.jpg',
  keratexLineup: '/src/assets/images/keratex_tres_presentaciones_1796446528330.jpg',
  keratexTarro: '/src/assets/images/keratex_pomada_tarro_suaviza_1796446528331.jpg',
  keratexGotero: '/src/assets/images/keratex_gotero_inserto_una_1796446963427.jpg',
  keratexTubo: '/src/assets/images/keratex_tubo_sin_contacto_1796446529038.jpg',
  keratexPkgTarro: '/assets/aistudio/image_9bf23e6d.png',
  keratexPkgGotero: '/assets/aistudio/image_64cb391b.png',
  keratexPkgTubo: '/assets/aistudio/image_a181ffa7.png',
  johnyBoyBanner: '/assets/aistudio/image_adf78f59.png',
  johnyBoyJar: '/assets/aistudio/image_bb8d3035.png',
  johnyBoyWoman: '/src/assets/images/johny_boy_mujer_aplicando_crema_1796449624166.jpg',
  johnyBoyMan: '/src/assets/images/johny_boy_hombre_aplicando_crema_1796449624067.jpg',
  fungidermLabel: '/assets/aistudio/image_449dd463.png',
  fungidermPomada: '/assets/aistudio/image_a16b459d.png',
  fungidermTalco: '/assets/aistudio/image_08f41c48.png',
  fungidermSpray: '/assets/aistudio/image_456d75e7.png',
  fungidermSulfato: '/assets/aistudio/image_29d2619a.png',
  inhalerTube: '/assets/aistudio/image_73d3460a.png',
  pulmonarTubo5: '/assets/aistudio/image_55dcb5f9.png',
  pulmonarAmbar50: '/assets/aistudio/image_7db68fb0.png',
  pulmonarAmbar100: '/assets/aistudio/image_b6cdf75b.png',
  pulmonarAbierto: '/src/assets/images/pulmonar_unguento_abierto_1796559962802.jpg',
};

export const BUILTIN_VIDEO_TEMPLATE_SEEDS: VideoProductTemplateSeed[] = [
  {
    videoProductId: 'spray',
    templateId: 'spray-balsamico',
    name: 'Spray Balsámico Viejito John',
    subtitle: 'Espacio creado desde Video Promo · Sube la etiqueta para planilla 12×18"',
    productSrc: IMAGE_SOURCES.sprayBottle,
    labelSrc: null,
    labelWIn: 3.5,
    labelHIn: 2.2,
  },
  {
    videoProductId: 'gel',
    templateId: 'gel-balsamico',
    name: 'Gel Balsámico Viejito John',
    subtitle: 'Espacio creado desde Video Promo · Sube la etiqueta para planilla 12×18"',
    productSrc: IMAGE_SOURCES.jar300,
    labelSrc: null,
    labelWIn: 4.0,
    labelHIn: 2.2,
  },
  {
    videoProductId: 'pulmonar',
    templateId: 'pulmonar-ambar',
    name: 'Ungüento Pulmonar · Frasco Ámbar',
    subtitle: '50 grs y 100 grs · Envase ámbar tapa negra',
    productSrc: IMAGE_SOURCES.pulmonarAmbar50,
    labelSrc: null,
    labelWIn: 4.0,
    labelHIn: 2.0,
  },
  {
    videoProductId: 'keratex',
    templateId: 'keratex',
    name: 'Keratex',
    subtitle: 'Espacio creado desde Video Promo · Sube la etiqueta para planilla 12×18"',
    productSrc: IMAGE_SOURCES.keratexLineup,
    labelSrc: null,
    labelWIn: 3.2,
    labelHIn: 1.8,
  },
  {
    videoProductId: 'johnyboy',
    templateId: 'johny-boy-crema',
    name: 'Johny Boy Crema',
    subtitle: 'Lámina / empaque facial · Cuidado nocturno',
    productSrc: IMAGE_SOURCES.johnyBoyJar,
    labelSrc: IMAGE_SOURCES.johnyBoyBanner,
    labelWIn: 3.6,
    labelHIn: 2.55,
  },
  {
    videoProductId: 'fungiderm',
    templateId: 'fungiderm-pomada',
    name: 'Fungiderm Pomada',
    subtitle: 'Etiqueta oficial VJ.Lab · Azufre, gobernadora y óxido de zinc',
    productSrc: IMAGE_SOURCES.fungidermPomada,
    labelSrc: IMAGE_SOURCES.fungidermLabel,
    labelWIn: 4.0,
    labelHIn: 2.0,
  },
  {
    videoProductId: 'inhalador',
    templateId: 'inhalador-nasal',
    name: 'Inhalador Nasal Viejito John',
    subtitle: 'Espacio creado desde Video Promo · Sube la etiqueta para planilla 12×18"',
    productSrc: IMAGE_SOURCES.inhalerTube,
    labelSrc: null,
    labelWIn: 2.8,
    labelHIn: 1.6,
  },
];

const PRODUCT_CONFIGS: Record<BuiltinPromoProductId, PromoProductConfig> = {
  spray: {
    label: 'Spray Balsámico Viejito John',
    shortDescription:
      'Clip promocional con la botella real de Spray Balsámico del Viejito John, sus 7 ingredientes botánicos y uso por atletas de alto rendimiento, redactado en armonía con las normas publicitarias de COFEPRIS (auxiliar tópico cosmético/masaje sin atribuciones curativas).',
    brandPrimary: 'VIEJITO JOHN',
    brandPrimaryColor: '#b12224',
    brandSecondary: 'SPRAY BALSÁMICO · VJ.LAB',
    brandSecondaryColor: '#065f46',
    accentColor: '#10b981',
    accentTextColor: '#042f2e',
    dotColor: '#34d399',
    scrimTopRgb: '4, 24, 15',
    scrimBottomRgb: '3, 18, 12',
    bgHex: '#051f14',
    filePrefix: 'video-promo-spray-viejito-john',
    defaultCta: {
      headline: 'Spray Balsámico del Viejito John',
      subtext: 'Auxiliar de masaje corporal con 7 extractos botánicos · ¡Pídelo hoy!',
      buttonText: '¡Adquiérelo hoy!',
    },
    scenes: [
      {
        id: 'spray-hero',
        startSec: 0,
        endSec: 4.2,
        tag: 'FÓRMULA BOTÁNICA · USO TÓPICO',
        title: 'Spray Balsámico del Viejito John',
        subtitle:
          'Auxiliar corporal en rocío con sensación refrescante para masaje muscular y articular.',
        virtues: ['100% Natural · Alta concentración', 'Rápida absorción'],
        imageKey: 'sprayBottle',
        fitMode: 'cutout-hero',
        zoomFrom: 1.0,
        zoomTo: 1.06,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.5,
      },
      {
        id: 'spray-atletas',
        startSec: 4.2,
        endSec: 8.6,
        tag: 'ATLETAS DE ALTO RENDIMIENTO',
        title: 'Acompaña tu rutina de recuperación corporal',
        subtitle:
          'Utilizado por deportistas para masaje reconfortante tras esfuerzo intenso, tensión o calambres.',
        virtues: ['Uso deportivo', 'Sensación frío-calor'],
        imageKey: 'sprayBottle',
        fitMode: 'protocol-split',
        protocolSteps: [
          {
            step: 'ALTO RENDIMIENTO',
            title: 'Masaje post-entreno',
            detail:
              'Brinda sensación refrescante en sobrecarga muscular, tensión y calambres tras entrenar.',
          },
          {
            step: 'APLICACIÓN EN ROCÍO',
            title: 'Práctico y sin manchar',
            detail:
              'Rocía directo en la zona de esfuerzo y masajea suavemente sin sensación grasosa.',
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
        id: 'spray-ingredientes',
        startSec: 8.6,
        endSec: 13.2,
        tag: '7 EXTRACTOS BOTÁNICOS TRADICIONALES',
        title: 'Árnica, Gaulteria, Mentol, Eucalipto, Alcanfor, Clavo y Ajo',
        subtitle:
          'Combinación herbolaria de alta concentración que brinda frescura y descanso al contacto.',
        virtues: ['7 ingredientes naturales', 'Aroma herbal fresco'],
        imageKey: 'sprayBottle',
        fitMode: 'ingredients-grid',
        ingredientsList: [
          { name: 'Árnica', role: 'Confort muscular' },
          { name: 'Gaulteria', role: 'Masaje profundo' },
          { name: 'Mentol', role: 'Frescura inmediata' },
          { name: 'Eucalipto', role: 'Aroma balsámico' },
          { name: 'Alcanfor', role: 'Sensación térmica' },
          { name: 'Clavo', role: 'Toque reconfortante' },
          { name: 'Ajo', role: 'Extracto tradicional' },
        ],
        zoomFrom: 1.0,
        zoomTo: 1.04,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.5,
      },
      {
        id: 'spray-masaje-cofepris',
        startSec: 13.2,
        endSec: 17.2,
        tag: 'MASAJE ARTICULAR Y MUSCULAR',
        title: 'Sensación de descanso en articulaciones y músculos',
        subtitle:
          'Ideal para masaje tópico en rodillas, espalda, hombros y zonas con rigidez por actividad o edad.',
        virtues: ['Uso tópico externo', 'Alineado a COFEPRIS'],
        imageKey: 'sprayBottle',
        fitMode: 'protocol-split',
        protocolSteps: [
          {
            step: 'ARTICULACIONES Y TENSIÓN',
            title: 'Bienestar al tacto',
            detail:
              'Masaje relajante en rodillas, cintura y músculos con fatiga física o rigidez articular.',
          },
          {
            step: 'USO RESPONSABLE COFEPRIS',
            title: 'Auxiliar cosmético tópico',
            detail:
              'Este producto no es un medicamento. Si persisten las molestias, consulte a su médico.',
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
        tag: '¡BIENESTAR EN CADA ROCÍO!',
        title: 'Spray Balsámico del Viejito John',
        subtitle: 'Auxiliar de masaje corporal con 7 extractos botánicos · ¡Pídelo hoy!',
        virtues: ['Calidad VJ.Lab', 'Uso tópico externo'],
        imageKey: 'sprayBottle',
        fitMode: 'cutout-hero',
        zoomFrom: 1.04,
        zoomTo: 0.99,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.5,
      },
    ],
  },
  gel: {
    label: 'Gel Balsámico Viejito John',
    shortDescription:
      'Clip promocional del Gel Balsámico Viejito John (90, 180, 300 y 700 grs) con sus 7 ingredientes botánicos, masaje en adulto mayor, rutina deportiva y redacción armonizada con las normas de COFEPRIS (auxiliar tópico cosmético/masaje sin atribuciones curativas).',
    brandPrimary: 'VIEJITO JOHN',
    brandPrimaryColor: '#b12224',
    brandSecondary: 'GEL BALSÁMICO · VJ.LAB',
    brandSecondaryColor: '#065f46',
    accentColor: '#10b981',
    accentTextColor: '#042f2e',
    dotColor: '#34d399',
    scrimTopRgb: '6, 20, 14',
    scrimBottomRgb: '4, 18, 12',
    bgHex: '#071b13',
    filePrefix: 'video-promo-gel-viejito-john',
    defaultCta: {
      headline: 'Gel Balsámico del Viejito John',
      subtext:
        'Disponible en 90, 180, 300 y 700 grs · Auxiliar de masaje corporal · ¡Pídelo hoy!',
      buttonText: '¡Adquiérelo hoy!',
    },
    scenes: [
      {
        id: 'formula',
        startSec: 0,
        endSec: 4.2,
        tag: 'FÓRMULA BALSÁMICA · USO TÓPICO',
        title: 'Gel Balsámico del Viejito John',
        subtitle:
          'Auxiliar cosmético de masaje corporal con Árnica, Gaulteria, Mentol, Eucalipto, Alcanfor, Clavo y Ajo.',
        virtues: ['Sensación refrescante', 'Rápida absorción'],
        imageKey: 'botanical',
        zoomFrom: 1.0,
        zoomTo: 1.1,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.48,
      },
      {
        id: 'articulaciones',
        startSec: 4.2,
        endSec: 8.8,
        tag: 'MASAJE EN ARTICULACIONES',
        title: 'Descanso y confort en zonas de tensión o rigidez',
        subtitle:
          'Masaje suave en rodillas, espalda y hombros para brindar sensación refrescante, relajación y bienestar.',
        virtues: ['Masaje reconfortante', 'No mancha ni engrasa'],
        imageKey: 'elderly',
        zoomFrom: 1.03,
        zoomTo: 1.13,
        panXFrom: 0.52,
        panXTo: 0.46,
        panYFrom: 0.46,
        panYTo: 0.54,
      },
      {
        id: 'deportista',
        startSec: 8.8,
        endSec: 13.4,
        tag: 'MASAJE POST-ENTRENO',
        title: 'Acompaña tu rutina tras el esfuerzo físico',
        subtitle:
          'Auxiliar en masaje deportivo para relajar músculos fatigados y zonas sobrecargadas después de entrenar.',
        virtues: ['Efecto frío-calor', 'Relajación muscular'],
        imageKey: 'athlete',
        zoomFrom: 1.02,
        zoomTo: 1.13,
        panXFrom: 0.46,
        panXTo: 0.54,
        panYFrom: 0.48,
        panYTo: 0.54,
      },
      {
        id: 'presentaciones',
        startSec: 13.4,
        endSec: 17.2,
        tag: '4 TAMAÑOS · PARA TODA LA FAMILIA',
        title: 'Cuatro presentaciones listas para acompañarte',
        subtitle:
          'Elige 90 grs, 180 grs, 300 grs o 700 grs. Uso externo responsable; este producto no es un medicamento.',
        virtues: ['Aroma herbal natural', 'Uso tópico externo'],
        imageKey: 'family',
        zoomFrom: 1.0,
        zoomTo: 1.09,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.54,
        panYTo: 0.5,
      },
      {
        id: 'cta',
        startSec: 17.2,
        endSec: 21.0,
        tag: '¡BIENESTAR EN CADA MASAJE!',
        title: 'Gel Balsámico del Viejito John',
        subtitle:
          'Disponible en 90, 180, 300 y 700 grs · Auxiliar de masaje corporal · ¡Pídelo hoy!',
        virtues: ['Calidad VJ.Lab', 'Uso tópico externo'],
        imageKey: 'botanical',
        zoomFrom: 1.08,
        zoomTo: 1.0,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.48,
        panYTo: 0.5,
      },
    ],
  },
  keratex: {
    label: 'Keratex (3 presentaciones)',
    shortDescription:
      'Muestra las 3 presentaciones reales de Keratex: pomada en tarro que suaviza y lubrica callos, verrugas y mezquinos; solución en gotero de penetración rápida en uñas; y tubo aplicador sin contacto directo.',
    brandPrimary: 'Keratex',
    brandPrimaryColor: '#9d178d',
    brandSecondary: '3 FORMATOS · VJ.LAB',
    brandSecondaryColor: '#1e2c90',
    accentColor: '#a3e635',
    accentTextColor: '#0f172a',
    dotColor: '#bef264',
    scrimTopRgb: '14, 24, 58',
    scrimBottomRgb: '11, 19, 46',
    bgHex: '#0f172a',
    filePrefix: 'video-promo-keratex-presentaciones',
    defaultCta: {
      headline: 'Elige tu presentación ideal de Keratex',
      subtext: 'Disponible en Tarro 20 g, Solución Gotero y Tubo Aplicador · ¡Pídelo hoy!',
      buttonText: '¡Adquiérelo hoy!',
    },
    scenes: [
      {
        id: 'keratex-intro',
        startSec: 0,
        endSec: 4.2,
        tag: '3 PRESENTACIONES KERATEX',
        title: 'Tarro, gotero o tubo aplicador: tú eliges',
        subtitle:
          'Combate hongos de las uñas, verrugas, callos y mezquinos. No duele, no arde, no quema ni deja mancha.',
        virtues: ['3 formatos prácticos', 'Sin ardor ni manchas'],
        imageKey: 'keratexLineup',
        zoomFrom: 1.0,
        zoomTo: 1.09,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.48,
      },
      {
        id: 'keratex-tarro',
        startSec: 4.2,
        endSec: 8.8,
        tag: 'POMADA EN TARRO (20 g)',
        title: 'Suaviza y lubrica callos, verrugas y mezquinos',
        subtitle:
          'Ideal para quienes prefieren pomada emoliente que ablanda la callosidad y lubrica la zona tratada.',
        virtues: ['Suaviza callosidades', 'Lubrica y protege'],
        imageKey: 'keratexTarro',
        zoomFrom: 1.02,
        zoomTo: 1.12,
        panXFrom: 0.46,
        panXTo: 0.54,
        panYFrom: 0.5,
        panYTo: 0.48,
      },
      {
        id: 'keratex-gotero',
        startSec: 8.8,
        endSec: 13.4,
        tag: 'SOLUCIÓN EN GOTERO',
        title: 'Penetra más rápido directo en la uña',
        subtitle:
          'Presentación líquida en gotero de precisión para uñas con hongos, logrando absorción rápida.',
        virtues: ['Penetración rápida', 'Ideal para uñas'],
        imageKey: 'keratexGotero',
        zoomFrom: 1.02,
        zoomTo: 1.12,
        panXFrom: 0.5,
        panXTo: 0.54,
        panYFrom: 0.48,
        panYTo: 0.54,
      },
      {
        id: 'keratex-tubo',
        startSec: 13.4,
        endSec: 17.2,
        tag: 'POMADA EN TUBO APLICADOR',
        title: 'Aplicación higiénica sin contacto directo',
        subtitle:
          'Aplica directo sobre el hongo de la uña, verruga, mezquino o callo sin tocarlo con las manos.',
        virtues: ['Sin contacto manual', 'Práctico e higiénico'],
        imageKey: 'keratexTubo',
        zoomFrom: 1.0,
        zoomTo: 1.1,
        panXFrom: 0.46,
        panXTo: 0.52,
        panYFrom: 0.52,
        panYTo: 0.48,
      },
      {
        id: 'cta',
        startSec: 17.2,
        endSec: 21.0,
        tag: '¡RESULTADOS CON CONSTANCIA!',
        title: 'Elige tu presentación ideal de Keratex',
        subtitle: 'Disponible en Tarro 20 g, Solución Gotero y Tubo Aplicador · ¡Pídelo hoy!',
        virtues: ['Calidad VJ.Lab', '3 formatos disponibles'],
        imageKey: 'keratexLineup',
        zoomFrom: 1.08,
        zoomTo: 1.0,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.48,
        panYTo: 0.5,
      },
    ],
  },
  johnyboy: {
    label: 'Johny Boy Crema',
    shortDescription:
      'Muestra el producto Johny Boy Crema, primero a una joven aplicando la crema en su mejilla y enseguida a un joven varón para destacar que es eficaz para mujeres y hombres contra barros, espinillas, acné, paño y manchas por el sol, con rutina nocturna de 20 min, lavado con jabón neutro e incremento progresivo.',
    brandPrimary: 'Johny boy',
    brandPrimaryColor: '#db0877',
    brandSecondary: 'CREMA FACIAL · VJ.LAB',
    brandSecondaryColor: '#1e3a8a',
    accentColor: '#be185d',
    accentTextColor: '#ffffff',
    dotColor: '#f9a8d4',
    scrimTopRgb: '34, 14, 28',
    scrimBottomRgb: '24, 10, 21',
    bgHex: '#1f0d1b',
    filePrefix: 'video-promo-johny-boy-crema',
    defaultCta: {
      headline: 'Cuida tu rostro con Johny Boy Crema',
      subtext: 'Eficaz contra barros, espinillas, acné, paño y manchas solares · ¡Pídela hoy!',
      buttonText: '¡Adquiérela hoy!',
    },
    scenes: [
      {
        id: 'johnyboy-intro',
        startSec: 0,
        endSec: 4.2,
        tag: 'CREMA FACIAL JOHNY BOY',
        title: 'Porque la belleza también está en tu rostro',
        subtitle:
          'Fórmula enfocada en barros, espinillas, acné, paño y manchas ocasionadas por el sol.',
        virtues: ['Para hombres y mujeres', 'Cuidado facial nocturno'],
        imageKey: 'johnyBoyJar',
        fitMode: 'contain-card',
        zoomFrom: 0.98,
        zoomTo: 1.05,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.5,
      },
      {
        id: 'johnyboy-mujer',
        startSec: 4.2,
        endSec: 8.8,
        tag: 'CUIDADO FACIAL PARA ELLAS',
        title: 'Combate barros, espinillas, paño y manchas por el sol',
        subtitle:
          'Aplica suavemente en la mejilla y zonas con imperfecciones durante 20 minutos por la noche.',
        virtues: ['20 min nocturnos', 'Lavar con jabón neutro'],
        imageKey: 'johnyBoyWoman',
        fitMode: 'cover',
        zoomFrom: 1.0,
        zoomTo: 1.11,
        panXFrom: 0.5,
        panXTo: 0.52,
        panYFrom: 0.36,
        panYTo: 0.32,
      },
      {
        id: 'johnyboy-hombre',
        startSec: 8.8,
        endSec: 13.4,
        tag: 'TAMBIÉN PARA HOMBRES',
        title: 'Eficaz para hombres y mujeres por igual',
        subtitle:
          'Lava tu rostro con jabón neutro al retirar e incrementa el tiempo poco a poco para acostumbrar tu piel al activo.',
        virtues: ['Para hombres y mujeres', 'Incremento progresivo'],
        imageKey: 'johnyBoyMan',
        fitMode: 'cover',
        zoomFrom: 1.0,
        zoomTo: 1.11,
        panXFrom: 0.5,
        panXTo: 0.48,
        panYFrom: 0.36,
        panYTo: 0.32,
      },
      {
        id: 'johnyboy-progresivo',
        startSec: 13.4,
        endSec: 17.2,
        tag: 'MODO DE USO Y ADAPTACIÓN',
        title: '20 min de noche · Jabón neutro · Uso gradual',
        subtitle:
          'Aumenta el periodo de aplicación poco a poco para que la piel se acostumbre cómodamente al ingrediente activo.',
        virtues: ['20 min nocturnos', 'Jabón neutro'],
        imageKey: 'johnyBoyBanner',
        fitMode: 'protocol-split',
        protocolSteps: [
          {
            step: 'PASO 01 · NOCHE',
            title: 'Aplica 20 minutos',
            detail: 'Aplica durante la noche y lava enseguida con jabón neutro.',
          },
          {
            step: 'PASO 02 · PROGRESO',
            title: 'Aumenta poco a poco',
            detail: 'Incrementa el periodo gradualmente para adaptar la piel al activo.',
          },
        ],
        zoomFrom: 1.0,
        zoomTo: 1.05,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.5,
      },
      {
        id: 'cta',
        startSec: 17.2,
        endSec: 21.0,
        tag: '¡CUIDA TU ROSTRO HOY!',
        title: 'Cuida tu rostro con Johny Boy Crema',
        subtitle: 'Eficaz contra barros, espinillas, acné, paño y manchas solares · ¡Pídela hoy!',
        virtues: ['Calidad VJ.Lab', 'Hombres y mujeres'],
        imageKey: 'johnyBoyJar',
        fitMode: 'contain-card',
        zoomFrom: 1.04,
        zoomTo: 0.98,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.5,
      },
    ],
  },
  fungiderm: {
    label: 'Fungiderm (4 presentaciones)',
    shortDescription:
      'Presenta la línea completa contra hongos en la piel, pie de atleta, sudoración excesiva, mal olor, comezón y escoriación plantar: Pomada, Talco, Spray 60 ml y Sulfato de Cobre.',
    brandPrimary: 'FUNGIDERM',
    brandPrimaryColor: '#dc2626',
    brandSecondary: 'LÍNEA ANTIHONGOS · VJ.LAB',
    brandSecondaryColor: '#1e3a8a',
    accentColor: '#eab308',
    accentTextColor: '#0f172a',
    dotColor: '#fde047',
    scrimTopRgb: '8, 28, 21',
    scrimBottomRgb: '6, 22, 16',
    bgHex: '#081c15',
    filePrefix: 'video-promo-fungiderm',
    defaultCta: {
      headline: 'Protege tu piel con Fungiderm y Keratex',
      subtext: 'Pomada, Talco, Spray 60 ml y Sulfato de Cobre · ¡Pídelos hoy!',
      buttonText: '¡Elige tu presentación!',
    },
    scenes: [
      {
        id: 'fungiderm-linea',
        startSec: 0,
        endSec: 4.2,
        tag: 'SOLUCIÓN INTEGRAL ANTIMICÓTICA',
        title: 'Fungiderm · Hongos en la piel y pie de atleta',
        subtitle:
          'Combate sudoración excesiva de los pies, mal olor, comezón y escoriación en la planta del pie.',
        virtues: ['Hongos y pie de atleta', '4 presentaciones'],
        imageKey: 'fungidermPomada',
        fitMode: 'lineup-grid',
        galleryCards: [
          { imageKey: 'fungidermPomada', label: 'Pomada' },
          { imageKey: 'fungidermTalco', label: 'Talco' },
          { imageKey: 'fungidermSpray', label: 'Spray 60 ml' },
          { imageKey: 'fungidermSulfato', label: 'Sulfato 1 g' },
        ],
        zoomFrom: 1.0,
        zoomTo: 1.04,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.5,
      },
      {
        id: 'fungiderm-pomada',
        startSec: 4.2,
        endSec: 8.6,
        tag: 'PRESENTACIÓN EN POMADA',
        title: 'Azufre, gobernadora, ácido bórico y zinc',
        subtitle:
          'Se unta entre los dedos, en la planta del pie, en la ingle o en cualquier zona con micosis.',
        virtues: ['Entre dedos y planta', 'También en ingle'],
        imageKey: 'fungidermPomada',
        fitMode: 'protocol-split',
        protocolSteps: [
          {
            step: 'FÓRMULA CLÁSICA',
            title: '4 activos contra hongos',
            detail: 'Azufre, gobernadora, ácido bórico y óxido de zinc en pomada.',
          },
          {
            step: 'APLICACIÓN',
            title: 'Zonas con micosis',
            detail: 'Úntala entre los dedos, en la planta del pie o en la ingle.',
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
        id: 'fungiderm-talco-spray',
        startSec: 8.6,
        endSec: 13.2,
        tag: 'USO DIARIO · TALCO Y SPRAY',
        title: 'Talco protector y Spray con Gobernadora',
        subtitle:
          'Talco en piel o zapatos para evitar sudor excesivo y comezón; Spray de 60 ml directo en la zona afectada.',
        virtues: ['Piel y calzado secos', 'Rocío directo 60 ml'],
        imageKey: 'fungidermTalco',
        secondaryImageKey: 'fungidermSpray',
        fitMode: 'protocol-split',
        protocolSteps: [
          {
            step: 'TALCO CON GOBERNADORA',
            title: 'Evita sudor y comezón',
            detail: 'Óxido de zinc, gobernadora y ácido bórico en piel o zapatos.',
          },
          {
            step: 'SPRAY · 60 MLTS',
            title: 'Rocía la zona afectada',
            detail: 'Aplicación práctica en aerosol ligero sin frotar.',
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
        id: 'fungiderm-sulfato',
        startSec: 13.2,
        endSec: 17.2,
        tag: 'SULFATO DE COBRE · BAÑO PODAL',
        title: '1 g en 1 L de agua · Un día sí y un día no',
        subtitle:
          'Disuelve un sobre de 1 g en un litro de agua aproximadamente y sumerge los pies durante 20 min.',
        virtues: ['Baño de 20 minutos', 'Alternar cada tercer día'],
        imageKey: 'fungidermSulfato',
        fitMode: 'protocol-split',
        protocolSteps: [
          {
            step: 'PASO 01 · PREPARACIÓN',
            title: '1 sobre en 1 L de agua',
            detail: 'Disuelve 1 g de Sulfato de Cobre y mete los pies unos 20 min.',
          },
          {
            step: 'PASO 02 · FRECUENCIA',
            title: 'Un día sí y un día no',
            detail: 'Alterna la aplicación cada tercer día para hongos y pie de atleta.',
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
        tag: '¡LÍNEA COMPLETA VJ.LAB!',
        title: 'Protege tu piel con Fungiderm y Keratex',
        subtitle: 'Pomada, Talco, Spray 60 ml y Sulfato de Cobre · ¡Pídelos hoy!',
        virtues: ['Calidad VJ.Lab', '4 presentaciones'],
        imageKey: 'fungidermLabel',
        fitMode: 'contain-card',
        zoomFrom: 1.03,
        zoomTo: 0.98,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.5,
      },
    ],
  },
  inhalador: {
    label: 'Inhalador Nasal Viejito John',
    shortDescription:
      'Presenta el Inhalador Nasal del Viejito John como auxiliar para problemas respiratorios, gripa y congestión nasal gracias a su fórmula con mentol, alcanfor y eucalipto expectorantes.',
    brandPrimary: 'VIEJITO JOHN',
    brandPrimaryColor: '#b12224',
    brandSecondary: 'INHALADOR NASAL · VJ.LAB',
    brandSecondaryColor: '#065f46',
    accentColor: '#10b981',
    accentTextColor: '#042f2e',
    dotColor: '#34d399',
    scrimTopRgb: '6, 24, 18',
    scrimBottomRgb: '4, 18, 14',
    bgHex: '#061a14',
    filePrefix: 'video-promo-inhalador-viejito-john',
    defaultCta: {
      headline: 'Respira libre con el Inhalador Nasal del Viejito John',
      subtext: 'Mentol, Alcanfor y Eucalipto expectorantes · ¡Pídelo hoy!',
      buttonText: '¡Adquiérelo hoy!',
    },
    scenes: [
      {
        id: 'inhalador-portada',
        startSec: 0,
        endSec: 4.2,
        tag: 'ALIVIO RESPIRATORIO INSTANTÁNEO',
        title: 'Inhalador Nasal del Viejito John',
        subtitle:
          'Ayuda con problemas respiratorios, gripa y congestión nasal para que respires con alivio.',
        virtues: ['Despeja al instante', 'Formato de bolsillo'],
        imageKey: 'inhalerTube',
        fitMode: 'cutout-hero',
        zoomFrom: 1.0,
        zoomTo: 1.06,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.5,
      },
      {
        id: 'inhalador-congestion',
        startSec: 4.2,
        endSec: 8.6,
        tag: 'GRIPA Y CONGESTIÓN NASAL',
        title: 'Auxiliar en problemas respiratorios',
        subtitle:
          'Brinda sensación refrescante inmediata que ayuda a destapar la nariz ante gripa o resfriado.',
        virtues: ['Contra gripa y resfriado', 'Alivio nasal rápido'],
        imageKey: 'inhalerTube',
        fitMode: 'protocol-split',
        protocolSteps: [
          {
            step: 'CONGESTIÓN Y GRIPA',
            title: 'Despeja tus vías nasales',
            detail: 'Ayuda a aliviar la nariz tapada y las molestias respiratorias.',
          },
          {
            step: 'SIEMPRE CONTIGO',
            title: 'Frescura en segundos',
            detail: 'Tamaño compacto ideal para traer en el bolsillo o en el bolso.',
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
        id: 'inhalador-formula',
        startSec: 8.6,
        endSec: 13.2,
        tag: 'EXPECTORANTES NATURALES',
        title: 'Fórmula con Mentol, Alcanfor y Eucalipto',
        subtitle:
          'Sus activos botánicos actúan como expectorantes naturales para abrir tus vías respiratorias.',
        virtues: ['Mentol y alcanfor', 'Eucalipto expectorante'],
        imageKey: 'botanical',
        fitMode: 'cover',
        zoomFrom: 1.0,
        zoomTo: 1.11,
        panXFrom: 0.5,
        panXTo: 0.48,
        panYFrom: 0.5,
        panYTo: 0.46,
      },
      {
        id: 'inhalador-expectorante',
        startSec: 13.2,
        endSec: 17.2,
        tag: 'RESPALDO NATURAL VJ.LAB',
        title: 'Respira profundo en cualquier momento',
        subtitle:
          'Inhala su aroma herbal de mentol, alcanfor y eucalipto para sentir alivio natural sin complicaciones.',
        virtues: ['Expectorante natural', 'Uso práctico diario'],
        imageKey: 'inhalerTube',
        secondaryImageKey: 'botanical',
        fitMode: 'protocol-split',
        protocolSteps: [
          {
            step: '3 ACTIVOS CLAVE',
            title: 'Expectorantes naturales',
            detail: 'Mentol, alcanfor y eucalipto que refrescan y liberan al inhalar.',
          },
          {
            step: 'MODO DE USO',
            title: 'Inhala suavemente',
            detail: 'Destapa, acerca a cada fosa nasal e inhala profundo cuando lo necesites.',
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
        tag: '¡RESPIRA LIBRE HOY MISMO!',
        title: 'Respira libre con el Inhalador Nasal del Viejito John',
        subtitle: 'Mentol, Alcanfor y Eucalipto expectorantes · ¡Pídelo hoy!',
        virtues: ['Calidad VJ.Lab', 'Alivio respiratorio'],
        imageKey: 'inhalerTube',
        fitMode: 'cutout-hero',
        zoomFrom: 1.04,
        zoomTo: 0.99,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.5,
      },
    ],
  },
  pulmonar: {
    label: 'Ungüento Pulmonar (3 tamaños)',
    shortDescription:
      'Presenta las tres presentaciones del Ungüento Pulmonar del Viejito John (tubo aplicador de 5 grs, frascos ámbar de 50 y 100 grs) aplicado en el pecho y por fuera de las fosas nasales para descongestionar las vías respiratorias con eucalipto expectorante natural.',
    brandPrimary: 'VIEJITO JOHN',
    brandPrimaryColor: '#b92020',
    brandSecondary: 'UNGÜENTO PULMONAR · VJ.LAB',
    brandSecondaryColor: '#0369a1',
    accentColor: '#38bdf8',
    accentTextColor: '#082f49',
    dotColor: '#7dd3fc',
    scrimTopRgb: '7, 25, 36',
    scrimBottomRgb: '6, 20, 30',
    bgHex: '#071c26',
    filePrefix: 'video-promo-unguento-pulmonar-viejito-john',
    defaultCta: {
      headline: 'Alivio respiratorio con Ungüento Pulmonar del Viejito John',
      subtext: 'Tubo aplicador 5 grs y frascos ámbar 50 y 100 grs · ¡Pídelo hoy!',
      buttonText: '¡Adquiérelo hoy!',
    },
    scenes: [
      {
        id: 'pulmonar-lineup',
        startSec: 0,
        endSec: 4.2,
        tag: '3 PRESENTACIONES · ALIVIO RESPIRATORIO',
        title: 'Ungüento Pulmonar del Viejito John',
        subtitle:
          'Disponible en tubo aplicador de 5 grs y envase de vidrio ámbar de 50 y 100 grs para toda la familia.',
        virtues: ['Tubo 5 grs · 50 y 100 grs', 'Congestión y tos'],
        imageKey: 'pulmonarAmbar50',
        fitMode: 'cutout-trio',
        galleryCards: [
          { imageKey: 'pulmonarTubo5', label: 'Tubo 5 grs' },
          { imageKey: 'pulmonarAmbar50', label: 'Ámbar 50 grs' },
          { imageKey: 'pulmonarAmbar100', label: 'Ámbar 100 grs' },
        ],
        zoomFrom: 1.0,
        zoomTo: 1.04,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.5,
      },
      {
        id: 'pulmonar-aplicacion',
        startSec: 4.2,
        endSec: 8.6,
        tag: 'APLICACIÓN EN PECHO Y FOSAS NASALES',
        title: 'En el pecho y en las fosas nasales por fuera',
        subtitle:
          'Úntalo en el pecho y por fuera de las fosas nasales; el tubo aplicador de 5 grs es ideal para llevar contigo.',
        virtues: ['Uso en pecho', 'Fosas nasales por fuera'],
        imageKey: 'pulmonarTubo5',
        fitMode: 'protocol-split',
        protocolSteps: [
          {
            step: 'PASO 01 · EN EL PECHO',
            title: 'Masaje reconfortante',
            detail: 'Aplica en el pecho para sentir alivio respiratorio y descanso.',
          },
          {
            step: 'PASO 02 · FOSAS NASALES',
            title: 'Aplica por fuera',
            detail: 'Aplica suavemente por fuera de las fosas nasales para respirar mejor.',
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
        id: 'pulmonar-eucalipto',
        startSec: 8.6,
        endSec: 13.0,
        tag: 'EUCALIPTO EXPECTORANTE NATURAL',
        title: 'Descongestiona las vías respiratorias',
        subtitle:
          'Ungüento de vaselina transparente con mentol, alcanfor y eucalipto que ayuda como expectorante natural.',
        virtues: ['Vaselina transparente', 'Eucalipto expectorante'],
        imageKey: 'pulmonarAbierto',
        fitMode: 'cover',
        zoomFrom: 1.0,
        zoomTo: 1.11,
        panXFrom: 0.5,
        panXTo: 0.48,
        panYFrom: 0.5,
        panYTo: 0.46,
      },
      {
        id: 'pulmonar-ambar',
        startSec: 13.0,
        endSec: 17.2,
        tag: 'VIDRIO ÁMBAR · 50 Y 100 GRS',
        title: 'Frascos de vidrio ámbar de 50 y 100 grs',
        subtitle:
          'Conservan intactos sus aceites esenciales de mentol, eucalipto y alcanfor para uso nocturno y familiar.',
        virtues: ['Vidrio ámbar 50 grs', 'Vidrio ámbar 100 grs'],
        imageKey: 'pulmonarAmbar50',
        secondaryImageKey: 'pulmonarAmbar100',
        fitMode: 'protocol-split',
        protocolSteps: [
          {
            step: 'FRASCO ÁMBAR 50 GRS',
            title: 'Formato personal',
            detail: 'Tamaño práctico para tu buró o botiquín respiratorio en casa.',
          },
          {
            step: 'FRASCO ÁMBAR 100 GRS',
            title: 'Contenido familiar',
            detail: 'Mayor rendimiento para aplicar en pecho y aliviar toda la temporada.',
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
        tag: '¡ALIVIO RESPIRATORIO NATURAL!',
        title: 'Alivio respiratorio con Ungüento Pulmonar del Viejito John',
        subtitle: 'Tubo aplicador 5 grs y frascos ámbar 50 y 100 grs · ¡Pídelo hoy!',
        virtues: ['Calidad VJ.Lab', '3 presentaciones'],
        imageKey: 'pulmonarAmbar50',
        fitMode: 'cutout-trio',
        galleryCards: [
          { imageKey: 'pulmonarTubo5', label: 'Tubo 5 grs' },
          { imageKey: 'pulmonarAmbar50', label: 'Ámbar 50 grs' },
          { imageKey: 'pulmonarAmbar100', label: 'Ámbar 100 grs' },
        ],
        zoomFrom: 1.04,
        zoomTo: 0.99,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.5,
      },
    ],
  },
};

const ASPECT_DIMENSIONS: Record<
  VideoAspectMode,
  { width: number; height: number; label: string; usage: string }
> = {
  '16:9': {
    width: 1280,
    height: 720,
    label: '16:9 Horizontal',
    usage: 'PC, YouTube, Facebook y tienda web',
  },
  '9:16': {
    width: 720,
    height: 1280,
    label: '9:16 Vertical Reel',
    usage: 'WhatsApp Estados, TikTok e Instagram Reels',
  },
  '1:1': {
    width: 1080,
    height: 1080,
    label: '1:1 Cuadrado',
    usage: 'Publicaciones de Instagram y catálogo',
  },
};

interface LoadedAssets {
  sprayBottle?: HTMLImageElement;
  sprayCutout?: HTMLCanvasElement;
  botanical?: HTMLImageElement;
  elderly?: HTMLImageElement;
  athlete?: HTMLImageElement;
  family?: HTMLImageElement;
  jar90?: HTMLImageElement;
  jar180?: HTMLImageElement;
  jar300?: HTMLImageElement;
  jar700?: HTMLImageElement;
  keratexLineup?: HTMLImageElement;
  keratexTarro?: HTMLImageElement;
  keratexGotero?: HTMLImageElement;
  keratexTubo?: HTMLImageElement;
  keratexPkgTarro?: HTMLImageElement;
  keratexPkgGotero?: HTMLImageElement;
  keratexPkgTubo?: HTMLImageElement;
  johnyBoyBanner?: HTMLImageElement;
  johnyBoyJar?: HTMLImageElement;
  johnyBoyWoman?: HTMLImageElement;
  johnyBoyMan?: HTMLImageElement;
  fungidermLabel?: HTMLImageElement;
  fungidermPomada?: HTMLImageElement;
  fungidermTalco?: HTMLImageElement;
  fungidermSpray?: HTMLImageElement;
  fungidermSulfato?: HTMLImageElement;
  inhalerTube?: HTMLImageElement;
  inhalerCutout?: HTMLCanvasElement;
  pulmonarTubo5?: HTMLImageElement;
  pulmonarAmbar50?: HTMLImageElement;
  pulmonarAmbar100?: HTMLImageElement;
  pulmonarAbierto?: HTMLImageElement;
  pulmonarTubo5Cutout?: HTMLCanvasElement;
  pulmonarAmbar50Cutout?: HTMLCanvasElement;
  pulmonarAmbar100Cutout?: HTMLCanvasElement;
  logoCanvas?: HTMLCanvasElement;
  customProduct?: HTMLImageElement;
  customLabel?: HTMLImageElement;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`No se pudo cargar ${src}`));
    img.src = src;
  });
}

function buildTransparentLogoCanvas(img: HTMLImageElement): HTMLCanvasElement {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.drawImage(img, 0, 0);
  const imageData = ctx.getImageData(0, 0, w, h);
  const data = imageData.data;

  const visited = new Uint8Array(w * h);
  const isBg = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const isLightNeutral = (idx: number) => {
    const p = idx * 4;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const minC = Math.min(r, g, b);
    const maxC = Math.max(r, g, b);
    return minC >= 225 && maxC - minC <= 24;
  };

  const enqueue = (x: number, y: number) => {
    const idx = y * w + x;
    if (visited[idx]) return;
    visited[idx] = 1;
    if (isLightNeutral(idx)) {
      isBg[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 6; x < w - 6; x++) {
    enqueue(x, 6);
    enqueue(x, h - 7);
  }
  for (let y = 6; y < h - 6; y++) {
    enqueue(6, y);
    enqueue(w - 7, y);
  }

  while (head < tail) {
    const curr = queue[head++];
    const cx = curr % w;
    const cy = Math.floor(curr / w);
    if (cx > 6) enqueue(cx - 1, cy);
    if (cx < w - 7) enqueue(cx + 1, cy);
    if (cy > 6) enqueue(cx, cy - 1);
    if (cy < h - 7) enqueue(cx, cy + 1);
  }

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (x < 6 || x >= w - 6 || y < 6 || y >= h - 6 || isBg[idx]) {
        data[idx * 4 + 3] = 0;
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

/**
 * Flood-fills connected white studio backdrop from all 4 edges of a product photo,
 * smooths 1px boundary pixels, and trims tightly to the product silhouette so
 * the product floats cleanly without any white card or halo.
 */
function buildCutoutProductCanvas(img: HTMLImageElement): HTMLCanvasElement {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const src = document.createElement('canvas');
  src.width = w;
  src.height = h;
  const sCtx = src.getContext('2d');
  if (!sCtx) return src;

  sCtx.drawImage(img, 0, 0);
  const imageData = sCtx.getImageData(0, 0, w, h);
  const data = imageData.data;

  const visited = new Uint8Array(w * h);
  const isBg = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const isExteriorWhite = (idx: number) => {
    const p = idx * 4;
    const minC = Math.min(data[p], data[p + 1], data[p + 2]);
    const maxC = Math.max(data[p], data[p + 1], data[p + 2]);
    return data[p + 3] < 20 || (minC >= 245 && maxC - minC <= 12);
  };

  const enqueue = (x: number, y: number) => {
    const idx = y * w + x;
    if (visited[idx]) return;
    visited[idx] = 1;
    if (isExteriorWhite(idx)) {
      isBg[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    enqueue(x, 0);
    enqueue(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    enqueue(0, y);
    enqueue(w - 1, y);
  }

  while (head < tail) {
    const curr = queue[head++];
    const cx = curr % w;
    const cy = (curr - cx) / w;
    if (cx > 0) enqueue(cx - 1, cy);
    if (cx < w - 1) enqueue(cx + 1, cy);
    if (cy > 0) enqueue(cx, cy - 1);
    if (cy < h - 1) enqueue(cx, cy + 1);
  }

  for (let i = 0; i < w * h; i++) {
    if (isBg[i]) {
      data[i * 4 + 3] = 0;
    }
  }

  // Smooth 1px anti-aliased edge feathering along product perimeter
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (isBg[idx]) continue;
      const touchesBg =
        isBg[idx - 1] || isBg[idx + 1] || isBg[idx - w] || isBg[idx + w];
      if (!touchesBg) continue;
      const p = idx * 4;
      const minC = Math.min(data[p], data[p + 1], data[p + 2]);
      const maxC = Math.max(data[p], data[p + 1], data[p + 2]);
      if (minC > 224 && maxC - minC <= 18) {
        const factor = Math.max(0.18, Math.min(1, (250 - minC) / 30));
        data[p + 3] = Math.round(255 * factor);
      }
    }
  }

  sCtx.putImageData(imageData, 0, 0);

  // Tightly crop to the non-transparent bounding box with 2px padding
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 8) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) return src;
  const pad = 2;
  const cx = Math.max(0, minX - pad);
  const cy = Math.max(0, minY - pad);
  const cw = Math.min(w - cx, maxX - minX + 1 + pad * 2);
  const ch = Math.min(h - cy, maxY - minY + 1 + pad * 2);

  const trimmed = document.createElement('canvas');
  trimmed.width = cw;
  trimmed.height = ch;
  const tCtx = trimmed.getContext('2d');
  if (tCtx) {
    tCtx.drawImage(src, cx, cy, cw, ch, 0, 0, cw, ch);
  }
  return trimmed;
}

function getCutoutForKey(
  assets: LoadedAssets | undefined,
  key?: SceneImageKey
): HTMLCanvasElement | undefined {
  if (!assets || !key) return undefined;
  switch (key) {
    case 'sprayBottle':
      return assets.sprayCutout;
    case 'inhalerTube':
      return assets.inhalerCutout;
    case 'pulmonarTubo5':
      return assets.pulmonarTubo5Cutout;
    case 'pulmonarAmbar50':
      return assets.pulmonarAmbar50Cutout;
    case 'pulmonarAmbar100':
      return assets.pulmonarAmbar100Cutout;
    default:
      return undefined;
  }
}

function easeOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - clamped, 3);
}

function easeInOutSine(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return -(Math.cos(Math.PI * clamped) - 1) / 2;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  if (words.length === 0 || !words[0]) return [];
  const lines: string[] = [];
  let currentLine = words[0];

  for (let i = 1; i < words.length; i++) {
    const testLine = `${currentLine} ${words[i]}`;
    if (ctx.measureText(testLine).width <= maxWidth) {
      currentLine = testLine;
    } else {
      lines.push(currentLine);
      currentLine = words[i];
    }
  }
  lines.push(currentLine);
  return lines;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawSceneVisual(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  canvasW: number,
  canvasH: number,
  scene: PromoScene,
  zoom: number,
  panX: number,
  panY: number,
  alpha: number,
  assets?: LoadedAssets,
  stepAccentColor: string = '#be185d'
) {
  ctx.save();
  ctx.globalAlpha = alpha;

  const imgRatio = img.naturalWidth / img.naturalHeight;
  const canvasRatio = canvasW / canvasH;

  if (scene.fitMode === 'lineup-grid' && scene.galleryCards && scene.galleryCards.length > 0) {
    let bgW: number;
    let bgH: number;
    if (imgRatio > canvasRatio) {
      bgH = canvasH;
      bgW = bgH * imgRatio;
    } else {
      bgW = canvasW;
      bgH = bgW / imgRatio;
    }
    ctx.save();
    ctx.filter = 'blur(22px) brightness(0.32)';
    ctx.drawImage(
      img,
      (canvasW - bgW * 1.1) / 2,
      (canvasH - bgH * 1.1) / 2,
      bgW * 1.1,
      bgH * 1.1
    );
    ctx.restore();

    const scale = Math.min(canvasW, canvasH) / 720;
    const isPortrait = canvasW < canvasH;
    const zoneX = (isPortrait ? 0.065 : 0.05) * canvasW;
    const zoneW = canvasW - zoneX * 2;
    const zoneY = (isPortrait ? 0.13 : 0.16) * canvasH;
    const zoneH = (isPortrait ? 0.43 : 0.41) * canvasH;
    const gap = (isPortrait ? 14 : 18) * scale;
    const radius = 14 * scale;

    const cards = scene.galleryCards;
    const cols = isPortrait ? 2 : cards.length;
    const rows = Math.ceil(cards.length / cols);
    const cardW = (zoneW - gap * (cols - 1)) / cols;
    const cardH = (zoneH - gap * (rows - 1)) / rows;
    const labelBarH = (isPortrait ? 30 : 34) * scale;

    cards.forEach((card, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cx = zoneX + col * (cardW + gap);
      const cy = zoneY + row * (cardH + gap);

      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.38)';
      ctx.shadowBlur = 18 * scale;
      ctx.fillStyle = '#ffffff';
      drawRoundedRectPath(ctx, cx, cy, cardW, cardH, radius);
      ctx.fill();
      ctx.restore();

      const cardImg = assets?.[card.imageKey];
      if (cardImg) {
        const pad = 10 * scale;
        const availW = cardW - pad * 2;
        const availH = cardH - labelBarH - pad * 1.4;
        const r = Math.min(availW / cardImg.naturalWidth, availH / cardImg.naturalHeight);
        const dw = cardImg.naturalWidth * r * Math.min(1.04, zoom);
        const dh = cardImg.naturalHeight * r * Math.min(1.04, zoom);
        ctx.save();
        drawRoundedRectPath(ctx, cx, cy, cardW, cardH, radius);
        ctx.clip();
        ctx.drawImage(
          cardImg,
          cx + (cardW - dw) / 2,
          cy + pad * 0.7 + (availH - dh) / 2,
          dw,
          dh
        );
        ctx.restore();
      }

      ctx.save();
      ctx.fillStyle = '#0f172a';
      ctx.font = `800 ${Math.round((isPortrait ? 14 : 16) * scale)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(card.label, cx + cardW / 2, cy + cardH - labelBarH / 2);
      ctx.restore();
    });

    ctx.restore();
    return;
  }

  if (scene.fitMode === 'cutout-trio' && scene.galleryCards && scene.galleryCards.length > 0) {
    const backdrop = scene.imageKey.startsWith('pulmonar')
      ? (assets?.pulmonarAbierto ?? img)
      : (assets?.botanical ?? img);
    const backRatio = backdrop.naturalWidth / Math.max(1, backdrop.naturalHeight);
    let bgW: number;
    let bgH: number;
    if (backRatio > canvasRatio) {
      bgH = canvasH;
      bgW = bgH * backRatio;
    } else {
      bgW = canvasW;
      bgH = bgW / backRatio;
    }
    ctx.save();
    ctx.filter = 'blur(18px) brightness(0.42)';
    ctx.drawImage(
      backdrop,
      (canvasW - bgW * 1.1) / 2,
      (canvasH - bgH * 1.1) / 2,
      bgW * 1.1,
      bgH * 1.1
    );
    ctx.restore();

    const scale = Math.min(canvasW, canvasH) / 720;
    const isPortrait = canvasW < canvasH;
    const zoneX = (isPortrait ? 0.06 : 0.07) * canvasW;
    const zoneW = canvasW - zoneX * 2;
    const zoneY = (isPortrait ? 0.14 : 0.15) * canvasH;
    const zoneH = (isPortrait ? 0.42 : 0.44) * canvasH;
    const cards = scene.galleryCards;
    const gap = (isPortrait ? 12 : 24) * scale;
    const slotW = (zoneW - gap * (cards.length - 1)) / cards.length;
    const labelH = (isPortrait ? 28 : 32) * scale;
    const imgZoneH = zoneH - labelH - 14 * scale;

    // Subtle sky-blue glow behind the lineup
    const aura = ctx.createRadialGradient(
      canvasW / 2,
      zoneY + imgZoneH * 0.55,
      zoneW * 0.1,
      canvasW / 2,
      zoneY + imgZoneH * 0.55,
      zoneW * 0.62
    );
    aura.addColorStop(0, 'rgba(56, 189, 248, 0.24)');
    aura.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, canvasW, canvasH * 0.72);

    cards.forEach((card, idx) => {
      const slotX = zoneX + idx * (slotW + gap);
      const source: HTMLCanvasElement | HTMLImageElement | undefined =
        getCutoutForKey(assets, card.imageKey) ?? assets?.[card.imageKey];

      if (source) {
        const sW = source instanceof HTMLCanvasElement ? source.width : source.naturalWidth;
        const sH = source instanceof HTMLCanvasElement ? source.height : source.naturalHeight;
        // Scale 5g tube slimmer and taller, 50g amber compact, 100g amber fuller
        const sizeBias = card.imageKey === 'pulmonarAmbar50' ? 0.88 : 0.98;
        const r = Math.min((slotW * 0.92) / sW, (imgZoneH * sizeBias) / sH);
        const dw = sW * r * zoom;
        const dh = sH * r * zoom;
        const dx = slotX + (slotW - dw) / 2;
        const dy = zoneY + (imgZoneH - dh);

        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.58)';
        ctx.shadowBlur = 24 * scale;
        ctx.shadowOffsetY = 10 * scale;
        ctx.drawImage(source, dx, dy, dw, dh);
        ctx.restore();
      }

      // Sleek frosted caption pill beneath each cutout product
      const pillW = Math.min(slotW * 0.92, 168 * scale);
      const pillX = slotX + (slotW - pillW) / 2;
      const pillY = zoneY + imgZoneH + 10 * scale;
      ctx.save();
      ctx.fillStyle = 'rgba(8, 47, 73, 0.78)';
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
      ctx.lineWidth = Math.max(1, 1.5 * scale);
      drawRoundedRectPath(ctx, pillX, pillY, pillW, labelH, 8 * scale);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f0f9ff';
      ctx.font = `700 ${Math.round((isPortrait ? 13 : 15) * scale)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(card.label, slotX + slotW / 2, pillY + labelH / 2 + 1);
      ctx.restore();
    });

    ctx.restore();
    return;
  }

  if (scene.fitMode === 'ingredients-grid') {
    const scale = Math.min(canvasW, canvasH) / 720;
    const isPortrait = canvasW < canvasH;

    // Rich botanical studio gradient backdrop without conflicting jars
    const bgGrad = ctx.createRadialGradient(
      canvasW * 0.28,
      canvasH * 0.34,
      40 * scale,
      canvasW * 0.5,
      canvasH * 0.45,
      Math.max(canvasW, canvasH) * 0.85
    );
    bgGrad.addColorStop(0, '#0b3d28');
    bgGrad.addColorStop(0.55, '#052216');
    bgGrad.addColorStop(1, '#02120b');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, canvasW, canvasH);

    const zoneX = (isPortrait ? 0.065 : 0.05) * canvasW;
    const zoneW = canvasW - zoneX * 2;
    const zoneY = (isPortrait ? 0.125 : 0.15) * canvasH;
    const zoneH = (isPortrait ? 0.43 : 0.42) * canvasH;

    const cutout: HTMLCanvasElement | HTMLImageElement =
      getCutoutForKey(assets, scene.imageKey) ?? img;
    const cW = cutout instanceof HTMLCanvasElement ? cutout.width : cutout.naturalWidth;
    const cH = cutout instanceof HTMLCanvasElement ? cutout.height : cutout.naturalHeight;

    const bottleBoxW = isPortrait ? zoneW * 0.34 : zoneW * 0.25;
    const cr = Math.min((bottleBoxW * 0.92) / cW, (zoneH * 0.96) / cH);
    const dw = cW * cr * Math.min(1.04, zoom);
    const dh = cH * cr * Math.min(1.04, zoom);

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.58)';
    ctx.shadowBlur = 24 * scale;
    ctx.shadowOffsetY = 8 * scale;
    ctx.drawImage(
      cutout,
      zoneX + (bottleBoxW - dw) / 2,
      zoneY + (zoneH - dh) / 2,
      dw,
      dh
    );
    ctx.restore();

    const list = scene.ingredientsList ?? [];
    const gridX = zoneX + bottleBoxW + (isPortrait ? 12 : 20) * scale;
    const gridW = zoneW - bottleBoxW - (isPortrait ? 12 : 20) * scale;
    const cols = 2;
    const rows = Math.ceil(list.length / cols);
    const gapX = (isPortrait ? 8 : 12) * scale;
    const gapY = (isPortrait ? 8 : 10) * scale;
    const cardW = (gridW - gapX * (cols - 1)) / cols;
    const cardH = (zoneH - gapY * (rows - 1)) / rows;

    list.forEach((item, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const isLastOdd = idx === list.length - 1 && list.length % 2 === 1;
      const actualCardW = isLastOdd ? gridW : cardW;
      const cx = gridX + col * (cardW + gapX);
      const cy = zoneY + row * (cardH + gapY);

      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
      drawRoundedRectPath(ctx, cx, cy, actualCardW, cardH, 10 * scale);
      ctx.fill();

      ctx.fillStyle = stepAccentColor;
      ctx.beginPath();
      ctx.arc(cx + 14 * scale, cy + cardH / 2, 4 * scale, 0, Math.PI * 2);
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#0f172a';
      ctx.font = `800 ${Math.round((isPortrait ? 12 : 14) * scale)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(item.name, cx + 26 * scale, cy + cardH * (isPortrait ? 0.37 : 0.36));

      ctx.fillStyle = '#475569';
      ctx.font = `500 ${Math.round((isPortrait ? 10 : 12) * scale)}px "DM Sans", sans-serif`;
      ctx.fillText(item.role, cx + 26 * scale, cy + cardH * (isPortrait ? 0.68 : 0.69));
      ctx.restore();
    });

    ctx.restore();
    return;
  }

  if (scene.fitMode === 'pricing-grid') {
    const scale = Math.min(canvasW, canvasH) / 720;
    const isPortrait = canvasW < canvasH;

    if (scene.imageKey === 'sprayBottle') {
      const bgGrad = ctx.createRadialGradient(
        canvasW * 0.25,
        canvasH * 0.34,
        36 * scale,
        canvasW * 0.5,
        canvasH * 0.45,
        Math.max(canvasW, canvasH) * 0.85
      );
      bgGrad.addColorStop(0, '#0b3d28');
      bgGrad.addColorStop(0.55, '#052216');
      bgGrad.addColorStop(1, '#02120b');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, canvasW, canvasH);
    } else {
      const backdrop = assets?.botanical ?? img;
      const backRatio = backdrop.naturalWidth / Math.max(1, backdrop.naturalHeight);
      let bgW: number;
      let bgH: number;
      if (backRatio > canvasRatio) {
        bgH = canvasH;
        bgW = bgH * backRatio;
      } else {
        bgW = canvasW;
        bgH = bgW / backRatio;
      }
      ctx.save();
      ctx.filter = 'blur(20px) brightness(0.36)';
      ctx.drawImage(
        backdrop,
        (canvasW - bgW * 1.1) / 2,
        (canvasH - bgH * 1.1) / 2,
        bgW * 1.1,
        bgH * 1.1
      );
      ctx.restore();
    }

    const zoneX = (isPortrait ? 0.065 : 0.05) * canvasW;
    const zoneW = canvasW - zoneX * 2;
    const zoneY = (isPortrait ? 0.125 : 0.145) * canvasH;
    const zoneH = (isPortrait ? 0.43 : 0.43) * canvasH;

    const items = scene.pricingItems ?? [];
    const cutout: HTMLCanvasElement | HTMLImageElement =
      getCutoutForKey(assets, scene.imageKey) ?? img;
    const cW = cutout instanceof HTMLCanvasElement ? cutout.width : cutout.naturalWidth;
    const cH = cutout instanceof HTMLCanvasElement ? cutout.height : cutout.naturalHeight;
    const isCutout = Boolean(getCutoutForKey(assets, scene.imageKey));

    let gridX = zoneX;
    let gridW = zoneW;
    if (!isPortrait) {
      const thumbBoxW = zoneW * 0.27;
      if (isCutout) {
        const cr = Math.min((thumbBoxW * 0.92) / cW, (zoneH * 0.94) / cH);
        const dw = cW * cr * Math.min(1.04, zoom);
        const dh = cH * cr * Math.min(1.04, zoom);
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
        ctx.shadowBlur = 24 * scale;
        ctx.drawImage(cutout, zoneX + (thumbBoxW - dw) / 2, zoneY + (zoneH - dh) / 2, dw, dh);
        ctx.restore();
      } else {
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
        ctx.shadowBlur = 20 * scale;
        ctx.fillStyle = '#ffffff';
        drawRoundedRectPath(ctx, zoneX, zoneY, thumbBoxW, zoneH, 14 * scale);
        ctx.fill();
        ctx.clip();
        const r = Math.min(thumbBoxW / cW, zoneH / cH);
        const dw = cW * r * Math.min(1.04, zoom);
        const dh = cH * r * Math.min(1.04, zoom);
        ctx.drawImage(cutout, zoneX + (thumbBoxW - dw) / 2, zoneY + (zoneH - dh) / 2, dw, dh);
        ctx.restore();
      }
      const gapSide = 20 * scale;
      gridX = zoneX + thumbBoxW + gapSide;
      gridW = zoneW - thumbBoxW - gapSide;
    }

    const cols = items.length <= 1 ? 1 : 2;
    const rows = Math.max(1, Math.ceil(items.length / cols));
    const gapX = (isPortrait ? 10 : 14) * scale;
    const gapY = (isPortrait ? 10 : 14) * scale;
    const cardW = (gridW - gapX * (cols - 1)) / cols;
    const cardH = (zoneH - gapY * (rows - 1)) / rows;

    items.forEach((item, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const isLastOdd = idx === items.length - 1 && items.length % 2 === 1 && cols === 2;
      const actualW = isLastOdd ? gridW : cardW;
      const cx = gridX + col * (cardW + gapX);
      const cy = zoneY + row * (cardH + gapY);

      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
      ctx.shadowBlur = 16 * scale;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
      drawRoundedRectPath(ctx, cx, cy, actualW, cardH, 12 * scale);
      ctx.fill();
      ctx.restore();

      const pad = (isPortrait ? 12 : 16) * scale;
      ctx.save();
      ctx.fillStyle = stepAccentColor;
      drawRoundedRectPath(ctx, cx, cy, actualW, 5 * scale, 3 * scale);
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = '#0f172a';
      ctx.font = `800 ${Math.round((isPortrait ? 14 : 17) * scale)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(item.label, cx + pad, cy + pad + 2 * scale);

      ctx.fillStyle = stepAccentColor;
      ctx.font = `800 ${Math.round((isPortrait ? 22 : 26) * scale)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(item.price, cx + pad, cy + pad + (isPortrait ? 24 : 28) * scale);

      ctx.fillStyle = '#475569';
      ctx.font = `500 ${Math.round((isPortrait ? 11.5 : 13) * scale)}px "DM Sans", sans-serif`;
      const noteY = cy + pad + (isPortrait ? 52 : 60) * scale;
      const noteLines = wrapTextLines(ctx, item.note, actualW - pad * 2);
      const noteLineH = (isPortrait ? 14 : 16) * scale;
      noteLines.slice(0, 2).forEach((line, li) => {
        ctx.fillText(line, cx + pad, noteY + li * noteLineH);
      });
      ctx.restore();
    });

    ctx.restore();
    return;
  }

  if (scene.fitMode === 'cutout-hero') {
    const isSpray = scene.imageKey === 'sprayBottle';
    if (isSpray) {
      const bgGrad = ctx.createRadialGradient(
        canvasW * 0.5,
        canvasH * 0.38,
        24,
        canvasW * 0.5,
        canvasH * 0.42,
        Math.max(canvasW, canvasH) * 0.78
      );
      bgGrad.addColorStop(0, '#0d4a31');
      bgGrad.addColorStop(0.55, '#052619');
      bgGrad.addColorStop(1, '#02130c');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, canvasW, canvasH);

      // Subtle mist dispersion rings around the spray nozzle
      const ringProgress = Math.max(0.15, (zoom - 0.98) * 10);
      ctx.save();
      [1, 1.5, 2.05].forEach((mult, idx) => {
        ctx.strokeStyle = `rgba(110, 231, 183, ${0.14 - idx * 0.035})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(
          canvasW * 0.5,
          canvasH * 0.25,
          Math.min(canvasW, canvasH) * 0.14 * mult * Math.min(1.25, 0.9 + ringProgress * 0.12),
          0,
          Math.PI * 2
        );
        ctx.stroke();
      });
      ctx.restore();
    } else {
      const backdrop = assets?.botanical ?? img;
      const backRatio = backdrop.naturalWidth / Math.max(1, backdrop.naturalHeight);
      let bgW: number;
      let bgH: number;
      if (backRatio > canvasRatio) {
        bgH = canvasH;
        bgW = bgH * backRatio;
      } else {
        bgW = canvasW;
        bgH = bgW / backRatio;
      }
      ctx.save();
      ctx.filter = 'blur(20px) brightness(0.42)';
      ctx.drawImage(
        backdrop,
        (canvasW - bgW * 1.1) / 2,
        (canvasH - bgH * 1.1) / 2,
        bgW * 1.1,
        bgH * 1.1
      );
      ctx.restore();
    }

    const cutout: HTMLCanvasElement | HTMLImageElement =
      getCutoutForKey(assets, scene.imageKey) ?? img;
    const cW = cutout instanceof HTMLCanvasElement ? cutout.width : cutout.naturalWidth;
    const cH = cutout instanceof HTMLCanvasElement ? cutout.height : cutout.naturalHeight;
    const cutoutRatio = cW / Math.max(1, cH);

    const maxHeroH = canvasH * 0.56;
    const maxHeroW = canvasW * 0.78;
    let drawH = maxHeroH;
    let drawW = drawH * cutoutRatio;
    if (drawW > maxHeroW) {
      drawW = maxHeroW;
      drawH = drawW / cutoutRatio;
    }
    drawW *= zoom;
    drawH *= zoom;

    const heroX = (canvasW - drawW) / 2;
    const heroY = canvasH * 0.11;

    // Subtle botanical mint aura behind the cutout bottle for clear edge contrast
    const aura = ctx.createRadialGradient(
      canvasW / 2,
      heroY + drawH * 0.48,
      drawW * 0.15,
      canvasW / 2,
      heroY + drawH * 0.48,
      Math.max(drawW * 1.4, drawH * 0.65)
    );
    aura.addColorStop(0, 'rgba(16, 185, 129, 0.28)');
    aura.addColorStop(1, 'rgba(16, 185, 129, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, canvasW, canvasH * 0.75);

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.58)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 12;
    ctx.drawImage(cutout, heroX, heroY, drawW, drawH);
    ctx.restore();

    ctx.restore();
    return;
  }

  if (scene.fitMode === 'protocol-split') {
    const primaryCutout = getCutoutForKey(assets, scene.imageKey);
    const secondaryCutout = getCutoutForKey(assets, scene.secondaryImageKey);
    const isCutoutPrimary = Boolean(primaryCutout);
    if (scene.imageKey === 'sprayBottle') {
      const bgGrad = ctx.createRadialGradient(
        canvasW * 0.25,
        canvasH * 0.35,
        24,
        canvasW * 0.5,
        canvasH * 0.45,
        Math.max(canvasW, canvasH) * 0.85
      );
      bgGrad.addColorStop(0, '#0b3d28');
      bgGrad.addColorStop(0.55, '#052216');
      bgGrad.addColorStop(1, '#02120b');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, canvasW, canvasH);
    } else {
      const defaultBackdrop = scene.imageKey.startsWith('pulmonar')
        ? assets?.pulmonarAbierto
        : assets?.botanical;
      const backdrop = isCutoutPrimary && defaultBackdrop ? defaultBackdrop : img;
      const backRatio = backdrop.naturalWidth / Math.max(1, backdrop.naturalHeight);
      let bgW: number;
      let bgH: number;
      if (backRatio > canvasRatio) {
        bgH = canvasH;
        bgW = bgH * backRatio;
      } else {
        bgW = canvasW;
        bgH = bgW / backRatio;
      }
      ctx.save();
      ctx.filter = 'blur(20px) brightness(0.36)';
      ctx.drawImage(
        backdrop,
        (canvasW - bgW * 1.1) / 2,
        (canvasH - bgH * 1.1) / 2,
        bgW * 1.1,
        bgH * 1.1
      );
      ctx.restore();
    }

    const scale = Math.min(canvasW, canvasH) / 720;
    const isPortrait = canvasW < canvasH;
    const zoneX = (isPortrait ? 0.065 : 0.05) * canvasW;
    const zoneW = canvasW - zoneX * 2;
    const zoneY = (isPortrait ? 0.125 : 0.15) * canvasH;
    const zoneH = (isPortrait ? 0.44 : 0.42) * canvasH;
    const radius = 14 * scale;
    const steps = scene.protocolSteps ?? [];
    const secondaryImg = scene.secondaryImageKey ? assets?.[scene.secondaryImageKey] : undefined;

    const drawFramedImage = (bx: number, by: number, bw: number, bh: number) => {
      if (isCutoutPrimary && primaryCutout) {
        const cutout = primaryCutout;
        if (secondaryCutout) {
          const halfGap = 14 * scale;
          const slotW = (bw - halfGap) / 2;
          const slotH = bh;

          const cr1 = Math.min((slotW * 0.94) / cutout.width, (slotH * 0.84) / cutout.height);
          const cw1 = cutout.width * cr1 * Math.min(1.04, zoom);
          const ch1 = cutout.height * cr1 * Math.min(1.04, zoom);
          ctx.save();
          ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
          ctx.shadowBlur = 22 * scale;
          ctx.shadowOffsetY = 8 * scale;
          ctx.drawImage(cutout, bx + (slotW - cw1) / 2, by + (slotH - ch1) * 0.65, cw1, ch1);
          ctx.restore();

          const sx = bx + slotW + halfGap;
          const cr2 = Math.min(
            (slotW * 0.96) / secondaryCutout.width,
            (slotH * 0.96) / secondaryCutout.height
          );
          const cw2 = secondaryCutout.width * cr2 * Math.min(1.04, zoom);
          const ch2 = secondaryCutout.height * cr2 * Math.min(1.04, zoom);
          ctx.save();
          ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
          ctx.shadowBlur = 22 * scale;
          ctx.shadowOffsetY = 8 * scale;
          ctx.drawImage(
            secondaryCutout,
            sx + (slotW - cw2) / 2,
            by + (slotH - ch2) * 0.58,
            cw2,
            ch2
          );
          ctx.restore();
          return;
        }

        if (secondaryImg) {
          const halfGap = 14 * scale;
          const slotW = (bw - halfGap) / 2;
          const slotH = bh;

          const cr = Math.min((slotW * 0.92) / cutout.width, (slotH * 0.96) / cutout.height);
          const cw = cutout.width * cr * Math.min(1.04, zoom);
          const ch = cutout.height * cr * Math.min(1.04, zoom);
          ctx.save();
          ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
          ctx.shadowBlur = 22 * scale;
          ctx.shadowOffsetY = 8 * scale;
          ctx.drawImage(cutout, bx + (slotW - cw) / 2, by + (slotH - ch) / 2, cw, ch);
          ctx.restore();

          const sx = bx + slotW + halfGap;
          const sr = Math.min(slotW / secondaryImg.naturalWidth, slotH / secondaryImg.naturalHeight);
          const sw = secondaryImg.naturalWidth * sr * Math.min(1.04, zoom);
          const sh = secondaryImg.naturalHeight * sr * Math.min(1.04, zoom);
          const sy = by + (slotH - sh) / 2;
          const cardX = sx + (slotW - sw) / 2;
          ctx.save();
          ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
          ctx.shadowBlur = 20 * scale;
          drawRoundedRectPath(ctx, cardX, sy, sw, sh, radius);
          ctx.clip();
          ctx.drawImage(secondaryImg, cardX, sy, sw, sh);
          ctx.restore();
          return;
        }

        const cr = Math.min((bw * 0.92) / cutout.width, (bh * 0.98) / cutout.height);
        const dw = cutout.width * cr * Math.min(1.04, zoom);
        const dh = cutout.height * cr * Math.min(1.04, zoom);
        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.58)';
        ctx.shadowBlur = 26 * scale;
        ctx.shadowOffsetY = 10 * scale;
        ctx.drawImage(cutout, bx + (bw - dw) / 2, by + (bh - dh) / 2, dw, dh);
        ctx.restore();
        return;
      }

      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
      ctx.shadowBlur = 22 * scale;
      ctx.fillStyle = '#ffffff';
      drawRoundedRectPath(ctx, bx, by, bw, bh, radius);
      ctx.fill();
      ctx.restore();

      if (secondaryImg) {
        const halfGap = 10 * scale;
        const slotW = (bw - 24 * scale - halfGap) / 2;
        const slotH = bh - 20 * scale;
        [img, secondaryImg].forEach((slotImg, slotIdx) => {
          const sx = bx + 12 * scale + slotIdx * (slotW + halfGap);
          const sy = by + 10 * scale;
          const r = Math.min(slotW / slotImg.naturalWidth, slotH / slotImg.naturalHeight);
          const dw = slotImg.naturalWidth * r * Math.min(1.04, zoom);
          const dh = slotImg.naturalHeight * r * Math.min(1.04, zoom);
          ctx.drawImage(slotImg, sx + (slotW - dw) / 2, sy + (slotH - dh) / 2, dw, dh);
        });
        return;
      }

      const ratio = Math.min((bw - 16 * scale) / img.naturalWidth, (bh - 16 * scale) / img.naturalHeight);
      const dw = img.naturalWidth * ratio * Math.min(1.04, zoom);
      const dh = img.naturalHeight * ratio * Math.min(1.04, zoom);

      ctx.save();
      drawRoundedRectPath(ctx, bx, by, bw, bh, radius);
      ctx.clip();
      ctx.drawImage(img, bx + (bw - dw) / 2, by + (bh - dh) / 2, dw, dh);
      ctx.restore();
    };

    const drawStepCard = (
      stepItem: ProtocolStep,
      sx: number,
      sy: number,
      sw: number,
      sh: number,
      compact: boolean
    ) => {
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
      ctx.shadowBlur = 16 * scale;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
      drawRoundedRectPath(ctx, sx, sy, sw, sh, 12 * scale);
      ctx.fill();
      ctx.restore();

      const pad = (compact ? 12 : 16) * scale;
      ctx.save();
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';

      ctx.fillStyle = stepAccentColor;
      ctx.font = `800 ${Math.round((compact ? 11 : 12) * scale)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(stepItem.step, sx + pad, sy + pad);

      ctx.fillStyle = '#0f172a';
      ctx.font = `800 ${Math.round((compact ? 15 : 19) * scale)}px "Plus Jakarta Sans", sans-serif`;
      const titleLines = wrapTextLines(ctx, stepItem.title, sw - pad * 2);
      const titleLineH = (compact ? 18 : 23) * scale;
      const titleTop = sy + pad + (compact ? 18 : 20) * scale;
      titleLines.slice(0, 2).forEach((line, li) => {
        ctx.fillText(line, sx + pad, titleTop + li * titleLineH);
      });

      ctx.fillStyle = '#475569';
      ctx.font = `500 ${Math.round((compact ? 12 : 14) * scale)}px "DM Sans", sans-serif`;
      const detailTop = titleTop + Math.min(2, titleLines.length) * titleLineH + 4 * scale;
      const detailLines = wrapTextLines(ctx, stepItem.detail, sw - pad * 2);
      const detailLineH = (compact ? 15 : 18) * scale;
      detailLines.slice(0, compact ? 3 : 2).forEach((line, li) => {
        ctx.fillText(line, sx + pad, detailTop + li * detailLineH);
      });
      ctx.restore();
    };

    if (isPortrait) {
      const imgBoxH = zoneH * 0.54;
      const imgBoxW = secondaryImg
        ? zoneW
        : Math.min(zoneW, imgBoxH * Math.max(1.2, imgRatio));
      drawFramedImage(zoneX + (zoneW - imgBoxW) / 2, zoneY, imgBoxW, imgBoxH);

      if (steps.length > 0) {
        const cardsY = zoneY + imgBoxH + 16 * scale;
        const cardsH = zoneH - imgBoxH - 16 * scale;
        const gap = 12 * scale;
        const cardW = (zoneW - gap * (steps.length - 1)) / steps.length;
        steps.forEach((st, i) => {
          drawStepCard(st, zoneX + i * (cardW + gap), cardsY, cardW, cardsH, true);
        });
      }
    } else {
      const gap = 24 * scale;
      const imgBoxW = zoneW * 0.43;
      drawFramedImage(zoneX, zoneY, imgBoxW, zoneH);

      if (steps.length > 0) {
        const cardsX = zoneX + imgBoxW + gap;
        const cardsW = zoneW - imgBoxW - gap;
        const cardGap = 14 * scale;
        const cardH = (zoneH - cardGap * (steps.length - 1)) / steps.length;
        steps.forEach((st, i) => {
          drawStepCard(st, cardsX, zoneY + i * (cardH + cardGap), cardsW, cardH, steps.length > 2);
        });
      }
    }

    ctx.restore();
    return;
  }

  if (scene.fitMode === 'contain-card') {
    // Rich dark blurred/dimmed backdrop + framed whole graphic above the text scrim
    let bgW: number;
    let bgH: number;
    if (imgRatio > canvasRatio) {
      bgH = canvasH;
      bgW = bgH * imgRatio;
    } else {
      bgW = canvasW;
      bgH = bgW / imgRatio;
    }
    ctx.save();
    ctx.filter = 'blur(18px) brightness(0.45)';
    ctx.drawImage(
      img,
      (canvasW - bgW * 1.08) / 2,
      (canvasH - bgH * 1.08) / 2,
      bgW * 1.08,
      bgH * 1.08
    );
    ctx.restore();

    const maxCardH = canvasH * 0.56;
    const maxCardW = canvasW * 0.86;
    let cardW = maxCardH * imgRatio;
    let cardH = maxCardH;
    if (cardW > maxCardW) {
      cardW = maxCardW;
      cardH = cardW / imgRatio;
    }
    cardW *= zoom;
    cardH *= zoom;

    const cardX = (canvasW - cardW) / 2;
    const cardY = canvasH * 0.13;
    const radius = Math.min(canvasW, canvasH) * 0.022;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 24;
    ctx.fillStyle = '#ffffff';
    drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, radius);
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, radius);
    ctx.clip();
    ctx.drawImage(img, cardX, cardY, cardW, cardH);
    ctx.restore();

    ctx.restore();
    return;
  }

  let baseW: number;
  let baseH: number;
  if (imgRatio > canvasRatio) {
    baseH = canvasH;
    baseW = baseH * imgRatio;
  } else {
    baseW = canvasW;
    baseH = baseW / imgRatio;
  }

  const drawW = baseW * zoom;
  const drawH = baseH * zoom;
  const excessW = drawW - canvasW;
  const excessH = drawH - canvasH;
  const drawX = -excessW * panX;
  const drawY = -excessH * panY;

  ctx.drawImage(img, drawX, drawY, drawW, drawH);
  ctx.restore();
}

function getSupportedRecorderMimeType(): { mimeType: string; ext: 'mp4' | 'webm' } {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: 'video/webm', ext: 'webm' };
  }
  const candidates: Array<{ mimeType: string; ext: 'mp4' | 'webm' }> = [
    { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp9', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8', ext: 'webm' },
    { mimeType: 'video/webm', ext: 'webm' },
    { mimeType: 'video/mp4;codecs=avc1', ext: 'mp4' },
    { mimeType: 'video/mp4', ext: 'mp4' },
  ];
  for (const candidate of candidates) {
    if (MediaRecorder.isTypeSupported(candidate.mimeType)) {
      return candidate;
    }
  }
  return { mimeType: '', ext: 'webm' };
}

const ALL_PRODUCT_IDS: BuiltinPromoProductId[] = [
  'spray',
  'pulmonar',
  'gel',
  'keratex',
  'johnyboy',
  'fungiderm',
  'inhalador',
];

function buildInitialVoiceScripts(): Partial<Record<VoiceCacheKey, string>> {
  const map: Partial<Record<VoiceCacheKey, string>> = {};
  ALL_PRODUCT_IDS.forEach((id) => {
    map[`${id}-corto`] = DEFAULT_VOICE_SCRIPTS[id];
    map[`${id}-informativo`] = EXPLANATORY_PRODUCT_DATA[id].voiceScript;
  });
  return map;
}

function buildInitialCtaMap(): Partial<Record<VoiceCacheKey, CtaCopyState>> {
  const map: Partial<Record<VoiceCacheKey, CtaCopyState>> = {};
  ALL_PRODUCT_IDS.forEach((id) => {
    map[`${id}-corto`] = PRODUCT_CONFIGS[id].defaultCta;
    const exp = EXPLANATORY_PRODUCT_DATA[id];
    map[`${id}-informativo`] = {
      headline: exp.ctaHeadline,
      subtext: exp.ctaSubtext,
      buttonText: exp.ctaButtonText,
    };
  });
  return map;
}

function buildInitialPricingMap(
  targetProduct?: PromoProductId,
  overridePrices?: string[]
): Partial<Record<PromoProductId, PresentationPriceItem[]>> {
  const map: Partial<Record<PromoProductId, PresentationPriceItem[]>> = {};
  ALL_PRODUCT_IDS.forEach((id) => {
    const baseItems = EXPLANATORY_PRODUCT_DATA[id].defaultPricing.map((item, idx) => {
      if (targetProduct === id && overridePrices && overridePrices[idx]?.trim()) {
        return { ...item, price: overridePrices[idx].trim() };
      }
      return { ...item };
    });
    map[id] = baseItems;
  });
  return map;
}

function buildInitialOrderInfoMap(
  targetProduct?: PromoProductId,
  overrideWhatsapp?: string
): Partial<Record<PromoProductId, ProductOrderInfo>> {
  const map: Partial<Record<PromoProductId, ProductOrderInfo>> = {};
  ALL_PRODUCT_IDS.forEach((id) => {
    const def = EXPLANATORY_PRODUCT_DATA[id].defaultOrderInfo;
    map[id] = {
      ...def,
      whatsapp:
        targetProduct === id && overrideWhatsapp?.trim() ? overrideWhatsapp.trim() : def.whatsapp,
    };
  });
  return map;
}

interface CustomPromoEntry {
  templateId: string;
  productId: `custom:${string}`;
  item: CustomPromoProductInput;
  shortConfig: PromoProductConfig;
  explanatoryData: ExplanatoryProductData;
  shortScript: string;
}

export function PromoVideoStudio({
  initialProductId,
  initialClipMode,
  isCustomerView = false,
  onEnterCustomerPreview,
  onExitCustomerView,
  initialWhatsapp,
  initialPrices,
  customProducts = [],
  requestedProductSelection = null,
  onOpenInTemplates,
}: PromoVideoStudioProps = {}) {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [productId, setProductId] = useState<PromoProductId>(initialProductId ?? 'gel');
  const [clipMode, setClipMode] = useState<VideoClipMode>(initialClipMode ?? 'corto');
  const [aspectMode, setAspectMode] = useState<VideoAspectMode>('16:9');
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  // Music controls
  const [musicPreset, setMusicPreset] = useState<MusicPresetId>('corporativo');
  const [lastActivePreset, setLastActivePreset] =
    useState<Exclude<MusicPresetId, 'none'>>('corporativo');
  const [musicVolume, setMusicVolume] = useState<number>(0.6);
  const [customMusicBuffer, setCustomMusicBuffer] = useState<AudioBuffer | null>(null);
  const [customMusicMeta, setCustomMusicMeta] = useState<{
    name: string;
    durationSec: number;
  } | null>(null);
  const [customMusicError, setCustomMusicError] = useState<string | null>(null);

  // Commercial voiceover controls
  const [useVoice, setUseVoice] = useState<boolean>(true);
  const [voiceId, setVoiceId] = useState<VoiceOptionId>('Kore');
  const [voiceScripts, setVoiceScripts] =
    useState<Partial<Record<VoiceCacheKey, string>>>(buildInitialVoiceScripts);
  const [voiceBuffers, setVoiceBuffers] = useState<Partial<Record<VoiceCacheKey, AudioBuffer>>>({});
  const [voiceSourceLabel, setVoiceSourceLabel] = useState<Partial<Record<VoiceCacheKey, string>>>(
    {}
  );
  const [isGeneratingVoice, setIsGeneratingVoice] = useState<boolean>(false);
  const [isAuditioningVoice, setIsAuditioningVoice] = useState<boolean>(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const [ctaByProduct, setCtaByProduct] =
    useState<Partial<Record<VoiceCacheKey, CtaCopyState>>>(buildInitialCtaMap);

  const [pricingByProduct, setPricingByProduct] = useState<
    Partial<Record<PromoProductId, PresentationPriceItem[]>>
  >(() => buildInitialPricingMap(initialProductId, initialPrices));

  const [orderInfoByProduct, setOrderInfoByProduct] = useState<
    Partial<Record<PromoProductId, ProductOrderInfo>>
  >(() => buildInitialOrderInfoMap(initialProductId, initialWhatsapp));

  const [linkCopied, setLinkCopied] = useState<boolean>(false);

  const [variantByProduct, setVariantByProduct] = useState<
    Partial<Record<PromoProductId, number>>
  >({
    spray: 0,
    gel: 0,
    keratex: 0,
    johnyboy: 0,
    fungiderm: 0,
    inhalador: 0,
    pulmonar: 0,
  });

  const [assetsReady, setAssetsReady] = useState<boolean>(false);
  const [customAssetsVersion, setCustomAssetsVersion] = useState<number>(0);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<number>(0);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const assetsRef = useRef<LoadedAssets>({});
  const customAssetsRef = useRef<
    Record<
      string,
      {
        productSrc: string | null;
        labelSrc: string | null;
        customProduct?: HTMLImageElement;
        customLabel?: HTMLImageElement;
      }
    >
  >({});
  const playTimeRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const pendingAutoPlayRef = useRef<boolean>(false);
  const exportAbortRef = useRef<boolean>(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const stopAudioRef = useRef<(() => void) | null>(null);
  const auditionCtxRef = useRef<AudioContext | null>(null);
  const auditionSrcRef = useRef<AudioBufferSourceNode | null>(null);
  const musicFileInputRef = useRef<HTMLInputElement | null>(null);
  const voiceFileInputRef = useRef<HTMLInputElement | null>(null);

  const customProductEntries = useMemo<CustomPromoEntry[]>(() => {
    return customProducts.map((item) => ({
      templateId: item.id,
      productId: toCustomPromoProductId(item.id),
      item,
      shortConfig: buildCustomPromoConfig(item),
      explanatoryData: buildCustomExplanatoryData(item),
      shortScript: buildCustomShortVoiceScript(item),
    }));
  }, [customProducts]);

  const customEntryMap = useMemo(() => {
    const map = new Map<string, CustomPromoEntry>();
    customProductEntries.forEach((entry) => map.set(entry.productId, entry));
    return map;
  }, [customProductEntries]);

  useEffect(() => {
    let active = true;
    const validIds = new Set(customProducts.map((item) => item.id));
    Object.keys(customAssetsRef.current).forEach((tplId) => {
      if (!validIds.has(tplId)) {
        delete customAssetsRef.current[tplId];
      }
    });

    async function loadCustomAssets() {
      let didUpdate = false;
      await Promise.all(
        customProducts.map(async (item) => {
          const prev = customAssetsRef.current[item.id];
          const prodSrc = item.productSrc || null;
          const lblSrc = item.labelSrc || item.thumbDataUrl || null;
          const nextEntry = {
            productSrc: prodSrc,
            labelSrc: lblSrc,
            customProduct: prev?.productSrc === prodSrc ? prev?.customProduct : undefined,
            customLabel: prev?.labelSrc === lblSrc ? prev?.customLabel : undefined,
          };

          const tasks: Promise<void>[] = [];
          if (prodSrc && !nextEntry.customProduct) {
            tasks.push(
              loadImage(prodSrc)
                .then((img) => {
                  nextEntry.customProduct = img;
                  didUpdate = true;
                })
                .catch(() => {})
            );
          }
          if (lblSrc && !nextEntry.customLabel) {
            tasks.push(
              loadImage(lblSrc)
                .then((img) => {
                  nextEntry.customLabel = img;
                  didUpdate = true;
                })
                .catch(() => {})
            );
          }
          if (tasks.length > 0) {
            await Promise.all(tasks);
          }
          if (active) {
            customAssetsRef.current[item.id] = nextEntry;
          }
        })
      );
      if (active && didUpdate) {
        setCustomAssetsVersion((v) => v + 1);
      }
    }

    if (customProducts.length > 0) {
      loadCustomAssets();
    }
    return () => {
      active = false;
    };
  }, [customProducts]);

  useEffect(() => {
    if (!requestedProductSelection) return;
    if (
      isCustomPromoProductId(requestedProductSelection.productId) &&
      !customEntryMap.has(requestedProductSelection.productId)
    ) {
      return;
    }
    if (isExporting) return;
    setIsPlaying(false);
    playTimeRef.current = 0;
    setCurrentTime(0);
    setExportSuccess(null);
    setExportError(null);
    setVoiceError(null);
    setLinkCopied(false);
    setProductId(requestedProductSelection.productId);
  }, [customEntryMap, isExporting, requestedProductSelection]);

  useEffect(() => {
    if (isCustomPromoProductId(productId) && !customEntryMap.has(productId)) {
      setProductId('gel');
    }
  }, [customEntryMap, productId]);

  const activeCustomEntry = isCustomPromoProductId(productId)
    ? customEntryMap.get(productId) ?? null
    : null;
  const effectiveBuiltinId: BuiltinPromoProductId = isCustomPromoProductId(productId)
    ? 'gel'
    : productId;

  const voiceCacheKey: VoiceCacheKey = `${productId}-${clipMode}`;
  const baseShortConfig = activeCustomEntry
    ? activeCustomEntry.shortConfig
    : PRODUCT_CONFIGS[effectiveBuiltinId];
  const productConfig = useMemo(() => {
    if (clipMode === 'informativo') {
      return buildExplanatoryVideoConfig(
        productId,
        baseShortConfig,
        activeCustomEntry?.explanatoryData
      );
    }
    return baseShortConfig;
  }, [activeCustomEntry, baseShortConfig, clipMode, productId]);

  const activePricing =
    pricingByProduct[productId] ??
    activeCustomEntry?.explanatoryData.defaultPricing ??
    EXPLANATORY_PRODUCT_DATA[effectiveBuiltinId].defaultPricing;
  const activeOrderInfo =
    orderInfoByProduct[productId] ??
    activeCustomEntry?.explanatoryData.defaultOrderInfo ??
    EXPLANATORY_PRODUCT_DATA[effectiveBuiltinId].defaultOrderInfo;
  const variantIndex = clipMode === 'informativo' ? 0 : (variantByProduct[productId] ?? 0);

  const activeVariant = useMemo(() => {
    const resolved = buildVideoVariantForProduct(productId, productConfig, variantIndex);
    if (clipMode !== 'informativo') return resolved;
    return {
      ...resolved,
      scenes: resolved.scenes.map((sc) => {
        if (sc.fitMode === 'pricing-grid') {
          return { ...sc, pricingItems: activePricing };
        }
        if (sc.id === 'cta' && sc.fitMode === 'protocol-split') {
          return { ...sc, protocolSteps: buildPurchaseProtocolSteps(activeOrderInfo) };
        }
        return sc;
      }),
    };
  }, [activeOrderInfo, activePricing, clipMode, productConfig, productId, variantIndex]);

  const activeCta =
    ctaByProduct[voiceCacheKey] ??
    (clipMode === 'informativo'
      ? {
          headline:
            activeCustomEntry?.explanatoryData.ctaHeadline ??
            EXPLANATORY_PRODUCT_DATA[effectiveBuiltinId].ctaHeadline,
          subtext:
            activeCustomEntry?.explanatoryData.ctaSubtext ??
            EXPLANATORY_PRODUCT_DATA[effectiveBuiltinId].ctaSubtext,
          buttonText:
            activeCustomEntry?.explanatoryData.ctaButtonText ??
            EXPLANATORY_PRODUCT_DATA[effectiveBuiltinId].ctaButtonText,
        }
      : baseShortConfig.defaultCta);
  const activeVoiceBuffer = voiceBuffers[voiceCacheKey] ?? null;
  const activeVoiceLabel = voiceSourceLabel[voiceCacheKey] ?? null;
  const activeVoiceScript =
    voiceScripts[voiceCacheKey] ??
    (clipMode === 'informativo'
      ? activeCustomEntry?.explanatoryData.voiceScript ??
        EXPLANATORY_PRODUCT_DATA[effectiveBuiltinId].voiceScript
      : activeCustomEntry?.shortScript ?? DEFAULT_VOICE_SCRIPTS[effectiveBuiltinId]);
  const baseClipDurationSec =
    clipMode === 'informativo' ? EXPLANATORY_DURATION_SEC : BASE_DURATION_SEC;

  const effectiveDurationSec = useMemo(() => {
    if (useVoice && activeVoiceBuffer) {
      return Math.max(
        baseClipDurationSec,
        Math.min(40, Math.ceil((activeVoiceBuffer.duration + 0.8) * 10) / 10)
      );
    }
    return baseClipDurationSec;
  }, [activeVoiceBuffer, baseClipDurationSec, useVoice]);

  const customerShareUrl = useMemo(
    () => buildCustomerVideoShareUrl(productId, activePricing, activeOrderInfo),
    [activeOrderInfo, activePricing, productId]
  );

  const whatsappOrderHref = useMemo(
    () => buildWhatsAppOrderLink(activeOrderInfo.whatsapp, baseShortConfig.label, activePricing),
    [activeOrderInfo.whatsapp, activePricing, baseShortConfig.label]
  );

  useEffect(() => {
    let active = true;
    async function initAssets() {
      try {
        const [
          sprayBottle,
          botanical,
          elderly,
          athlete,
          family,
          jar90,
          jar180,
          jar300,
          jar700,
          keratexLineup,
          keratexTarro,
          keratexGotero,
          keratexTubo,
          keratexPkgTarro,
          keratexPkgGotero,
          keratexPkgTubo,
          johnyBoyBanner,
          johnyBoyJar,
          johnyBoyWoman,
          johnyBoyMan,
          fungidermLabel,
          fungidermPomada,
          fungidermTalco,
          fungidermSpray,
          fungidermSulfato,
          inhalerTube,
          pulmonarTubo5,
          pulmonarAmbar50,
          pulmonarAmbar100,
          pulmonarAbierto,
          logoImg,
        ] = await Promise.all([
          loadImage(IMAGE_SOURCES.sprayBottle),
          loadImage(IMAGE_SOURCES.botanical),
          loadImage(IMAGE_SOURCES.elderly),
          loadImage(IMAGE_SOURCES.athlete),
          loadImage(IMAGE_SOURCES.family),
          loadImage(IMAGE_SOURCES.jar90),
          loadImage(IMAGE_SOURCES.jar180),
          loadImage(IMAGE_SOURCES.jar300),
          loadImage(IMAGE_SOURCES.jar700),
          loadImage(IMAGE_SOURCES.keratexLineup),
          loadImage(IMAGE_SOURCES.keratexTarro),
          loadImage(IMAGE_SOURCES.keratexGotero),
          loadImage(IMAGE_SOURCES.keratexTubo),
          loadImage(IMAGE_SOURCES.keratexPkgTarro),
          loadImage(IMAGE_SOURCES.keratexPkgGotero),
          loadImage(IMAGE_SOURCES.keratexPkgTubo),
          loadImage(IMAGE_SOURCES.johnyBoyBanner),
          loadImage(IMAGE_SOURCES.johnyBoyJar),
          loadImage(IMAGE_SOURCES.johnyBoyWoman),
          loadImage(IMAGE_SOURCES.johnyBoyMan),
          loadImage(IMAGE_SOURCES.fungidermLabel),
          loadImage(IMAGE_SOURCES.fungidermPomada),
          loadImage(IMAGE_SOURCES.fungidermTalco),
          loadImage(IMAGE_SOURCES.fungidermSpray),
          loadImage(IMAGE_SOURCES.fungidermSulfato),
          loadImage(IMAGE_SOURCES.inhalerTube),
          loadImage(IMAGE_SOURCES.pulmonarTubo5),
          loadImage(IMAGE_SOURCES.pulmonarAmbar50),
          loadImage(IMAGE_SOURCES.pulmonarAmbar100),
          loadImage(IMAGE_SOURCES.pulmonarAbierto),
          loadImage(COMPANY_LOGO_SRC),
        ]);

        if (!active) return;
        assetsRef.current = {
          sprayBottle,
          sprayCutout: buildCutoutProductCanvas(sprayBottle),
          botanical,
          elderly,
          athlete,
          family,
          jar90,
          jar180,
          jar300,
          jar700,
          keratexLineup,
          keratexTarro,
          keratexGotero,
          keratexTubo,
          keratexPkgTarro,
          keratexPkgGotero,
          keratexPkgTubo,
          johnyBoyBanner,
          johnyBoyJar,
          johnyBoyWoman,
          johnyBoyMan,
          fungidermLabel,
          fungidermPomada,
          fungidermTalco,
          fungidermSpray,
          fungidermSulfato,
          inhalerTube,
          inhalerCutout: buildCutoutProductCanvas(inhalerTube),
          pulmonarTubo5,
          pulmonarAmbar50,
          pulmonarAmbar100,
          pulmonarAbierto,
          pulmonarTubo5Cutout: buildCutoutProductCanvas(pulmonarTubo5),
          pulmonarAmbar50Cutout: buildCutoutProductCanvas(pulmonarAmbar50),
          pulmonarAmbar100Cutout: buildCutoutProductCanvas(pulmonarAmbar100),
          logoCanvas: buildTransparentLogoCanvas(logoImg),
        };
        setAssetsReady(true);
      } catch {
        if (active) setAssetsReady(true);
      }
    }
    initAssets();
    return () => {
      active = false;
    };
  }, []);

  const drawFrame = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      width: number,
      height: number,
      timeSec: number,
      mode: VideoAspectMode,
      totalSec: number = BASE_DURATION_SEC
    ) => {
      const customTemplateId = fromCustomPromoProductId(productId);
      const customLoaded = customTemplateId
        ? customAssetsRef.current[customTemplateId]
        : undefined;
      const assets: LoadedAssets = customLoaded
        ? {
            ...assetsRef.current,
            customProduct: customLoaded.customProduct ?? customLoaded.customLabel,
            customLabel: customLoaded.customLabel ?? customLoaded.customProduct,
          }
        : assetsRef.current;
      const baseCfg = productConfig;
      const cfg = {
        ...baseCfg,
        accentColor: activeVariant.palette.accentColor,
        accentTextColor: activeVariant.palette.accentTextColor,
        dotColor: activeVariant.palette.dotColor,
        scrimTopRgb: activeVariant.palette.scrimTopRgb,
        scrimBottomRgb: activeVariant.palette.scrimBottomRgb,
        bgHex: activeVariant.palette.bgHex,
        scenes: activeVariant.scenes,
        defaultCta: activeVariant.cta,
      };
      const cta = activeCta;
      const scenes = cfg.scenes;
      const visualStyle: VideoStylePreset = activeVariant.visualStyle;
      const transitionMode: VideoTransitionMode = activeVariant.transitionMode;
      const t = Math.max(0, Math.min(totalSec, timeSec));

      ctx.fillStyle = cfg.bgHex;
      ctx.fillRect(0, 0, width, height);

      let sceneIdx = scenes.findIndex((s, idx) =>
        idx === scenes.length - 1 ? t >= s.startSec : t >= s.startSec && t < s.endSec
      );
      if (sceneIdx === -1) sceneIdx = scenes.length - 1;
      const scene = scenes[sceneIdx];
      const prevScene = sceneIdx > 0 ? scenes[sceneIdx - 1] : null;
      const sceneElapsed = t - scene.startSec;
      const sceneEndSec =
        sceneIdx === scenes.length - 1 ? Math.max(scene.endSec, totalSec) : scene.endSec;
      const sceneDuration = Math.max(0.1, sceneEndSec - scene.startSec);
      const sceneProgress = Math.max(0, Math.min(1, sceneElapsed / sceneDuration));
      const stepColor = activeVariant.palette.stepColor;

      const inTransition = Boolean(prevScene && sceneElapsed < CROSSFADE_SEC);
      const transProgress = inTransition ? Math.max(0, Math.min(1, sceneElapsed / CROSSFADE_SEC)) : 1;
      const easeTrans = easeInOutSine(transProgress);

      if (prevScene && inTransition) {
        const prevImg = assets[prevScene.imageKey];
        if (prevImg) {
          ctx.save();
          if (transitionMode === 'slide-left') {
            ctx.translate(-width * 0.16 * easeTrans, 0);
          } else if (transitionMode === 'zoom-burst') {
            const pScale = 1 + 0.06 * easeTrans;
            ctx.translate(width / 2, height / 2);
            ctx.scale(pScale, pScale);
            ctx.translate(-width / 2, -height / 2);
          }
          drawSceneVisual(
            ctx,
            prevImg,
            width,
            height,
            prevScene,
            prevScene.zoomTo,
            prevScene.panXTo,
            prevScene.panYTo,
            1,
            assets,
            stepColor
          );
          ctx.restore();
        }
      }

      const currImg = assets[scene.imageKey];
      if (currImg) {
        const easedMotion = easeInOutSine(sceneProgress);
        const baseZoom = scene.zoomFrom + (scene.zoomTo - scene.zoomFrom) * easedMotion;
        const zoom =
          inTransition && transitionMode === 'zoom-burst'
            ? baseZoom * (1.1 - 0.1 * easeOutCubic(transProgress))
            : baseZoom;
        const panX = scene.panXFrom + (scene.panXTo - scene.panXFrom) * easedMotion;
        const panY = scene.panYFrom + (scene.panYTo - scene.panYFrom) * easedMotion;

        ctx.save();
        let drawAlpha = 1;
        if (inTransition) {
          if (transitionMode === 'crossfade' || transitionMode === 'zoom-burst') {
            drawAlpha = easeTrans;
          } else if (transitionMode === 'slide-left') {
            ctx.translate(width * (1 - easeOutCubic(transProgress)), 0);
          } else if (transitionMode === 'curtain-wipe') {
            ctx.beginPath();
            ctx.rect(0, 0, width * easeTrans, height);
            ctx.clip();
          }
        }
        drawSceneVisual(
          ctx,
          currImg,
          width,
          height,
          scene,
          zoom,
          panX,
          panY,
          drawAlpha,
          assets,
          stepColor
        );
        ctx.restore();

        if (inTransition && transitionMode === 'curtain-wipe') {
          ctx.save();
          ctx.fillStyle = cfg.accentColor;
          ctx.globalAlpha = 0.85 * (1 - transProgress * 0.4);
          ctx.fillRect(width * easeTrans - 2, 0, 4, height);
          ctx.restore();
        }
      }

      // Scrims for legibility (>= 4.5:1 text contrast)
      const topScrim = ctx.createLinearGradient(0, 0, 0, height * 0.28);
      topScrim.addColorStop(0, `rgba(${cfg.scrimTopRgb}, 0.76)`);
      topScrim.addColorStop(1, `rgba(${cfg.scrimTopRgb}, 0)`);
      ctx.fillStyle = topScrim;
      ctx.fillRect(0, 0, width, height * 0.28);

      const bottomScrimStart =
        scene.id === 'cta'
          ? scene.fitMode === 'protocol-split'
            ? height * 0.48
            : height * 0.14
          : scene.fitMode === 'contain-card' ||
              scene.fitMode === 'cutout-hero' ||
              scene.fitMode === 'cutout-trio' ||
              scene.fitMode === 'pricing-grid'
            ? height * 0.46
            : height * 0.36;
      const bottomScrim = ctx.createLinearGradient(0, bottomScrimStart, 0, height);
      bottomScrim.addColorStop(0, `rgba(${cfg.scrimBottomRgb}, 0)`);
      bottomScrim.addColorStop(0.42, `rgba(${cfg.scrimBottomRgb}, 0.84)`);
      bottomScrim.addColorStop(1, `rgba(${cfg.scrimBottomRgb}, 0.96)`);
      ctx.fillStyle = bottomScrim;
      ctx.fillRect(0, bottomScrimStart, width, height - bottomScrimStart);

      const scaleFactor = Math.min(width, height) / 720;

      // Optional style-specific framing accents
      const letterboxH = visualStyle === 'cinematic-split' ? height * 0.032 : 0;
      if (visualStyle === 'cinematic-split') {
        ctx.fillStyle = '#020617';
        ctx.fillRect(0, 0, width, letterboxH);
        ctx.fillRect(0, height - letterboxH, width, letterboxH);
        ctx.fillStyle = cfg.accentColor;
        ctx.fillRect(0, letterboxH, width, Math.max(1.5, 2 * scaleFactor));
        ctx.fillRect(0, height - letterboxH - 2 * scaleFactor, width, Math.max(1.5, 2 * scaleFactor));
      } else if (visualStyle === 'impact-kinetic') {
        ctx.save();
        ctx.globalAlpha = 0.16;
        ctx.fillStyle = cfg.accentColor;
        ctx.beginPath();
        ctx.moveTo(width * 0.62, height);
        ctx.lineTo(width, height * 0.45);
        ctx.lineTo(width, height);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      const padX = mode === '9:16' ? width * 0.065 : width * 0.05;
      const padY = (mode === '9:16' ? height * 0.045 : height * 0.055) + letterboxH * 0.72;

      // Top-left brand bar (dynamically measured)
      ctx.save();
      ctx.globalAlpha = 0.96;
      const brandBarH = 44 * scaleFactor;
      const brandMainFont = `800 ${Math.round(18 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
      const brandSubFont = `700 ${Math.round(12 * scaleFactor)}px "DM Sans", sans-serif`;
      ctx.font = brandMainFont;
      const mainBrandW = ctx.measureText(cfg.brandPrimary).width;
      ctx.font = brandSubFont;
      const subBrandW = ctx.measureText(cfg.brandSecondary).width;
      const innerGap = 14 * scaleFactor;
      const sidePad = 16 * scaleFactor;
      const brandBarW = sidePad * 2 + mainBrandW + innerGap + subBrandW;

      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      drawRoundedRectPath(ctx, padX, padY, brandBarW, brandBarH, 10 * scaleFactor);
      ctx.fill();

      ctx.textBaseline = 'middle';
      ctx.fillStyle = cfg.brandPrimaryColor;
      ctx.font = brandMainFont;
      ctx.fillText(cfg.brandPrimary, padX + sidePad, padY + brandBarH / 2 + 1);

      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(
        padX + sidePad + mainBrandW + innerGap / 2,
        padY + 11 * scaleFactor,
        Math.max(1, 1.5 * scaleFactor),
        brandBarH - 22 * scaleFactor
      );

      ctx.fillStyle = cfg.brandSecondaryColor;
      ctx.font = brandSubFont;
      ctx.fillText(
        cfg.brandSecondary,
        padX + sidePad + mainBrandW + innerGap,
        padY + brandBarH / 2 + 1
      );

      // Official VJ.Lab transparent logo at top-right over soft white card
      if (assets.logoCanvas && assets.logoCanvas.width > 0) {
        const logoH = 54 * scaleFactor;
        const logoW = (assets.logoCanvas.width / assets.logoCanvas.height) * logoH;
        const cardW = logoW + 22 * scaleFactor;
        const cardH = logoH + 14 * scaleFactor;
        const cardX = width - padX - cardW;
        const cardY = padY - 4 * scaleFactor;

        ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
        drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, 10 * scaleFactor);
        ctx.fill();
        ctx.drawImage(
          assets.logoCanvas,
          cardX + 11 * scaleFactor,
          cardY + 7 * scaleFactor,
          logoW,
          logoH
        );
      }
      ctx.restore();

      // Animated typography block
      const textAnim = easeOutCubic(Math.min(1, sceneElapsed / 0.55));
      const slideOffset =
        visualStyle === 'impact-kinetic' ? (1 - textAnim) * 14 * scaleFactor : (1 - textAnim) * 28 * scaleFactor;
      const slideX = visualStyle === 'impact-kinetic' ? -(1 - textAnim) * 38 * scaleFactor : 0;
      const textAlpha = Math.min(1, sceneElapsed / 0.35);

      ctx.save();
      ctx.globalAlpha = textAlpha;

      const resolvedTitle = scene.id === 'cta' ? cta.headline.trim() || scene.title : scene.title;
      const resolvedSubtitle =
        scene.id === 'cta' ? cta.subtext.trim() || scene.subtitle : scene.subtitle;

      const innerGlassPad = visualStyle === 'minimal-glass' ? 18 * scaleFactor : 0;
      const stripeIndent = visualStyle === 'cinematic-split' ? 16 * scaleFactor : 0;
      const textOriginX = padX + innerGlassPad + stripeIndent + slideX;
      const contentMaxW = width - padX * 2 - innerGlassPad * 2 - stripeIndent;
      const titleFontSize = Math.round(
        (mode === '9:16' ? 38 : mode === '1:1' ? 42 : 42) * scaleFactor
      );
      const subFontSize = Math.round(
        (mode === '9:16' ? 20 : mode === '1:1' ? 22 : 21) * scaleFactor
      );

      ctx.font = `800 ${titleFontSize}px "Plus Jakarta Sans", sans-serif`;
      const titleLines = wrapTextLines(ctx, resolvedTitle, contentMaxW);

      ctx.font = `500 ${subFontSize}px "DM Sans", sans-serif`;
      const subLines = wrapTextLines(ctx, resolvedSubtitle, contentMaxW * 0.92);

      const hasCofepLegend = productId === 'spray' || productId === 'gel';
      const isExplanatoryCta = clipMode === 'informativo' && scene.id === 'cta';
      const bottomBarReserve =
        (isExplanatoryCta
          ? mode === '9:16'
            ? 148
            : 112
          : scene.id === 'cta'
            ? (mode === '9:16' ? 250 : 178) + (clipMode === 'corto' ? 20 : 0)
            : 74) *
          scaleFactor +
        letterboxH * 0.65 +
        (hasCofepLegend ? 22 * scaleFactor : 0);

      const subLineH = subFontSize * 1.38;
      const titleLineH = titleFontSize * 1.12;
      const blockBottomY = height - padY - bottomBarReserve;
      const subStartY = blockBottomY - subLines.length * subLineH;
      const titleStartY = subStartY - 14 * scaleFactor - titleLines.length * titleLineH;
      const tagY = titleStartY - 36 * scaleFactor;

      if (visualStyle === 'minimal-glass') {
        const glassTop = tagY + slideOffset - 16 * scaleFactor;
        const glassBottom = blockBottomY + slideOffset + 12 * scaleFactor;
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.strokeStyle = cfg.accentColor;
        ctx.lineWidth = Math.max(1, 1.5 * scaleFactor);
        drawRoundedRectPath(
          ctx,
          padX,
          glassTop,
          width - padX * 2,
          glassBottom - glassTop,
          14 * scaleFactor
        );
        ctx.fill();
        ctx.globalAlpha = textAlpha * 0.55;
        ctx.stroke();
        ctx.restore();
      } else if (visualStyle === 'cinematic-split') {
        ctx.fillStyle = cfg.accentColor;
        drawRoundedRectPath(
          ctx,
          padX,
          titleStartY + slideOffset + 4 * scaleFactor,
          5 * scaleFactor,
          blockBottomY - titleStartY - 8 * scaleFactor,
          3 * scaleFactor
        );
        ctx.fill();
      }

      // Scene eyebrow tag
      ctx.font = `700 ${Math.round(14 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
      const tagWidth = ctx.measureText(scene.tag).width + 26 * scaleFactor;
      const tagHeight = 28 * scaleFactor;
      ctx.fillStyle = cfg.accentColor;
      drawRoundedRectPath(
        ctx,
        textOriginX,
        tagY + slideOffset,
        tagWidth,
        tagHeight,
        visualStyle === 'impact-kinetic' ? 4 * scaleFactor : 6 * scaleFactor
      );
      ctx.fill();

      ctx.fillStyle = cfg.accentTextColor;
      ctx.textBaseline = 'middle';
      ctx.fillText(scene.tag, textOriginX + 13 * scaleFactor, tagY + slideOffset + tagHeight / 2 + 1);

      // Headline
      ctx.font = `800 ${titleFontSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.textBaseline = 'top';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 12 * scaleFactor;
      ctx.fillStyle = '#ffffff';
      titleLines.forEach((line, i) => {
        ctx.fillText(line, textOriginX, titleStartY + slideOffset + i * titleLineH);
      });

      // Subtitle
      ctx.font = `500 ${subFontSize}px "DM Sans", sans-serif`;
      ctx.fillStyle = 'rgba(241, 245, 249, 0.94)';
      subLines.forEach((line, i) => {
        ctx.fillText(line, textOriginX, subStartY + slideOffset + i * subLineH);
      });
      ctx.shadowBlur = 0;

      // Bottom strip: CTA Scene vs Regular Virtue Chips
      if (scene.id === 'cta') {
        const ctaBtnText = cta.buttonText.trim() || cfg.defaultCta.buttonText;
        ctx.font = `800 ${Math.round(20 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
        const btnW = Math.max(
          215 * scaleFactor,
          ctx.measureText(ctaBtnText).width + 54 * scaleFactor
        );
        const btnH = 54 * scaleFactor;

        if (clipMode === 'informativo') {
          const waLabel = `WhatsApp: ${activeOrderInfo.whatsapp.trim() || '55 1234 5678'}`;
          const rowY = blockBottomY + 20 * scaleFactor + slideOffset;
          if (mode === '9:16') {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
            ctx.lineWidth = Math.max(1, 1.5 * scaleFactor);
            drawRoundedRectPath(ctx, padX, rowY, contentMaxW, 38 * scaleFactor, 9 * scaleFactor);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#f8fafc';
            ctx.font = `700 ${Math.round(14 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(waLabel, padX + contentMaxW / 2, rowY + 19 * scaleFactor);

            const btnY = rowY + 48 * scaleFactor;
            ctx.fillStyle = cfg.accentColor;
            drawRoundedRectPath(ctx, padX, btnY, contentMaxW, btnH, 12 * scaleFactor);
            ctx.fill();
            ctx.fillStyle = cfg.accentTextColor;
            ctx.font = `800 ${Math.round(21 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
            ctx.fillText(ctaBtnText, padX + contentMaxW / 2, btnY + btnH / 2 + 1);
            ctx.textAlign = 'left';
          } else {
            ctx.font = `700 ${Math.round(15 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
            const waW = Math.min(contentMaxW - btnW - 20 * scaleFactor, ctx.measureText(waLabel).width + 44 * scaleFactor);
            const pillH = 44 * scaleFactor;
            const pillY = rowY + (btnH - pillH) / 2;
            ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
            ctx.lineWidth = Math.max(1, 1.5 * scaleFactor);
            drawRoundedRectPath(ctx, padX, pillY, waW, pillH, 10 * scaleFactor);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = cfg.dotColor;
            ctx.beginPath();
            ctx.arc(padX + 16 * scaleFactor, pillY + pillH / 2, 4 * scaleFactor, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(waLabel, padX + 28 * scaleFactor, pillY + pillH / 2 + 1);

            const btnX = width - padX - btnW;
            ctx.fillStyle = cfg.accentColor;
            drawRoundedRectPath(ctx, btnX, rowY, btnW, btnH, 12 * scaleFactor);
            ctx.fill();
            ctx.fillStyle = cfg.accentTextColor;
            ctx.font = `800 ${Math.round(20 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.fillText(ctaBtnText, btnX + btnW / 2, rowY + btnH / 2 + 1);
            ctx.textAlign = 'left';
          }
        } else {
          // Short promo Scene 5: cue above the bottom-left presentation cards pointing to the full video
          ctx.save();
          ctx.fillStyle = '#fde68a';
          ctx.font = `700 ${Math.round((mode === '9:16' ? 12.5 : 13) * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText(
            '▶ Toca las presentaciones para ver virtudes, costos y compra ↗',
            padX,
            blockBottomY + 4 * scaleFactor + slideOffset
          );
          ctx.restore();
        }

        if (clipMode === 'corto' && productId === 'gel') {
          const jars = [
            { img: assets.jar90, label: '90 grs' },
            { img: assets.jar180, label: '180 grs' },
            { img: assets.jar300, label: '300 grs' },
            { img: assets.jar700, label: '700 grs' },
          ];

          if (mode === '9:16') {
            const cardSize = (contentMaxW - 24 * scaleFactor) / 4;
            const rowY = blockBottomY + 20 * scaleFactor + slideOffset;
            jars.forEach((jar, idx) => {
              const cx = padX + idx * (cardSize + 8 * scaleFactor);
              ctx.fillStyle = 'rgba(255, 255, 255, 0.97)';
              drawRoundedRectPath(
                ctx,
                cx,
                rowY,
                cardSize,
                cardSize + 24 * scaleFactor,
                10 * scaleFactor
              );
              ctx.fill();
              if (jar.img) {
                ctx.drawImage(
                  jar.img,
                  cx + 6 * scaleFactor,
                  rowY + 4 * scaleFactor,
                  cardSize - 12 * scaleFactor,
                  cardSize - 12 * scaleFactor
                );
              }
              ctx.fillStyle = '#065f46';
              ctx.font = `700 ${Math.round(13 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(jar.label, cx + cardSize / 2, rowY + cardSize + 10 * scaleFactor);
            });
            ctx.textAlign = 'left';

            const btnY = rowY + cardSize + 38 * scaleFactor;
            ctx.fillStyle = cfg.accentColor;
            drawRoundedRectPath(ctx, padX, btnY, contentMaxW, btnH, 12 * scaleFactor);
            ctx.fill();
            ctx.fillStyle = cfg.accentTextColor;
            ctx.font = `800 ${Math.round(21 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(ctaBtnText, padX + contentMaxW / 2, btnY + btnH / 2 + 1);
            ctx.textAlign = 'left';
          } else {
            const cardSize = 86 * scaleFactor;
            const rowY = blockBottomY + 24 * scaleFactor + slideOffset;
            jars.forEach((jar, idx) => {
              const cx = padX + idx * (cardSize + 10 * scaleFactor);
              ctx.fillStyle = 'rgba(255, 255, 255, 0.97)';
              drawRoundedRectPath(
                ctx,
                cx,
                rowY,
                cardSize,
                cardSize + 22 * scaleFactor,
                10 * scaleFactor
              );
              ctx.fill();
              if (jar.img) {
                ctx.drawImage(
                  jar.img,
                  cx + 6 * scaleFactor,
                  rowY + 4 * scaleFactor,
                  cardSize - 12 * scaleFactor,
                  cardSize - 12 * scaleFactor
                );
              }
              ctx.fillStyle = '#065f46';
              ctx.font = `700 ${Math.round(13 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(jar.label, cx + cardSize / 2, rowY + cardSize + 10 * scaleFactor);
            });
            ctx.textAlign = 'left';

            const btnX = width - padX - btnW;
            const btnY = rowY + (cardSize + 22 * scaleFactor - btnH) / 2;
            ctx.fillStyle = cfg.accentColor;
            drawRoundedRectPath(ctx, btnX, btnY, btnW, btnH, 12 * scaleFactor);
            ctx.fill();
            ctx.fillStyle = cfg.accentTextColor;
            ctx.font = `800 ${Math.round(20 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(ctaBtnText, btnX + btnW / 2, btnY + btnH / 2 + 1);
            ctx.textAlign = 'left';
          }
        } else if (clipMode === 'corto' && productId === 'keratex') {
          // Keratex Scene 5: 3 real presentation cards (Tarro 20 g, Gotero, Tubo) + CTA button
          const formats = [
            { img: assets.keratexPkgTarro, label: 'Tarro 20 g' },
            { img: assets.keratexPkgGotero, label: 'Gotero' },
            { img: assets.keratexPkgTubo, label: 'Tubo' },
          ];

          const drawContainedThumb = (
            img: HTMLImageElement,
            bx: number,
            by: number,
            bw: number,
            bh: number
          ) => {
            const ratio = Math.min(bw / img.naturalWidth, bh / img.naturalHeight);
            const dw = img.naturalWidth * ratio;
            const dh = img.naturalHeight * ratio;
            ctx.drawImage(img, bx + (bw - dw) / 2, by + (bh - dh) / 2, dw, dh);
          };

          if (mode === '9:16') {
            const cardW = (contentMaxW - 18 * scaleFactor) / 3;
            const cardImgH = 92 * scaleFactor;
            const rowY = blockBottomY + 18 * scaleFactor + slideOffset;
            formats.forEach((item, idx) => {
              const cx = padX + idx * (cardW + 9 * scaleFactor);
              ctx.fillStyle = 'rgba(255, 255, 255, 0.97)';
              drawRoundedRectPath(
                ctx,
                cx,
                rowY,
                cardW,
                cardImgH + 26 * scaleFactor,
                10 * scaleFactor
              );
              ctx.fill();
              if (item.img) {
                drawContainedThumb(
                  item.img,
                  cx + 6 * scaleFactor,
                  rowY + 6 * scaleFactor,
                  cardW - 12 * scaleFactor,
                  cardImgH - 8 * scaleFactor
                );
              }
              ctx.fillStyle = '#1e2c90';
              ctx.font = `700 ${Math.round(13 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(item.label, cx + cardW / 2, rowY + cardImgH + 12 * scaleFactor);
            });
            ctx.textAlign = 'left';

            const btnY = rowY + cardImgH + 40 * scaleFactor;
            ctx.fillStyle = cfg.accentColor;
            drawRoundedRectPath(ctx, padX, btnY, contentMaxW, btnH, 12 * scaleFactor);
            ctx.fill();
            ctx.fillStyle = cfg.accentTextColor;
            ctx.font = `800 ${Math.round(21 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(ctaBtnText, padX + contentMaxW / 2, btnY + btnH / 2 + 1);
            ctx.textAlign = 'left';
          } else {
            const cardW = 104 * scaleFactor;
            const cardImgH = 88 * scaleFactor;
            const rowY = blockBottomY + 22 * scaleFactor + slideOffset;
            formats.forEach((item, idx) => {
              const cx = padX + idx * (cardW + 10 * scaleFactor);
              ctx.fillStyle = 'rgba(255, 255, 255, 0.97)';
              drawRoundedRectPath(
                ctx,
                cx,
                rowY,
                cardW,
                cardImgH + 24 * scaleFactor,
                10 * scaleFactor
              );
              ctx.fill();
              if (item.img) {
                drawContainedThumb(
                  item.img,
                  cx + 6 * scaleFactor,
                  rowY + 6 * scaleFactor,
                  cardW - 12 * scaleFactor,
                  cardImgH - 8 * scaleFactor
                );
              }
              ctx.fillStyle = '#1e2c90';
              ctx.font = `700 ${Math.round(13 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(item.label, cx + cardW / 2, rowY + cardImgH + 11 * scaleFactor);
            });
            ctx.textAlign = 'left';

            const btnX = width - padX - btnW;
            const btnY = rowY + (cardImgH + 24 * scaleFactor - btnH) / 2;
            ctx.fillStyle = cfg.accentColor;
            drawRoundedRectPath(ctx, btnX, btnY, btnW, btnH, 12 * scaleFactor);
            ctx.fill();
            ctx.fillStyle = cfg.accentTextColor;
            ctx.font = `800 ${Math.round(20 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(ctaBtnText, btnX + btnW / 2, btnY + btnH / 2 + 1);
            ctx.textAlign = 'left';
          }
        } else if (clipMode === 'corto' && productId === 'johnyboy') {
          // Johny Boy Scene 5: Product Jar + Woman + Man cards + CTA button
          const cards = [
            { img: assets.johnyBoyJar, label: 'Crema Facial' },
            { img: assets.johnyBoyWoman, label: 'Para Ellas' },
            { img: assets.johnyBoyMan, label: 'Para Ellos' },
          ];

          const drawContainedThumb = (
            img: HTMLImageElement,
            bx: number,
            by: number,
            bw: number,
            bh: number
          ) => {
            const ratio = Math.min(bw / img.naturalWidth, bh / img.naturalHeight);
            const dw = img.naturalWidth * ratio;
            const dh = img.naturalHeight * ratio;
            ctx.drawImage(img, bx + (bw - dw) / 2, by + (bh - dh) / 2, dw, dh);
          };

          if (mode === '9:16') {
            const cardW = (contentMaxW - 18 * scaleFactor) / 3;
            const cardImgH = 92 * scaleFactor;
            const rowY = blockBottomY + 18 * scaleFactor + slideOffset;
            cards.forEach((item, idx) => {
              const cx = padX + idx * (cardW + 9 * scaleFactor);
              ctx.fillStyle = 'rgba(255, 255, 255, 0.97)';
              drawRoundedRectPath(
                ctx,
                cx,
                rowY,
                cardW,
                cardImgH + 26 * scaleFactor,
                10 * scaleFactor
              );
              ctx.fill();
              if (item.img) {
                drawContainedThumb(
                  item.img,
                  cx + 6 * scaleFactor,
                  rowY + 6 * scaleFactor,
                  cardW - 12 * scaleFactor,
                  cardImgH - 8 * scaleFactor
                );
              }
              ctx.fillStyle = '#9d174d';
              ctx.font = `700 ${Math.round(13 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(item.label, cx + cardW / 2, rowY + cardImgH + 12 * scaleFactor);
            });
            ctx.textAlign = 'left';

            const btnY = rowY + cardImgH + 40 * scaleFactor;
            ctx.fillStyle = cfg.accentColor;
            drawRoundedRectPath(ctx, padX, btnY, contentMaxW, btnH, 12 * scaleFactor);
            ctx.fill();
            ctx.fillStyle = cfg.accentTextColor;
            ctx.font = `800 ${Math.round(21 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(ctaBtnText, padX + contentMaxW / 2, btnY + btnH / 2 + 1);
            ctx.textAlign = 'left';
          } else {
            const cardW = 114 * scaleFactor;
            const cardImgH = 88 * scaleFactor;
            const rowY = blockBottomY + 22 * scaleFactor + slideOffset;
            cards.forEach((item, idx) => {
              const cx = padX + idx * (cardW + 10 * scaleFactor);
              ctx.fillStyle = 'rgba(255, 255, 255, 0.97)';
              drawRoundedRectPath(
                ctx,
                cx,
                rowY,
                cardW,
                cardImgH + 24 * scaleFactor,
                10 * scaleFactor
              );
              ctx.fill();
              if (item.img) {
                drawContainedThumb(
                  item.img,
                  cx + 6 * scaleFactor,
                  rowY + 6 * scaleFactor,
                  cardW - 12 * scaleFactor,
                  cardImgH - 8 * scaleFactor
                );
              }
              ctx.fillStyle = '#9d174d';
              ctx.font = `700 ${Math.round(13 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(item.label, cx + cardW / 2, rowY + cardImgH + 11 * scaleFactor);
            });
            ctx.textAlign = 'left';

            const btnX = width - padX - btnW;
            const btnY = rowY + (cardImgH + 24 * scaleFactor - btnH) / 2;
            ctx.fillStyle = cfg.accentColor;
            drawRoundedRectPath(ctx, btnX, btnY, btnW, btnH, 12 * scaleFactor);
            ctx.fill();
            ctx.fillStyle = cfg.accentTextColor;
            ctx.font = `800 ${Math.round(20 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(ctaBtnText, btnX + btnW / 2, btnY + btnH / 2 + 1);
            ctx.textAlign = 'left';
          }
        } else if (clipMode === 'corto' && productId === 'fungiderm') {
          // Fungiderm Scene 5: 4 presentation cards (Pomada, Talco, Spray, Sulfato 1 g) + CTA button
          const formats = [
            { img: assets.fungidermPomada, label: 'Pomada' },
            { img: assets.fungidermTalco, label: 'Talco' },
            { img: assets.fungidermSpray, label: 'Spray' },
            { img: assets.fungidermSulfato, label: 'Sulfato 1 g' },
          ];

          const drawContainedThumb = (
            img: HTMLImageElement,
            bx: number,
            by: number,
            bw: number,
            bh: number
          ) => {
            const ratio = Math.min(bw / img.naturalWidth, bh / img.naturalHeight);
            const dw = img.naturalWidth * ratio;
            const dh = img.naturalHeight * ratio;
            ctx.drawImage(img, bx + (bw - dw) / 2, by + (bh - dh) / 2, dw, dh);
          };

          if (mode === '9:16') {
            const cardW = (contentMaxW - 24 * scaleFactor) / 4;
            const rowY = blockBottomY + 20 * scaleFactor + slideOffset;
            formats.forEach((item, idx) => {
              const cx = padX + idx * (cardW + 8 * scaleFactor);
              ctx.fillStyle = 'rgba(255, 255, 255, 0.97)';
              drawRoundedRectPath(
                ctx,
                cx,
                rowY,
                cardW,
                cardW + 24 * scaleFactor,
                10 * scaleFactor
              );
              ctx.fill();
              if (item.img) {
                drawContainedThumb(
                  item.img,
                  cx + 6 * scaleFactor,
                  rowY + 5 * scaleFactor,
                  cardW - 12 * scaleFactor,
                  cardW - 12 * scaleFactor
                );
              }
              ctx.fillStyle = '#1e3a8a';
              ctx.font = `700 ${Math.round(12 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(item.label, cx + cardW / 2, rowY + cardW + 11 * scaleFactor);
            });
            ctx.textAlign = 'left';

            const btnY = rowY + cardW + 38 * scaleFactor;
            ctx.fillStyle = cfg.accentColor;
            drawRoundedRectPath(ctx, padX, btnY, contentMaxW, btnH, 12 * scaleFactor);
            ctx.fill();
            ctx.fillStyle = cfg.accentTextColor;
            ctx.font = `800 ${Math.round(21 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(ctaBtnText, padX + contentMaxW / 2, btnY + btnH / 2 + 1);
            ctx.textAlign = 'left';
          } else {
            const cardSize = 86 * scaleFactor;
            const rowY = blockBottomY + 24 * scaleFactor + slideOffset;
            formats.forEach((item, idx) => {
              const cx = padX + idx * (cardSize + 10 * scaleFactor);
              ctx.fillStyle = 'rgba(255, 255, 255, 0.97)';
              drawRoundedRectPath(
                ctx,
                cx,
                rowY,
                cardSize,
                cardSize + 22 * scaleFactor,
                10 * scaleFactor
              );
              ctx.fill();
              if (item.img) {
                drawContainedThumb(
                  item.img,
                  cx + 6 * scaleFactor,
                  rowY + 5 * scaleFactor,
                  cardSize - 12 * scaleFactor,
                  cardSize - 12 * scaleFactor
                );
              }
              ctx.fillStyle = '#1e3a8a';
              ctx.font = `700 ${Math.round(12 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(item.label, cx + cardSize / 2, rowY + cardSize + 10 * scaleFactor);
            });
            ctx.textAlign = 'left';

            const btnX = width - padX - btnW;
            const btnY = rowY + (cardSize + 22 * scaleFactor - btnH) / 2;
            ctx.fillStyle = cfg.accentColor;
            drawRoundedRectPath(ctx, btnX, btnY, btnW, btnH, 12 * scaleFactor);
            ctx.fill();
            ctx.fillStyle = cfg.accentTextColor;
            ctx.font = `800 ${Math.round(20 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(ctaBtnText, btnX + btnW / 2, btnY + btnH / 2 + 1);
            ctx.textAlign = 'left';
          }
        } else if (clipMode === 'corto' && productId === 'pulmonar') {
          // Ungüento Pulmonar Scene 5: 3 cutout presentation cards (Tubo 5 grs, 50 grs, 100 grs) + CTA button
          const cards: Array<{
            source?: HTMLImageElement | HTMLCanvasElement;
            label: string;
          }> = [
            { source: assets.pulmonarTubo5Cutout ?? assets.pulmonarTubo5, label: 'Tubo 5 grs' },
            { source: assets.pulmonarAmbar50Cutout ?? assets.pulmonarAmbar50, label: 'Ámbar 50 grs' },
            { source: assets.pulmonarAmbar100Cutout ?? assets.pulmonarAmbar100, label: 'Ámbar 100 grs' },
          ];

          const drawContainedThumb = (
            src: HTMLImageElement | HTMLCanvasElement,
            bx: number,
            by: number,
            bw: number,
            bh: number
          ) => {
            const natW = src instanceof HTMLCanvasElement ? src.width : src.naturalWidth;
            const natH = src instanceof HTMLCanvasElement ? src.height : src.naturalHeight;
            const ratio = Math.min(bw / Math.max(1, natW), bh / Math.max(1, natH));
            const dw = natW * ratio;
            const dh = natH * ratio;
            ctx.drawImage(src, bx + (bw - dw) / 2, by + (bh - dh) / 2, dw, dh);
          };

          if (mode === '9:16') {
            const cardW = (contentMaxW - 18 * scaleFactor) / 3;
            const cardImgH = 92 * scaleFactor;
            const rowY = blockBottomY + 18 * scaleFactor + slideOffset;
            cards.forEach((item, idx) => {
              const cx = padX + idx * (cardW + 9 * scaleFactor);
              ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
              drawRoundedRectPath(
                ctx,
                cx,
                rowY,
                cardW,
                cardImgH + 26 * scaleFactor,
                10 * scaleFactor
              );
              ctx.fill();
              ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
              ctx.lineWidth = Math.max(1, 1.5 * scaleFactor);
              ctx.stroke();

              if (item.source) {
                drawContainedThumb(
                  item.source,
                  cx + 6 * scaleFactor,
                  rowY + 6 * scaleFactor,
                  cardW - 12 * scaleFactor,
                  cardImgH - 8 * scaleFactor
                );
              }
              ctx.fillStyle = '#f0f9ff';
              ctx.font = `700 ${Math.round(13 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(item.label, cx + cardW / 2, rowY + cardImgH + 12 * scaleFactor);
            });
            ctx.textAlign = 'left';

            const btnY = rowY + cardImgH + 40 * scaleFactor;
            ctx.fillStyle = cfg.accentColor;
            drawRoundedRectPath(ctx, padX, btnY, contentMaxW, btnH, 12 * scaleFactor);
            ctx.fill();
            ctx.fillStyle = cfg.accentTextColor;
            ctx.font = `800 ${Math.round(21 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(ctaBtnText, padX + contentMaxW / 2, btnY + btnH / 2 + 1);
            ctx.textAlign = 'left';
          } else {
            const cardW = 114 * scaleFactor;
            const cardImgH = 88 * scaleFactor;
            const rowY = blockBottomY + 22 * scaleFactor + slideOffset;
            cards.forEach((item, idx) => {
              const cx = padX + idx * (cardW + 10 * scaleFactor);
              ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
              drawRoundedRectPath(
                ctx,
                cx,
                rowY,
                cardW,
                cardImgH + 24 * scaleFactor,
                10 * scaleFactor
              );
              ctx.fill();
              ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
              ctx.lineWidth = Math.max(1, 1.5 * scaleFactor);
              ctx.stroke();

              if (item.source) {
                drawContainedThumb(
                  item.source,
                  cx + 6 * scaleFactor,
                  rowY + 6 * scaleFactor,
                  cardW - 12 * scaleFactor,
                  cardImgH - 8 * scaleFactor
                );
              }
              ctx.fillStyle = '#f0f9ff';
              ctx.font = `700 ${Math.round(13 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(item.label, cx + cardW / 2, rowY + cardImgH + 11 * scaleFactor);
            });
            ctx.textAlign = 'left';

            const btnX = width - padX - btnW;
            const btnY = rowY + (cardImgH + 24 * scaleFactor - btnH) / 2;
            ctx.fillStyle = cfg.accentColor;
            drawRoundedRectPath(ctx, btnX, btnY, btnW, btnH, 12 * scaleFactor);
            ctx.fill();
            ctx.fillStyle = cfg.accentTextColor;
            ctx.font = `800 ${Math.round(20 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(ctaBtnText, btnX + btnW / 2, btnY + btnH / 2 + 1);
            ctx.textAlign = 'left';
          }
        } else if (clipMode === 'corto' && productId === 'spray') {
          // Spray Scene 5: Transparent cutout bottle card + 7 Botanicals badge + CTA button
          const drawContainedThumb = (
            src: HTMLImageElement | HTMLCanvasElement,
            bx: number,
            by: number,
            bw: number,
            bh: number
          ) => {
            const natW = src instanceof HTMLCanvasElement ? src.width : src.naturalWidth;
            const natH = src instanceof HTMLCanvasElement ? src.height : src.naturalHeight;
            const ratio = Math.min(bw / Math.max(1, natW), bh / Math.max(1, natH));
            const dw = natW * ratio;
            const dh = natH * ratio;
            ctx.drawImage(src, bx + (bw - dw) / 2, by + (bh - dh) / 2, dw, dh);
          };

          const spraySource = assets.sprayCutout ?? assets.sprayBottle;

          if (mode === '9:16') {
            const cardW = (contentMaxW - 12 * scaleFactor) / 2;
            const cardImgH = 92 * scaleFactor;
            const rowY = blockBottomY + 18 * scaleFactor + slideOffset;

            // Left frosted card: Spray cutout
            ctx.fillStyle = 'rgba(16, 185, 129, 0.18)';
            drawRoundedRectPath(ctx, padX, rowY, cardW, cardImgH + 26 * scaleFactor, 10 * scaleFactor);
            ctx.fill();
            ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
            ctx.lineWidth = Math.max(1, 1.5 * scaleFactor);
            ctx.stroke();
            if (spraySource) {
              drawContainedThumb(
                spraySource,
                padX + 6 * scaleFactor,
                rowY + 6 * scaleFactor,
                cardW - 12 * scaleFactor,
                cardImgH - 8 * scaleFactor
              );
            }
            ctx.fillStyle = '#ffffff';
            ctx.font = `700 ${Math.round(13 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('Spray Balsámico', padX + cardW / 2, rowY + cardImgH + 12 * scaleFactor);

            // Right card: 7 Botanicals summary
            const rx = padX + cardW + 12 * scaleFactor;
            ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
            drawRoundedRectPath(ctx, rx, rowY, cardW, cardImgH + 26 * scaleFactor, 10 * scaleFactor);
            ctx.fill();
            ctx.fillStyle = '#065f46';
            ctx.font = `800 ${Math.round(15 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
            ctx.fillText('7 Extractos', rx + cardW / 2, rowY + 34 * scaleFactor);
            ctx.fillStyle = '#334155';
            ctx.font = `600 ${Math.round(12 * scaleFactor)}px "DM Sans", sans-serif`;
            ctx.fillText('Árnica · Gaulteria · Mentol', rx + cardW / 2, rowY + 58 * scaleFactor);
            ctx.fillText('Eucalipto · Alcanfor · Clavo · Ajo', rx + cardW / 2, rowY + 78 * scaleFactor);
            ctx.fillStyle = '#0f172a';
            ctx.font = `700 ${Math.round(12 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
            ctx.fillText('Atletas y Uso Diario', rx + cardW / 2, rowY + cardImgH + 12 * scaleFactor);
            ctx.textAlign = 'left';

            const btnY = rowY + cardImgH + 40 * scaleFactor;
            ctx.fillStyle = cfg.accentColor;
            drawRoundedRectPath(ctx, padX, btnY, contentMaxW, btnH, 12 * scaleFactor);
            ctx.fill();
            ctx.fillStyle = cfg.accentTextColor;
            ctx.font = `800 ${Math.round(21 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(ctaBtnText, padX + contentMaxW / 2, btnY + btnH / 2 + 1);
            ctx.textAlign = 'left';
          } else {
            const card1W = 112 * scaleFactor;
            const card2W = 246 * scaleFactor;
            const cardImgH = 88 * scaleFactor;
            const rowY = blockBottomY + 20 * scaleFactor + slideOffset;

            ctx.fillStyle = 'rgba(16, 185, 129, 0.18)';
            drawRoundedRectPath(ctx, padX, rowY, card1W, cardImgH + 24 * scaleFactor, 10 * scaleFactor);
            ctx.fill();
            ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
            ctx.lineWidth = Math.max(1, 1.5 * scaleFactor);
            ctx.stroke();
            if (spraySource) {
              drawContainedThumb(
                spraySource,
                padX + 6 * scaleFactor,
                rowY + 6 * scaleFactor,
                card1W - 12 * scaleFactor,
                cardImgH - 8 * scaleFactor
              );
            }
            ctx.fillStyle = '#ffffff';
            ctx.font = `700 ${Math.round(12 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('Spray 100% Natural', padX + card1W / 2, rowY + cardImgH + 11 * scaleFactor);

            const c2x = padX + card1W + 12 * scaleFactor;
            ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
            drawRoundedRectPath(ctx, c2x, rowY, card2W, cardImgH + 24 * scaleFactor, 10 * scaleFactor);
            ctx.fill();
            ctx.textAlign = 'left';
            ctx.fillStyle = '#065f46';
            ctx.font = `800 ${Math.round(14 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
            ctx.fillText('7 Extractos Botánicos · Atletas', c2x + 14 * scaleFactor, rowY + 26 * scaleFactor);
            ctx.fillStyle = '#334155';
            ctx.font = `600 ${Math.round(12 * scaleFactor)}px "DM Sans", sans-serif`;
            ctx.fillText('Árnica, Gaulteria, Mentol, Eucalipto,', c2x + 14 * scaleFactor, rowY + 52 * scaleFactor);
            ctx.fillText('Alcanfor, Clavo y Ajo · Uso externo', c2x + 14 * scaleFactor, rowY + 72 * scaleFactor);
            ctx.fillStyle = '#0f172a';
            ctx.font = `700 ${Math.round(11 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
            ctx.fillText('Auxiliar de masaje muscular y articular', c2x + 14 * scaleFactor, rowY + cardImgH + 10 * scaleFactor);

            const btnX = width - padX - btnW;
            const btnY = rowY + (cardImgH + 24 * scaleFactor - btnH) / 2;
            ctx.fillStyle = cfg.accentColor;
            drawRoundedRectPath(ctx, btnX, btnY, btnW, btnH, 12 * scaleFactor);
            ctx.fill();
            ctx.fillStyle = cfg.accentTextColor;
            ctx.font = `800 ${Math.round(20 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(ctaBtnText, btnX + btnW / 2, btnY + btnH / 2 + 1);
            ctx.textAlign = 'left';
          }
        } else if (clipMode === 'corto') {
          // Inhalador Scene 5: Transparent cutout Inhaler + Botanical Eucalyptus cards + CTA button
          const cards: Array<{
            source?: HTMLImageElement | HTMLCanvasElement;
            label: string;
            isCutout?: boolean;
          }> = [
            { source: assets.inhalerCutout ?? assets.inhalerTube, label: 'Inhalador Nasal', isCutout: true },
            { source: assets.botanical, label: 'Mentol y Eucalipto', isCutout: false },
          ];

          const drawContainedThumb = (
            src: HTMLImageElement | HTMLCanvasElement,
            bx: number,
            by: number,
            bw: number,
            bh: number
          ) => {
            const natW = src instanceof HTMLCanvasElement ? src.width : src.naturalWidth;
            const natH = src instanceof HTMLCanvasElement ? src.height : src.naturalHeight;
            const ratio = Math.min(bw / Math.max(1, natW), bh / Math.max(1, natH));
            const dw = natW * ratio;
            const dh = natH * ratio;
            ctx.drawImage(src, bx + (bw - dw) / 2, by + (bh - dh) / 2, dw, dh);
          };

          if (mode === '9:16') {
            const cardW = (contentMaxW - 12 * scaleFactor) / 2;
            const cardImgH = 92 * scaleFactor;
            const rowY = blockBottomY + 18 * scaleFactor + slideOffset;
            cards.forEach((item, idx) => {
              const cx = padX + idx * (cardW + 12 * scaleFactor);
              ctx.fillStyle = item.isCutout
                ? 'rgba(16, 185, 129, 0.18)'
                : 'rgba(255, 255, 255, 0.97)';
              drawRoundedRectPath(
                ctx,
                cx,
                rowY,
                cardW,
                cardImgH + 26 * scaleFactor,
                10 * scaleFactor
              );
              ctx.fill();
              if (item.isCutout) {
                ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
                ctx.lineWidth = Math.max(1, 1.5 * scaleFactor);
                ctx.stroke();
              }
              if (item.source) {
                drawContainedThumb(
                  item.source,
                  cx + 6 * scaleFactor,
                  rowY + 6 * scaleFactor,
                  cardW - 12 * scaleFactor,
                  cardImgH - 8 * scaleFactor
                );
              }
              ctx.fillStyle = item.isCutout ? '#ffffff' : '#065f46';
              ctx.font = `700 ${Math.round(13 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(item.label, cx + cardW / 2, rowY + cardImgH + 12 * scaleFactor);
            });
            ctx.textAlign = 'left';

            const btnY = rowY + cardImgH + 40 * scaleFactor;
            ctx.fillStyle = cfg.accentColor;
            drawRoundedRectPath(ctx, padX, btnY, contentMaxW, btnH, 12 * scaleFactor);
            ctx.fill();
            ctx.fillStyle = cfg.accentTextColor;
            ctx.font = `800 ${Math.round(21 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(ctaBtnText, padX + contentMaxW / 2, btnY + btnH / 2 + 1);
            ctx.textAlign = 'left';
          } else {
            const cardW = 148 * scaleFactor;
            const cardImgH = 88 * scaleFactor;
            const rowY = blockBottomY + 22 * scaleFactor + slideOffset;
            cards.forEach((item, idx) => {
              const cx = padX + idx * (cardW + 12 * scaleFactor);
              ctx.fillStyle = item.isCutout
                ? 'rgba(16, 185, 129, 0.18)'
                : 'rgba(255, 255, 255, 0.97)';
              drawRoundedRectPath(
                ctx,
                cx,
                rowY,
                cardW,
                cardImgH + 24 * scaleFactor,
                10 * scaleFactor
              );
              ctx.fill();
              if (item.isCutout) {
                ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
                ctx.lineWidth = Math.max(1, 1.5 * scaleFactor);
                ctx.stroke();
              }
              if (item.source) {
                drawContainedThumb(
                  item.source,
                  cx + 6 * scaleFactor,
                  rowY + 6 * scaleFactor,
                  cardW - 12 * scaleFactor,
                  cardImgH - 8 * scaleFactor
                );
              }
              ctx.fillStyle = item.isCutout ? '#ffffff' : '#065f46';
              ctx.font = `700 ${Math.round(13 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(item.label, cx + cardW / 2, rowY + cardImgH + 11 * scaleFactor);
            });
            ctx.textAlign = 'left';

            const btnX = width - padX - btnW;
            const btnY = rowY + (cardImgH + 24 * scaleFactor - btnH) / 2;
            ctx.fillStyle = cfg.accentColor;
            drawRoundedRectPath(ctx, btnX, btnY, btnW, btnH, 12 * scaleFactor);
            ctx.fill();
            ctx.fillStyle = cfg.accentTextColor;
            ctx.font = `800 ${Math.round(20 * scaleFactor)}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(ctaBtnText, btnX + btnW / 2, btnY + btnH / 2 + 1);
            ctx.textAlign = 'left';
          }
        }
      } else {
        let badgeX = padX;
        const badgeY = blockBottomY + 18 * scaleFactor + slideOffset;
        const badgeH = 34 * scaleFactor;
        ctx.font = `600 ${Math.round(14 * scaleFactor)}px "DM Sans", sans-serif`;

        scene.virtues.forEach((virtue) => {
          const textW = ctx.measureText(virtue).width;
          const bw = textW + 34 * scaleFactor;
          ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
          ctx.lineWidth = Math.max(1, 1.5 * scaleFactor);
          drawRoundedRectPath(ctx, badgeX, badgeY, bw, badgeH, 8 * scaleFactor);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = cfg.dotColor;
          ctx.beginPath();
          ctx.arc(
            badgeX + 14 * scaleFactor,
            badgeY + badgeH / 2,
            3.5 * scaleFactor,
            0,
            Math.PI * 2
          );
          ctx.fill();

          ctx.fillStyle = '#f8fafc';
          ctx.textBaseline = 'middle';
          ctx.fillText(virtue, badgeX + 24 * scaleFactor, badgeY + badgeH / 2 + 1);
          badgeX += bw + 12 * scaleFactor;
        });
      }

      ctx.restore();

      // COFEPRIS regulatory compliance legend for topical Spray & Gel ads
      if (hasCofepLegend) {
        const legFontSize = Math.round((mode === '9:16' ? 9.5 : 10.5) * scaleFactor);
        ctx.save();
        ctx.fillStyle = 'rgba(226, 232, 240, 0.86)';
        ctx.font = `600 ${legFontSize}px "DM Sans", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        const legendText =
          mode === '9:16'
            ? 'Uso externo · Auxiliar cosmético de masaje · No es medicamento · Consulte a su médico'
            : 'Uso tópico externo · Auxiliar cosmético de masaje corporal · Este producto no es un medicamento · Si persisten las molestias, consulte a su médico.';
        ctx.fillText(legendText, width / 2, height - 11 * scaleFactor - letterboxH);
        ctx.restore();
      }

      // Subtle timeline progress bar at very bottom edge
      const progressRatio = totalSec > 0 ? t / totalSec : 0;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fillRect(0, height - 5 * scaleFactor, width, 5 * scaleFactor);
      ctx.fillStyle = cfg.accentColor;
      ctx.fillRect(0, height - 5 * scaleFactor, width * progressRatio, 5 * scaleFactor);
    },
    [activeCta, activeOrderInfo, activeVariant, clipMode, customAssetsVersion, productConfig, productId]
  );

  useEffect(() => {
    if (!assetsReady || isPlaying || isExporting) return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dims = ASPECT_DIMENSIONS[aspectMode];
    drawFrame(ctx, dims.width, dims.height, currentTime, aspectMode, effectiveDurationSec);
  }, [
    assetsReady,
    aspectMode,
    currentTime,
    customAssetsVersion,
    drawFrame,
    effectiveDurationSec,
    isExporting,
    isPlaying,
  ]);

  const stopVoiceAudition = useCallback(() => {
    if (auditionSrcRef.current) {
      try {
        auditionSrcRef.current.stop();
      } catch {
        // already stopped
      }
      auditionSrcRef.current = null;
    }
    if (auditionCtxRef.current) {
      try {
        auditionCtxRef.current.close();
      } catch {
        // ignore
      }
      auditionCtxRef.current = null;
    }
    setIsAuditioningVoice(false);
  }, []);

  const stopPlaybackAudio = useCallback(() => {
    if (stopAudioRef.current) {
      stopAudioRef.current();
      stopAudioRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        audioCtxRef.current.close();
      } catch {
        // ignore
      }
      audioCtxRef.current = null;
    }
    stopVoiceAudition();
  }, [stopVoiceAudition]);

  useEffect(() => {
    if (!isPlaying || isExporting) {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    const startOffset = playTimeRef.current >= effectiveDurationSec ? 0 : playTimeRef.current;
    const startWall = performance.now();

    const tick = (now: number) => {
      const elapsed = startOffset + (now - startWall) / 1000;
      if (elapsed >= effectiveDurationSec) {
        playTimeRef.current = effectiveDurationSec;
        setCurrentTime(effectiveDurationSec);
        const canvas = previewCanvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (ctx && canvas) {
          const dims = ASPECT_DIMENSIONS[aspectMode];
          drawFrame(
            ctx,
            dims.width,
            dims.height,
            effectiveDurationSec,
            aspectMode,
            effectiveDurationSec
          );
        }
        setIsPlaying(false);
        stopPlaybackAudio();
        return;
      }

      playTimeRef.current = elapsed;
      setCurrentTime(elapsed);

      const canvas = previewCanvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx && canvas) {
        const dims = ASPECT_DIMENSIONS[aspectMode];
        drawFrame(ctx, dims.width, dims.height, elapsed, aspectMode, effectiveDurationSec);
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [aspectMode, drawFrame, effectiveDurationSec, isExporting, isPlaying, stopPlaybackAudio]);

  useEffect(() => {
    return () => {
      stopPlaybackAudio();
    };
  }, [stopPlaybackAudio]);

  useEffect(() => {
    if (!pendingAutoPlayRef.current || !assetsReady || isExporting) return;
    pendingAutoPlayRef.current = false;
    playTimeRef.current = 0;
    setCurrentTime(0);

    const effectivePreset: MusicPresetId =
      musicPreset === 'custom' && !customMusicBuffer ? 'none' : musicPreset;
    const hasAudioToPlay =
      effectivePreset !== 'none' || (useVoice && activeVoiceBuffer !== null);

    if (hasAudioToPlay && typeof window !== 'undefined' && 'AudioContext' in window) {
      try {
        const audioCtx = new AudioContext();
        if (audioCtx.state === 'suspended') {
          audioCtx.resume().catch(() => {});
        }
        audioCtxRef.current = audioCtx;
        stopAudioRef.current = startPromoAudioSession(audioCtx, {
          musicPreset: effectivePreset,
          musicVolume,
          customMusicBuffer,
          voiceEnabled: useVoice,
          voiceBuffer: activeVoiceBuffer,
          startOffsetSec: 0,
          totalDurationSec: effectiveDurationSec,
        });
      } catch {
        // Fallback silently without audio if blocked
      }
    }
    setIsPlaying(true);
  }, [
    activeVoiceBuffer,
    assetsReady,
    clipMode,
    customMusicBuffer,
    effectiveDurationSec,
    isExporting,
    musicPreset,
    musicVolume,
    useVoice,
  ]);

  function handleSelectProduct(nextId: PromoProductId) {
    if (isExporting || nextId === productId) return;
    stopPlaybackAudio();
    setIsPlaying(false);
    playTimeRef.current = 0;
    setCurrentTime(0);
    setExportSuccess(null);
    setExportError(null);
    setVoiceError(null);
    setLinkCopied(false);
    setProductId(nextId);
  }

  function handleSelectClipMode(nextMode: VideoClipMode, autoPlay: boolean = false) {
    if (isExporting) return;
    if (nextMode === clipMode && !autoPlay) return;
    stopPlaybackAudio();
    setIsPlaying(false);
    playTimeRef.current = 0;
    setCurrentTime(0);
    setExportSuccess(null);
    setExportError(null);
    setVoiceError(null);
    if (autoPlay) {
      pendingAutoPlayRef.current = true;
    }
    setClipMode(nextMode);
  }

  function handleGenerateDifferentVideo() {
    if (isExporting || clipMode === 'informativo') return;
    stopPlaybackAudio();
    setIsPlaying(false);
    playTimeRef.current = 0;
    setCurrentTime(0);
    setExportSuccess(null);
    setExportError(null);

    const nextIndex = variantIndex + 1;
    const nextVariant = buildVideoVariantForProduct(productId, baseShortConfig, nextIndex);

    setVariantByProduct((prev) => ({
      ...prev,
      [productId]: nextIndex,
    }));

    setCtaByProduct((prev) => ({
      ...prev,
      [voiceCacheKey]: nextVariant.cta,
    }));

    if (musicPreset !== 'none' && musicPreset !== 'custom') {
      setMusicPreset(nextVariant.suggestedMusicPreset);
      setLastActivePreset(nextVariant.suggestedMusicPreset);
    }
  }

  function handleResetOriginalVideo() {
    if (isExporting || variantIndex === 0 || clipMode === 'informativo') return;
    stopPlaybackAudio();
    setIsPlaying(false);
    playTimeRef.current = 0;
    setCurrentTime(0);
    setExportSuccess(null);
    setExportError(null);

    setVariantByProduct((prev) => ({
      ...prev,
      [productId]: 0,
    }));

    setCtaByProduct((prev) => ({
      ...prev,
      [voiceCacheKey]: baseShortConfig.defaultCta,
    }));

    if (musicPreset !== 'none' && musicPreset !== 'custom') {
      setMusicPreset('corporativo');
      setLastActivePreset('corporativo');
    }
  }

  function handleSelectMusicPreset(presetId: MusicPresetId) {
    if (isExporting || isPlaying) return;
    setCustomMusicError(null);
    setMusicPreset(presetId);
    if (presetId !== 'none') {
      setLastActivePreset(presetId);
    }
  }

  function handleToggleQuickMute() {
    if (isExporting || isPlaying) return;
    if (musicPreset === 'none') {
      setMusicPreset(lastActivePreset);
    } else {
      setLastActivePreset(musicPreset);
      setMusicPreset('none');
    }
  }

  async function handleCustomMusicUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCustomMusicError(null);
    try {
      const buffer = await decodeAudioBufferFromFile(file);
      setCustomMusicBuffer(buffer);
      setCustomMusicMeta({ name: file.name, durationSec: buffer.duration });
      setMusicPreset('custom');
      setLastActivePreset('custom');
    } catch {
      setCustomMusicError(
        'No se pudo leer este archivo de audio. Usa un MP3, WAV, M4A u OGG válido.'
      );
    }
  }

  async function handleGenerateVoice() {
    if (isExporting || isGeneratingVoice) return;
    const text = activeVoiceScript.trim();
    if (!text) {
      setVoiceError('Escribe el guion comercial antes de generar la locución.');
      return;
    }

    stopPlaybackAudio();
    setIsPlaying(false);
    setVoiceError(null);
    setIsGeneratingVoice(true);

    const voiceMeta = VOICE_OPTIONS.find((v) => v.id === voiceId) ?? VOICE_OPTIONS[0];
    const targetCacheKey = voiceCacheKey;

    try {
      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text,
          voiceName: voiceMeta.id,
          style: voiceMeta.styleHint,
        }),
      });

      const payload = (await response.json()) as {
        audioBase64?: string;
        error?: string;
      };

      if (!response.ok || !payload.audioBase64) {
        throw new Error(
          payload.error || 'El servicio de voz no pudo generar el audio en este momento.'
        );
      }

      const decoded = await decodeAudioBufferFromBase64(payload.audioBase64);
      setVoiceBuffers((prev) => ({ ...prev, [targetCacheKey]: decoded }));
      setVoiceSourceLabel((prev) => ({
        ...prev,
        [targetCacheKey]: `${voiceMeta.label} (${decoded.duration.toFixed(1)}s)`,
      }));
      setUseVoice(true);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Error al generar la locución comercial.';
      setVoiceError(message);
    } finally {
      setIsGeneratingVoice(false);
    }
  }

  async function handleCustomVoiceUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const targetCacheKey = voiceCacheKey;
    setVoiceError(null);
    try {
      const decoded = await decodeAudioBufferFromFile(file);
      setVoiceBuffers((prev) => ({ ...prev, [targetCacheKey]: decoded }));
      setVoiceSourceLabel((prev) => ({
        ...prev,
        [targetCacheKey]: `${file.name} (${decoded.duration.toFixed(1)}s)`,
      }));
      setUseVoice(true);
    } catch {
      setVoiceError('No se pudo leer tu archivo de voz. Usa MP3, WAV, M4A u OGG.');
    }
  }

  function handleToggleAuditionVoice() {
    if (isExporting) return;
    if (isAuditioningVoice) {
      stopVoiceAudition();
      return;
    }
    if (!activeVoiceBuffer || typeof window === 'undefined' || !('AudioContext' in window)) {
      return;
    }

    stopPlaybackAudio();
    setIsPlaying(false);

    try {
      const ctx = new AudioContext();
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const src = ctx.createBufferSource();
      src.buffer = activeVoiceBuffer;
      src.connect(ctx.destination);
      src.onended = () => {
        stopVoiceAudition();
      };
      auditionCtxRef.current = ctx;
      auditionSrcRef.current = src;
      setIsAuditioningVoice(true);
      src.start();
    } catch {
      stopVoiceAudition();
    }
  }

  function handleTogglePlay() {
    if (isExporting) return;
    if (isPlaying) {
      setIsPlaying(false);
      stopPlaybackAudio();
      return;
    }

    stopVoiceAudition();

    if (playTimeRef.current >= effectiveDurationSec - 0.1) {
      playTimeRef.current = 0;
      setCurrentTime(0);
    }

    const startOffset = playTimeRef.current;
    const effectivePreset: MusicPresetId =
      musicPreset === 'custom' && !customMusicBuffer ? 'none' : musicPreset;
    const hasAudioToPlay =
      effectivePreset !== 'none' || (useVoice && activeVoiceBuffer !== null);

    if (hasAudioToPlay && typeof window !== 'undefined' && 'AudioContext' in window) {
      try {
        const audioCtx = new AudioContext();
        if (audioCtx.state === 'suspended') {
          audioCtx.resume().catch(() => {});
        }
        audioCtxRef.current = audioCtx;
        stopAudioRef.current = startPromoAudioSession(audioCtx, {
          musicPreset: effectivePreset,
          musicVolume,
          customMusicBuffer,
          voiceEnabled: useVoice,
          voiceBuffer: activeVoiceBuffer,
          startOffsetSec: startOffset,
          totalDurationSec: effectiveDurationSec,
        });
      } catch {
        // Fallback silently without audio if blocked
      }
    }
    setIsPlaying(true);
  }

  function handleRestart() {
    if (isExporting) return;
    stopPlaybackAudio();
    playTimeRef.current = 0;
    setCurrentTime(0);
    setIsPlaying(false);
  }

  function handleJumpToScene(scene: PromoScene) {
    if (isExporting) return;
    stopPlaybackAudio();
    setIsPlaying(false);
    const targetSec = scene.startSec + 0.68;
    playTimeRef.current = targetSec;
    setCurrentTime(targetSec);
  }

  function updateActiveCta(patch: Partial<CtaCopyState>) {
    setCtaByProduct((prev) => ({
      ...prev,
      [voiceCacheKey]: {
        ...(prev[voiceCacheKey] ?? activeCta),
        ...patch,
      },
    }));
  }

  function updatePricingItem(index: number, patch: Partial<PresentationPriceItem>) {
    setPricingByProduct((prev) => ({
      ...prev,
      [productId]: (prev[productId] ?? activePricing).map((item, idx) =>
        idx === index ? { ...item, ...patch } : item
      ),
    }));
  }

  function updateOrderInfo(patch: Partial<ProductOrderInfo>) {
    setOrderInfoByProduct((prev) => ({
      ...prev,
      [productId]: {
        ...(prev[productId] ?? activeOrderInfo),
        ...patch,
      },
    }));
  }

  async function handleCopyCustomerLink() {
    try {
      await navigator.clipboard.writeText(customerShareUrl);
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 3000);
    } catch {
      setLinkCopied(false);
    }
  }

  async function handleExportVideo() {
    if (isExporting || !assetsReady) return;
    stopPlaybackAudio();
    setIsPlaying(false);
    setExportError(null);
    setExportSuccess(null);
    setExportProgress(0);
    exportAbortRef.current = false;

    if (typeof MediaRecorder === 'undefined') {
      setExportError(
        'Tu navegador no soporta grabación de video directa. Prueba con Chrome, Edge o Firefox actualizado.'
      );
      return;
    }

    const exportDuration = effectiveDurationSec;
    setIsExporting(true);

    const dims = ASPECT_DIMENSIONS[aspectMode];
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = dims.width;
    exportCanvas.height = dims.height;
    const ctx = exportCanvas.getContext('2d');
    if (!ctx) {
      setIsExporting(false);
      setExportError('No se pudo inicializar el lienzo de renderizado HD.');
      return;
    }

    drawFrame(ctx, dims.width, dims.height, 0, aspectMode, exportDuration);

    const videoStream = exportCanvas.captureStream(30);
    let audioCtx: AudioContext | null = null;
    let stopAudioSession: (() => void) | null = null;
    const combinedStream = new MediaStream(videoStream.getVideoTracks());

    const effectivePreset: MusicPresetId =
      musicPreset === 'custom' && !customMusicBuffer ? 'none' : musicPreset;
    const hasAudioToExport =
      effectivePreset !== 'none' || (useVoice && activeVoiceBuffer !== null);

    if (hasAudioToExport && typeof window !== 'undefined' && 'AudioContext' in window) {
      try {
        audioCtx = new AudioContext();
        if (audioCtx.state === 'suspended') {
          await audioCtx.resume().catch(() => {});
        }
        const dest = audioCtx.createMediaStreamDestination();
        stopAudioSession = startPromoAudioSession(audioCtx, {
          musicPreset: effectivePreset,
          musicVolume,
          customMusicBuffer,
          voiceEnabled: useVoice,
          voiceBuffer: activeVoiceBuffer,
          startOffsetSec: 0,
          totalDurationSec: exportDuration,
          destinationNode: dest,
        });
        dest.stream.getAudioTracks().forEach((track) => combinedStream.addTrack(track));
      } catch {
        // Proceed cleanly with video-only stream
      }
    }

    const { mimeType, ext } = getSupportedRecorderMimeType();
    const chunks: BlobPart[] = [];

    let recorder: MediaRecorder;
    try {
      recorder = mimeType
        ? new MediaRecorder(combinedStream, {
            mimeType,
            videoBitsPerSecond: 6_000_000,
          })
        : new MediaRecorder(combinedStream, {
            videoBitsPerSecond: 6_000_000,
          });
    } catch {
      try {
        recorder = new MediaRecorder(videoStream);
      } catch {
        if (stopAudioSession) stopAudioSession();
        if (audioCtx) audioCtx.close().catch(() => {});
        setIsExporting(false);
        setExportError('No fue posible iniciar la exportación de video en este navegador.');
        return;
      }
    }

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        chunks.push(ev.data);
      }
    };

    const completedPromise = new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
    });

    recorder.start(250);

    const startWall = performance.now();
    await new Promise<void>((resolve) => {
      const renderLoop = (now: number) => {
        if (exportAbortRef.current) {
          resolve();
          return;
        }
        const elapsed = (now - startWall) / 1000;
        const clamped = Math.min(exportDuration, elapsed);

        drawFrame(ctx, dims.width, dims.height, clamped, aspectMode, exportDuration);

        const previewCtx = previewCanvasRef.current?.getContext('2d');
        if (previewCtx) {
          previewCtx.drawImage(exportCanvas, 0, 0);
        }

        setCurrentTime(clamped);
        setExportProgress(Math.min(99, Math.round((clamped / exportDuration) * 100)));

        if (elapsed >= exportDuration + 0.08) {
          resolve();
          return;
        }
        requestAnimationFrame(renderLoop);
      };
      requestAnimationFrame(renderLoop);
    });

    if (recorder.state !== 'inactive') {
      recorder.stop();
    }
    await completedPromise;

    if (stopAudioSession) stopAudioSession();
    if (audioCtx) {
      audioCtx.close().catch(() => {});
    }
    videoStream.getTracks().forEach((t) => t.stop());

    if (exportAbortRef.current) {
      setIsExporting(false);
      setExportProgress(0);
      return;
    }

    const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
    const url = URL.createObjectURL(blob);
    const variantSuffix = variantIndex > 0 ? `-v${variantIndex + 1}` : '';
    const filename = `${productConfig.filePrefix}-${aspectMode.replace(':', 'x')}${variantSuffix}.${ext}`;
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);

    setExportProgress(100);
    setIsExporting(false);
    setExportSuccess(`Video descargado: ${filename}`);
    window.setTimeout(() => setExportSuccess(null), 4000);
  }

  function handleCancelExport() {
    exportAbortRef.current = true;
  }

  const activeSceneIndex = useMemo(() => {
    const idx = activeVariant.scenes.findIndex(
      (s) => currentTime >= s.startSec && currentTime < s.endSec
    );
    return idx === -1 ? activeVariant.scenes.length - 1 : idx;
  }, [activeVariant.scenes, currentTime]);

  const currentDims = ASPECT_DIMENSIONS[aspectMode];
  const isHotspotVisible =
    clipMode === 'corto' &&
    activeSceneIndex === activeVariant.scenes.length - 1 &&
    !isExporting;
  const hasCofepLegend = productId === 'spray' || productId === 'gel';

  if (isCustomerView) {
    return (
      <section id="video-promo" className="border-b border-slate-200 bg-white">
        <div className="max-w-6xl mx-auto px-6 py-10 lg:py-14 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-emerald-800">
                <span>Viejito John · VJ.Lab</span>
                <span aria-hidden="true">·</span>
                <span>Video informativo de producto</span>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight [text-wrap:balance]">
                {baseShortConfig.label}: virtudes, costos y compra
              </h1>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                {baseShortConfig.shortDescription}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div
                role="tablist"
                aria-label="Cambiar duración del video"
                className="inline-flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={clipMode === 'informativo'}
                  onClick={() => handleSelectClipMode('informativo', false)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    clipMode === 'informativo'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Video explicativo (26s)
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={clipMode === 'corto'}
                  onClick={() => handleSelectClipMode('corto', false)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    clipMode === 'corto'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Resumen corto (21s)
                </button>
              </div>

              {onExitCustomerView && (
                <button
                  type="button"
                  onClick={onExitCustomerView}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  Volver al editor
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-4">
              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm">
                <div className="w-full flex items-center justify-center bg-slate-900 rounded-xl overflow-hidden">
                  <div className="relative inline-flex items-center justify-center">
                    <canvas
                      ref={previewCanvasRef}
                      width={currentDims.width}
                      height={currentDims.height}
                      className="block bg-slate-950 rounded-lg w-full h-auto aspect-video"
                    />
                    {isHotspotVisible && (
                      <button
                        type="button"
                        onClick={() => handleSelectClipMode('informativo', true)}
                        title="Abrir video explicativo: virtudes, costos y cómo adquirirlo"
                        aria-label="Tocar presentaciones para abrir video explicativo completo con precios y forma de compra"
                        style={{
                          left: '4.5%',
                          width: '56%',
                          bottom: hasCofepLegend ? '6.5%' : '4.5%',
                          height: '21%',
                        }}
                        className="absolute z-10 rounded-xl border-2 border-amber-300/75 bg-amber-300/5 hover:bg-amber-300/15 hover:border-amber-200 transition-all cursor-pointer flex items-end justify-start p-1.5 group"
                      >
                        <span className="px-2 py-0.5 text-[10px] font-bold text-slate-950 bg-amber-300 rounded shadow-sm opacity-95 group-hover:opacity-100">
                          Ver virtudes y costos ↗
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t border-slate-800 space-y-3">
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-mono text-slate-300 tabular-nums w-11 shrink-0">
                      {currentTime.toFixed(1)}s
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={effectiveDurationSec}
                      step={0.1}
                      value={Math.min(currentTime, effectiveDurationSec)}
                      aria-label="Línea de tiempo del video"
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        stopPlaybackAudio();
                        setIsPlaying(false);
                        playTimeRef.current = val;
                        setCurrentTime(val);
                      }}
                      className="w-full accent-emerald-500 cursor-pointer"
                    />
                    <span className="text-xs font-mono text-slate-400 tabular-nums w-11 text-right shrink-0">
                      {effectiveDurationSec.toFixed(1)}s
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleTogglePlay}
                        disabled={!assetsReady}
                        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {isPlaying ? (
                          <>
                            <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Pausar</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Reproducir video</span>
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={handleRestart}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Inicio</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleToggleQuickMute}
                        disabled={isPlaying}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                          musicPreset !== 'none'
                            ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                            : 'bg-slate-800 text-slate-400 border border-slate-700'
                        }`}
                      >
                        {musicPreset !== 'none' ? (
                          <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>{musicPreset !== 'none' ? 'Audio activo' : 'Silenciado'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-5">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-3.5">
                <div className="flex items-center gap-2">
                  <Tag className="w-4 h-4 text-emerald-800 shrink-0" aria-hidden="true" />
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    Presentaciones y costos
                  </h2>
                </div>
                <div className="space-y-2.5">
                  {activePricing.map((item, idx) => (
                    <div
                      key={`${item.label}-${idx}`}
                      className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900">{item.label}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{item.note}</p>
                      </div>
                      <span className="font-display text-base font-bold text-emerald-800 whitespace-nowrap shrink-0">
                        {item.price}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Cómo adquirirlo hoy
                </h2>
                <div className="space-y-2.5 text-xs sm:text-sm text-slate-600">
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <p className="font-semibold text-slate-900">1. Pedido directo por WhatsApp</p>
                    <p className="mt-0.5">Número de atención: {activeOrderInfo.whatsapp}</p>
                  </div>
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                    <p className="font-semibold text-slate-900">2. Envío y formas de pago</p>
                    <p className="mt-0.5">{activeOrderInfo.deliveryNote}</p>
                    <p className="mt-1 text-slate-500">{activeOrderInfo.paymentNote}</p>
                  </div>
                </div>

                <a
                  href={whatsappOrderHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors"
                >
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  <span>Pedir {baseShortConfig.label} por WhatsApp</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>

                {hasCofepLegend && (
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Uso tópico externo · Auxiliar cosmético de masaje corporal · Este producto no es un medicamento · Si persisten las molestias, consulte a su médico.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="video-promo" className="border-b border-slate-200 bg-white">
      <div className="max-w-6xl mx-auto px-6 py-12 lg:py-16 space-y-8">
        {/* Section Heading + Product & Format Selectors */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
              <span>
                {clipMode === 'informativo'
                  ? 'Video explicativo para clientes'
                  : 'Estudio de video promocional'}
              </span>
              <span aria-hidden="true">·</span>
              <span>Gratis e instantáneo</span>
              <span aria-hidden="true">·</span>
              <span>5 escenas comerciales · {effectiveDurationSec.toFixed(0)} segundos</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight [text-wrap:balance]">
              {clipMode === 'informativo'
                ? `Explicativo: ${baseShortConfig.label} (virtudes, costos y compra)`
                : `Video comercial para ${baseShortConfig.label}`}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              {clipMode === 'informativo'
                ? 'Detalla ingredientes, modo de uso, costos por presentación y pasos directos para hacer el pedido.'
                : baseShortConfig.shortDescription}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col items-start lg:items-end gap-3 shrink-0">
            {/* Clip Mode Switcher: Short Commercial vs Full Explanatory */}
            <div>
              <p className="text-xs font-medium text-slate-500 mb-1.5 lg:text-right">
                Tipo de video
              </p>
              <div
                role="tablist"
                aria-label="Seleccionar tipo de video"
                className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={clipMode === 'corto'}
                  disabled={isExporting}
                  onClick={() => handleSelectClipMode('corto', false)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 ${
                    clipMode === 'corto'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Promo Corto (21s)
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={clipMode === 'informativo'}
                  disabled={isExporting}
                  onClick={() => handleSelectClipMode('informativo', false)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 ${
                    clipMode === 'informativo'
                      ? 'bg-emerald-800 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Info className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Explicativo: Virtudes, Costos y Compra (26s)</span>
                </button>
              </div>
            </div>

            {/* Product Switcher */}
            <div>
              <p className="text-xs font-medium text-slate-500 mb-1.5 lg:text-right">
                Producto del video
              </p>
              <div
                role="tablist"
                aria-label="Seleccionar producto para video promocional"
                className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg"
              >
                {ALL_PRODUCT_IDS.map((id) => {
                  const isActive = productId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      disabled={isExporting}
                      onClick={() => handleSelectProduct(id)}
                      className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 ${
                        isActive
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {PRODUCT_CONFIGS[id].label}
                    </button>
                  );
                })}
              </div>
              {customProductEntries.length > 0 && (
                <div className="mt-2.5">
                  <p className="text-[11px] font-medium text-emerald-800 mb-1.5 lg:text-right">
                    Productos creados desde tus etiquetas ({customProductEntries.length})
                  </p>
                  <div
                    role="tablist"
                    aria-label="Seleccionar producto personalizado para video promocional"
                    className="inline-flex flex-wrap items-center gap-1 p-1 bg-emerald-50 border border-emerald-200 rounded-lg"
                  >
                    {customProductEntries.map((entry) => {
                      const isActive = productId === entry.productId;
                      return (
                        <button
                          key={entry.productId}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          disabled={isExporting}
                          onClick={() => handleSelectProduct(entry.productId)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 ${
                            isActive
                              ? 'bg-emerald-800 text-white shadow-sm'
                              : 'text-emerald-900 hover:bg-emerald-100'
                          }`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-current opacity-80" aria-hidden="true" />
                          <span>{entry.shortConfig.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              {!isCustomerView && onOpenInTemplates && (
                <div className="mt-2 flex lg:justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      const customTplId = fromCustomPromoProductId(productId);
                      if (customTplId) {
                        onOpenInTemplates(customTplId);
                        return;
                      }
                      const match = BUILTIN_VIDEO_TEMPLATE_SEEDS.find(
                        (s) => s.videoProductId === productId
                      );
                      if (match) {
                        onOpenInTemplates(match.templateId);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800 hover:text-emerald-950 hover:underline cursor-pointer"
                  >
                    <span>Ver o subir etiqueta en Plantillas 12×18</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>

            {/* Aspect Ratio Switcher */}
            <div>
              <p className="text-xs font-medium text-slate-500 mb-1.5 lg:text-right">
                Formato de exportación
              </p>
              <div
                role="tablist"
                aria-label="Seleccionar formato de video"
                className="inline-flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg"
              >
                {(['16:9', '9:16', '1:1'] as VideoAspectMode[]).map((mode) => {
                  const isActive = aspectMode === mode;
                  return (
                    <button
                      key={mode}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      disabled={isExporting}
                      onClick={() => setAspectMode(mode)}
                      className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 ${
                        isActive
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {ASPECT_DIMENSIONS[mode].label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Main 2-Column Interactive Player & Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Live Video Canvas + Transport Bar + Audio & Voice Studio */}
          <div className="lg:col-span-7 space-y-5">
            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm">
              <div className="w-full flex items-center justify-center bg-slate-900 rounded-xl overflow-hidden">
                <div className="relative inline-flex items-center justify-center">
                  <canvas
                    ref={previewCanvasRef}
                    width={currentDims.width}
                    height={currentDims.height}
                    className={`block bg-slate-950 rounded-lg ${
                      aspectMode === '9:16'
                        ? 'max-h-[540px] w-auto aspect-9/16'
                        : aspectMode === '1:1'
                          ? 'max-h-[500px] w-auto aspect-square'
                          : 'w-full h-auto aspect-video'
                    }`}
                  />
                  {isHotspotVisible && (
                    <button
                      type="button"
                      onClick={() => handleSelectClipMode('informativo', true)}
                      title="Abrir video explicativo: virtudes, costos y cómo adquirirlo"
                      aria-label="Clic en presentaciones para abrir el video explicativo completo con costos y compra"
                      style={
                        aspectMode === '9:16'
                          ? {
                              left: '6%',
                              width: '88%',
                              bottom: hasCofepLegend ? '13%' : '11%',
                              height: '13%',
                            }
                          : {
                              left: '4.5%',
                              width: '56%',
                              bottom: hasCofepLegend ? '6.5%' : '4.5%',
                              height: '21%',
                            }
                      }
                      className="absolute z-10 rounded-xl border-2 border-amber-300/80 bg-amber-300/5 hover:bg-amber-300/15 hover:border-amber-200 transition-all cursor-pointer flex items-end justify-start p-1.5 group"
                    >
                      <span className="px-2 py-0.5 text-[10px] font-bold text-slate-950 bg-amber-300 rounded shadow-sm opacity-90 group-hover:opacity-100">
                        Clic para ver virtudes, costos y compra ↗
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Scrubber & Transport Controls */}
              <div className="mt-4 pt-4 border-t border-slate-800 space-y-3">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono text-slate-300 tabular-nums w-11 shrink-0">
                    {currentTime.toFixed(1)}s
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={effectiveDurationSec}
                    step={0.1}
                    value={Math.min(currentTime, effectiveDurationSec)}
                    disabled={isExporting}
                    aria-label="Línea de tiempo del video"
                    onChange={(e) => {
                      const val = parseFloat(e.target.value);
                      stopPlaybackAudio();
                      setIsPlaying(false);
                      playTimeRef.current = val;
                      setCurrentTime(val);
                    }}
                    className="w-full accent-emerald-500 cursor-pointer"
                  />
                  <span className="text-xs font-mono text-slate-400 tabular-nums w-11 text-right shrink-0">
                    {effectiveDurationSec.toFixed(1)}s
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleTogglePlay}
                      disabled={isExporting || !assetsReady}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {isPlaying ? (
                        <>
                          <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Pausar</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Reproducir vista previa</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleRestart}
                      disabled={isExporting}
                      aria-label="Reiniciar video"
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Inicio</span>
                    </button>

                    {clipMode === 'corto' && (
                      <button
                        type="button"
                        onClick={handleGenerateDifferentVideo}
                        disabled={isExporting || !assetsReady}
                        title="Cambia orden de escenas, estilo visual, transiciones, enfoque de textos y música sin costo de IA"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-amber-950 bg-amber-300 hover:bg-amber-200 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Generar otro video diferente</span>
                      </button>
                    )}

                    {clipMode === 'corto' && variantIndex > 0 && (
                      <button
                        type="button"
                        onClick={handleResetOriginalVideo}
                        disabled={isExporting}
                        className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <span>Original</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleToggleQuickMute}
                      disabled={isExporting || isPlaying}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 ${
                        musicPreset !== 'none'
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                          : 'bg-slate-800 text-slate-400 border border-slate-700'
                      }`}
                    >
                      {musicPreset !== 'none' ? (
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {musicPreset === 'none'
                          ? 'Sin música'
                          : MUSIC_PRESETS.find((p) => p.id === musicPreset)?.label}
                      </span>
                    </button>
                  </div>

                  <span className="text-xs text-slate-400 tabular-nums">
                    {currentDims.width} × {currentDims.height} px · {activeVariant.visualStyleLabel} · Sin costo IA
                  </span>
                </div>

                {/* Direct Connection from Short Presentations to Full Explanatory Video */}
                <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2.5">
                  <p className="text-xs text-slate-300">
                    {clipMode === 'corto'
                      ? 'Las presentaciones de la Escena 5 enlazan al video explicativo (virtudes, costos y compra).'
                      : 'Viendo el video explicativo completo con virtudes, costos y compra directa.'}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {clipMode === 'corto' ? (
                      <button
                        type="button"
                        disabled={isExporting}
                        onClick={() => handleSelectClipMode('informativo', true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-950 bg-amber-300 hover:bg-amber-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <span>Abrir video explicativo</span>
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isExporting}
                        onClick={() => handleSelectClipMode('corto', false)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <span>Volver al promo corto (21s)</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleCopyCustomerLink}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-200 bg-emerald-950 hover:bg-emerald-900 border border-emerald-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {linkCopied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                          <span>Enlace copiado</span>
                        </>
                      ) : (
                        <>
                          <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Copiar enlace cliente</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Music Selection & Custom Track Panel */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Music className="w-4 h-4 text-emerald-800 shrink-0" aria-hidden="true" />
                  <h2 className="font-display text-sm font-semibold text-slate-900">
                    Música de fondo del comercial
                  </h2>
                </div>
                <div className="flex items-center gap-2.5">
                  <label
                    htmlFor="promo-music-volume"
                    className="text-xs font-medium text-slate-600 whitespace-nowrap"
                  >
                    Volumen música
                  </label>
                  <input
                    id="promo-music-volume"
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={musicVolume}
                    disabled={isExporting || musicPreset === 'none'}
                    onChange={(e) => setMusicVolume(parseFloat(e.target.value))}
                    className="w-24 accent-emerald-700 cursor-pointer disabled:opacity-40"
                  />
                  <span className="text-xs font-mono text-slate-600 tabular-nums w-9 text-right">
                    {Math.round(musicVolume * 100)}%
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {MUSIC_PRESETS.map((preset) => {
                  const isSelected = musicPreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={isExporting || isPlaying}
                      onClick={() => handleSelectMusicPreset(preset.id)}
                      className={`text-left px-3.5 py-2.5 rounded-xl border transition-colors cursor-pointer disabled:opacity-60 ${
                        isSelected
                          ? 'bg-white border-emerald-700 shadow-xs'
                          : 'bg-white/70 border-slate-200 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-xs font-semibold ${
                            isSelected ? 'text-emerald-900' : 'text-slate-800'
                          }`}
                        >
                          {preset.label}
                        </span>
                        {isSelected && (
                          <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500 leading-snug">
                        {preset.description}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <input
                  ref={musicFileInputRef}
                  type="file"
                  accept="audio/*,.mp3,.wav,.m4a,.ogg"
                  onChange={handleCustomMusicUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isExporting || isPlaying}
                  onClick={() => musicFileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5 text-emerald-800" aria-hidden="true" />
                  <span>
                    {customMusicMeta ? 'Cambiar pista MP3 / WAV' : 'Subir mi propia música (MP3 / WAV)'}
                  </span>
                </button>

                {customMusicMeta ? (
                  <span className="text-xs font-medium text-emerald-900 truncate max-w-xs">
                    Pista cargada: {customMusicMeta.name} ({customMusicMeta.durationSec.toFixed(1)}s)
                  </span>
                ) : (
                  musicPreset === 'custom' && (
                    <span className="text-xs text-amber-700">
                      Sube un archivo de audio para escuchar tu música propia.
                    </span>
                  )
                )}
              </div>

              {customMusicError && (
                <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {customMusicError}
                </p>
              )}
            </div>

            {/* Commercial Voiceover Panel */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Mic className="w-4 h-4 text-emerald-800 shrink-0" aria-hidden="true" />
                  <h2 className="font-display text-sm font-semibold text-slate-900">
                    Voz comercial promocional ({productConfig.label})
                  </h2>
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useVoice}
                    disabled={isExporting || isPlaying}
                    onChange={(e) => setUseVoice(e.target.checked)}
                    className="w-4 h-4 accent-emerald-700 rounded cursor-pointer"
                  />
                  <span>Incluir locución en el video</span>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="promo-voice-select"
                    className="block text-xs font-medium text-slate-600"
                  >
                    Estilo de locutor comercial
                  </label>
                  <select
                    id="promo-voice-select"
                    value={voiceId}
                    disabled={isExporting || isGeneratingVoice}
                    onChange={(e) => setVoiceId(e.target.value as VoiceOptionId)}
                    className="w-full px-3 py-2 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
                  >
                    {VOICE_OPTIONS.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-slate-600">
                    Estado de la locución
                  </span>
                  <div className="px-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50 text-slate-700 truncate">
                    {activeVoiceBuffer && activeVoiceLabel
                      ? `Lista: ${activeVoiceLabel}`
                      : 'Sin audio generado aún — genera o sube tu voz'}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="promo-voice-script"
                    className="block text-xs font-medium text-slate-600"
                  >
                    Guion de locución (puedes editarlo antes de generar)
                  </label>
                  <span className="text-xs font-mono text-slate-400 tabular-nums">
                    {activeVoiceScript.length}/1800
                  </span>
                </div>
                <textarea
                  id="promo-voice-script"
                  rows={3}
                  maxLength={1800}
                  value={activeVoiceScript}
                  disabled={isExporting || isGeneratingVoice}
                  onChange={(e) =>
                    setVoiceScripts((prev) => ({
                      ...prev,
                      [voiceCacheKey]: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 text-xs sm:text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700 leading-relaxed"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleGenerateVoice}
                  disabled={isExporting || isGeneratingVoice || isPlaying}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {isGeneratingVoice ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      <span>Generando voz comercial...</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {activeVoiceBuffer ? 'Regenerar voz comercial' : 'Generar voz comercial'}
                      </span>
                    </>
                  )}
                </button>

                <input
                  ref={voiceFileInputRef}
                  type="file"
                  accept="audio/*,.mp3,.wav,.m4a,.ogg"
                  onChange={handleCustomVoiceUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isExporting || isGeneratingVoice || isPlaying}
                  onClick={() => voiceFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Subir mi propia voz</span>
                </button>

                {activeVoiceBuffer && (
                  <button
                    type="button"
                    disabled={isExporting || isPlaying}
                    onClick={handleToggleAuditionVoice}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-900 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {isAuditioningVoice ? (
                      <>
                        <Square className="w-3 h-3" aria-hidden="true" />
                        <span>Detener voz</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Escuchar solo voz</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {voiceError && (
                <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {voiceError}
                </p>
              )}

              <p className="text-xs text-slate-500 leading-relaxed">
                Cuando la locución está activa, la música reduce su volumen automáticamente mientras habla el locutor para que el mensaje comercial se escuche con total claridad.
              </p>
            </div>
          </div>

          {/* Right: Scene Selector + Custom CTA Copy + Export Action */}
          <div className="lg:col-span-5 space-y-5">
            {/* 5-Scene Interactive Storyboard */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-sm font-semibold text-slate-900">
                    Escenas incluidas ({baseShortConfig.label})
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {clipMode === 'informativo'
                      ? 'Guion explicativo · Virtudes, ingredientes, costos y compra'
                      : variantIndex === 0
                        ? 'Versión #1 (Original)'
                        : `Variante #${variantIndex + 1} · ${activeVariant.variantLabel}`}{' '}
                    · {activeVariant.transitionLabel}
                  </p>
                </div>
                {clipMode === 'corto' && (
                  <button
                    type="button"
                    onClick={handleGenerateDifferentVideo}
                    disabled={isExporting || !assetsReady}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-900 bg-emerald-100 hover:bg-emerald-200 disabled:opacity-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Otro video (gratis)</span>
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {activeVariant.scenes.map((scene, index) => {
                  const isCurrent = index === activeSceneIndex;
                  return (
                    <button
                      key={`${variantIndex}-${scene.id}-${index}`}
                      type="button"
                      disabled={isExporting}
                      onClick={() => handleJumpToScene(scene)}
                      className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-colors cursor-pointer disabled:opacity-60 ${
                        isCurrent
                          ? 'bg-white border-emerald-700 shadow-xs'
                          : 'bg-white/70 border-slate-200 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span
                          className={`font-semibold ${
                            isCurrent ? 'text-emerald-800' : 'text-slate-700'
                          }`}
                        >
                          0{index + 1}. {scene.tag}
                        </span>
                        <span className="font-mono text-slate-500 tabular-nums shrink-0">
                          {scene.startSec.toFixed(1)}s –{' '}
                          {(index === activeVariant.scenes.length - 1
                            ? effectiveDurationSec
                            : scene.endSec
                          ).toFixed(1)}
                          s
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600 line-clamp-1">
                        {scene.id === 'cta' ? activeCta.headline : scene.title}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Editable CTA Copy */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3.5">
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Personaliza el llamado a comprar (Escena 5)
              </h2>

              <div className="space-y-1.5">
                <label
                  htmlFor="promo-cta-headline"
                  className="block text-xs font-medium text-slate-600"
                >
                  Título de cierre
                </label>
                <input
                  id="promo-cta-headline"
                  type="text"
                  value={activeCta.headline}
                  disabled={isExporting}
                  onChange={(e) => updateActiveCta({ headline: e.target.value })}
                  className="w-full px-3 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="promo-cta-subtext"
                  className="block text-xs font-medium text-slate-600"
                >
                  Subtítulo o mensaje de pedido (WhatsApp / tienda)
                </label>
                <input
                  id="promo-cta-subtext"
                  type="text"
                  value={activeCta.subtext}
                  disabled={isExporting}
                  onChange={(e) => updateActiveCta({ subtext: e.target.value })}
                  className="w-full px-3 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="promo-cta-btn"
                  className="block text-xs font-medium text-slate-600"
                >
                  Texto del botón en video
                </label>
                <input
                  id="promo-cta-btn"
                  type="text"
                  value={activeCta.buttonText}
                  disabled={isExporting}
                  onChange={(e) => updateActiveCta({ buttonText: e.target.value })}
                  className="w-full px-3 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
                />
              </div>
            </div>

            {/* Editable Pricing, Order Info & Shareable Customer Video Link */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Link2 className="w-4 h-4 text-emerald-800 shrink-0" aria-hidden="true" />
                  <h2 className="font-display text-sm font-semibold text-slate-900">
                    Costos, compra y enlace del video explicativo
                  </h2>
                </div>
                {onEnterCustomerPreview && (
                  <button
                    type="button"
                    onClick={() => {
                      handleSelectClipMode('informativo', false);
                      onEnterCustomerPreview();
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:text-emerald-950 cursor-pointer whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ver como cliente</span>
                  </button>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-600">
                  Costos por presentación (se muestran en el video explicativo)
                </p>
                <div className="space-y-2">
                  {activePricing.map((item, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2">
                      <input
                        type="text"
                        value={item.label}
                        disabled={isExporting}
                        aria-label={`Presentación ${idx + 1}`}
                        onChange={(e) => updatePricingItem(idx, { label: e.target.value })}
                        className="col-span-7 px-2.5 py-1.5 text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
                      />
                      <input
                        type="text"
                        value={item.price}
                        disabled={isExporting}
                        aria-label={`Precio ${idx + 1}`}
                        onChange={(e) => updatePricingItem(idx, { price: e.target.value })}
                        className="col-span-5 px-2.5 py-1.5 text-xs font-semibold text-emerald-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label
                    htmlFor="promo-order-whatsapp"
                    className="block text-xs font-medium text-slate-600"
                  >
                    WhatsApp de pedidos
                  </label>
                  <input
                    id="promo-order-whatsapp"
                    type="text"
                    value={activeOrderInfo.whatsapp}
                    disabled={isExporting}
                    onChange={(e) => updateOrderInfo({ whatsapp: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="promo-order-delivery"
                    className="block text-xs font-medium text-slate-600"
                  >
                    Nota de envío / entrega
                  </label>
                  <input
                    id="promo-order-delivery"
                    type="text"
                    value={activeOrderInfo.deliveryNote}
                    disabled={isExporting}
                    onChange={(e) => updateOrderInfo({ deliveryNote: e.target.value })}
                    className="w-full px-2.5 py-1.5 text-xs text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-700"
                  />
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2">
                <span className="block text-xs font-semibold text-slate-800">
                  Enlace compartible para WhatsApp, TikTok o Facebook
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={customerShareUrl}
                    aria-label="Enlace directo al video explicativo para clientes"
                    onFocus={(e) => e.currentTarget.select()}
                    className="w-full px-2.5 py-1.5 text-xs font-mono text-slate-600 bg-slate-50 border border-slate-200 rounded-lg truncate"
                  />
                  <button
                    type="button"
                    onClick={handleCopyCustomerLink}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {linkCopied ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copiar enlace</span>
                      </>
                    )}
                  </button>
                </div>
                {isCustomPromoProductId(productId) ? (
                  <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 leading-relaxed">
                    Este espacio corresponde a un producto subido en tus etiquetas: las imágenes son privadas de tu estudio, así que exporta el video en 16:9, 9:16 o 1:1 para compartirlo por WhatsApp o redes.
                  </p>
                ) : (
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Al abrir este enlace, tu cliente verá directo el video explicativo de 26s, los costos por presentación y el botón para pedir por WhatsApp.
                  </p>
                )}
              </div>
            </div>

            {/* Export Button & Status */}
            <div className="space-y-2.5">
              {!isExporting ? (
                <button
                  type="button"
                  onClick={handleExportVideo}
                  disabled={!assetsReady}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-emerald-800 hover:bg-emerald-900 disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
                >
                  <Film className="w-4 h-4" aria-hidden="true" />
                  <span>
                    Descargar {clipMode === 'informativo' ? 'video explicativo' : 'video'}{' '}
                    {baseShortConfig.label} ({ASPECT_DIMENSIONS[aspectMode].label})
                  </span>
                </button>
              ) : (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold text-emerald-950 tabular-nums">
                    <span>Renderizando video en alta definición...</span>
                    <span>{exportProgress}%</span>
                  </div>
                  <div className="w-full h-2 bg-emerald-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-700 transition-all duration-150"
                      style={{ width: `${exportProgress}%` }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleCancelExport}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-900 hover:text-emerald-950 cursor-pointer"
                  >
                    <Square className="w-3 h-3" aria-hidden="true" />
                    <span>Cancelar exportación</span>
                  </button>
                </div>
              )}

              {exportSuccess && (
                <div className="flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg">
                  <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{exportSuccess}</span>
                </div>
              )}

              {exportError && (
                <div className="px-3.5 py-2.5 text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg">
                  {exportError}
                </div>
              )}

              <p className="text-xs text-slate-500 leading-relaxed">
                La exportación graba los {effectiveDurationSec.toFixed(0)} segundos en tiempo real directamente en tu navegador (incluyendo la música elegida y tu locución comercial) sin marcas de agua externas ni costos adicionales.
              </p>
            </div>
          </div>
        </div>

        <ExternalVideosPanel
          productId={productId}
          productLabel={baseShortConfig.label}
        />
      </div>
    </section>
  );
}
