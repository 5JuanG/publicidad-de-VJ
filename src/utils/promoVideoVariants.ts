/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { MusicPresetId } from './promoAudioEngine';
import type { PresentationPriceItem } from './productCommercialDetails';

export type VideoStylePreset =
  | 'editorial'
  | 'cinematic-split'
  | 'impact-kinetic'
  | 'minimal-glass';

export type VideoTransitionMode =
  | 'crossfade'
  | 'slide-left'
  | 'zoom-burst'
  | 'curtain-wipe';

export type BuiltinPromoProductId =
  | 'spray'
  | 'gel'
  | 'keratex'
  | 'johnyboy'
  | 'fungiderm'
  | 'inhalador'
  | 'pulmonar';

export type PromoProductId = BuiltinPromoProductId | `custom:${string}`;

export function isCustomPromoProductId(id: string): id is `custom:${string}` {
  return id.startsWith('custom:');
}

export type BuiltinSceneImageKey =
  | 'sprayBottle'
  | 'botanical'
  | 'elderly'
  | 'athlete'
  | 'family'
  | 'keratexLineup'
  | 'keratexTarro'
  | 'keratexGotero'
  | 'keratexTubo'
  | 'johnyBoyBanner'
  | 'johnyBoyJar'
  | 'johnyBoyWoman'
  | 'johnyBoyMan'
  | 'fungidermLabel'
  | 'fungidermPomada'
  | 'fungidermTalco'
  | 'fungidermSpray'
  | 'fungidermSulfato'
  | 'inhalerTube'
  | 'pulmonarTubo5'
  | 'pulmonarAmbar50'
  | 'pulmonarAmbar100'
  | 'pulmonarAbierto';

export type CustomSceneImageKey = 'customProduct' | 'customLabel';

export type SceneImageKey = BuiltinSceneImageKey | CustomSceneImageKey;

export interface ProtocolStep {
  step: string;
  title: string;
  detail: string;
}

export interface GalleryCardSpec {
  imageKey: SceneImageKey;
  label: string;
}

export interface PromoScene {
  id: string;
  startSec: number;
  endSec: number;
  tag: string;
  title: string;
  subtitle: string;
  virtues: string[];
  imageKey: SceneImageKey;
  secondaryImageKey?: SceneImageKey;
  galleryCards?: GalleryCardSpec[];
  fitMode?:
    | 'cover'
    | 'contain-card'
    | 'protocol-split'
    | 'lineup-grid'
    | 'cutout-hero'
    | 'cutout-trio'
    | 'ingredients-grid'
    | 'pricing-grid';
  ingredientsList?: Array<{ name: string; role: string }>;
  protocolSteps?: ProtocolStep[];
  pricingItems?: PresentationPriceItem[];
  zoomFrom: number;
  zoomTo: number;
  panXFrom: number;
  panXTo: number;
  panYFrom: number;
  panYTo: number;
}

export interface CtaCopyState {
  headline: string;
  subtext: string;
  buttonText: string;
}

export interface PromoProductConfig {
  label: string;
  shortDescription: string;
  brandPrimary: string;
  brandPrimaryColor: string;
  brandSecondary: string;
  brandSecondaryColor: string;
  accentColor: string;
  accentTextColor: string;
  dotColor: string;
  scrimTopRgb: string;
  scrimBottomRgb: string;
  bgHex: string;
  filePrefix: string;
  defaultCta: CtaCopyState;
  scenes: PromoScene[];
}

export interface PaletteVariant {
  name: string;
  accentColor: string;
  accentTextColor: string;
  dotColor: string;
  scrimTopRgb: string;
  scrimBottomRgb: string;
  bgHex: string;
  stepColor: string;
}

export interface ResolvedVideoVariant {
  variantIndex: number;
  variantLabel: string;
  visualStyle: VideoStylePreset;
  visualStyleLabel: string;
  transitionMode: VideoTransitionMode;
  transitionLabel: string;
  suggestedMusicPreset: Exclude<MusicPresetId, 'none' | 'custom'>;
  palette: PaletteVariant;
  scenes: PromoScene[];
  cta: CtaCopyState;
}

const STYLE_CYCLE: Array<{ id: VideoStylePreset; label: string }> = [
  { id: 'editorial', label: 'Editorial Clásico' },
  { id: 'cinematic-split', label: 'Cine con Marco' },
  { id: 'impact-kinetic', label: 'Promo Impacto' },
  { id: 'minimal-glass', label: 'Tarjeta Cristal' },
];

const TRANSITION_CYCLE: Array<{ id: VideoTransitionMode; label: string }> = [
  { id: 'crossfade', label: 'Disolvencia suave' },
  { id: 'slide-left', label: 'Deslizamiento lateral' },
  { id: 'zoom-burst', label: 'Zoom dinámico' },
  { id: 'curtain-wipe', label: 'Barrido limpio' },
];

const MUSIC_CYCLE: Array<Exclude<MusicPresetId, 'none' | 'custom'>> = [
  'corporativo',
  'energetico',
  'relajante',
];

const PALETTES_BY_PRODUCT: Record<BuiltinPromoProductId, PaletteVariant[]> = {
  spray: [
    {
      name: 'Esmeralda Balsámico',
      accentColor: '#10b981',
      accentTextColor: '#042f2e',
      dotColor: '#34d399',
      scrimTopRgb: '4, 24, 15',
      scrimBottomRgb: '3, 18, 12',
      bgHex: '#051f14',
      stepColor: '#065f46',
    },
    {
      name: 'Verde Alto Rendimiento',
      accentColor: '#a3e635',
      accentTextColor: '#1a2e05',
      dotColor: '#bef264',
      scrimTopRgb: '10, 24, 12',
      scrimBottomRgb: '7, 19, 9',
      bgHex: '#0a1c0b',
      stepColor: '#3f6212',
    },
    {
      name: 'Menta Deportiva',
      accentColor: '#2dd4bf',
      accentTextColor: '#042f2e',
      dotColor: '#5eead4',
      scrimTopRgb: '5, 25, 24',
      scrimBottomRgb: '4, 20, 20',
      bgHex: '#051c1b',
      stepColor: '#0f766e',
    },
  ],
  gel: [
    {
      name: 'Esmeralda Clásico',
      accentColor: '#10b981',
      accentTextColor: '#042f2e',
      dotColor: '#34d399',
      scrimTopRgb: '6, 20, 14',
      scrimBottomRgb: '4, 18, 12',
      bgHex: '#071b13',
      stepColor: '#065f46',
    },
    {
      name: 'Menta Refrescante',
      accentColor: '#2dd4bf',
      accentTextColor: '#042f2e',
      dotColor: '#5eead4',
      scrimTopRgb: '7, 26, 26',
      scrimBottomRgb: '5, 22, 22',
      bgHex: '#061a1b',
      stepColor: '#0f766e',
    },
    {
      name: 'Lima Deportivo',
      accentColor: '#a3e635',
      accentTextColor: '#1a2e05',
      dotColor: '#bef264',
      scrimTopRgb: '12, 22, 10',
      scrimBottomRgb: '8, 18, 8',
      bgHex: '#0d1a0b',
      stepColor: '#3f6212',
    },
  ],
  keratex: [
    {
      name: 'Lima & Azul',
      accentColor: '#a3e635',
      accentTextColor: '#0f172a',
      dotColor: '#bef264',
      scrimTopRgb: '14, 24, 58',
      scrimBottomRgb: '11, 19, 46',
      bgHex: '#0f172a',
      stepColor: '#1e3a8a',
    },
    {
      name: 'Magenta Clínico',
      accentColor: '#e879f9',
      accentTextColor: '#2e1065',
      dotColor: '#f0abfc',
      scrimTopRgb: '28, 14, 46',
      scrimBottomRgb: '20, 10, 36',
      bgHex: '#180c2c',
      stepColor: '#86198f',
    },
    {
      name: 'Cian Precisión',
      accentColor: '#38bdf8',
      accentTextColor: '#082f49',
      dotColor: '#7dd3fc',
      scrimTopRgb: '10, 24, 48',
      scrimBottomRgb: '8, 18, 38',
      bgHex: '#09152c',
      stepColor: '#0369a1',
    },
  ],
  johnyboy: [
    {
      name: 'Rosa Facial',
      accentColor: '#be185d',
      accentTextColor: '#ffffff',
      dotColor: '#f9a8d4',
      scrimTopRgb: '34, 14, 28',
      scrimBottomRgb: '24, 10, 21',
      bgHex: '#1f0d1b',
      stepColor: '#be185d',
    },
    {
      name: 'Fucsia Vibrante',
      accentColor: '#ec4899',
      accentTextColor: '#ffffff',
      dotColor: '#fbcfe8',
      scrimTopRgb: '24, 16, 40',
      scrimBottomRgb: '18, 12, 32',
      bgHex: '#170f28',
      stepColor: '#db2777',
    },
    {
      name: 'Azul & Rosa Unisex',
      accentColor: '#60a5fa',
      accentTextColor: '#0f172a',
      dotColor: '#93c5fd',
      scrimTopRgb: '15, 23, 42',
      scrimBottomRgb: '10, 16, 32',
      bgHex: '#0f172a',
      stepColor: '#1d4ed8',
    },
  ],
  fungiderm: [
    {
      name: 'Dorado Botánico',
      accentColor: '#facc15',
      accentTextColor: '#1e1b09',
      dotColor: '#fde047',
      scrimTopRgb: '18, 28, 18',
      scrimBottomRgb: '10, 20, 14',
      bgHex: '#0f1d13',
      stepColor: '#dc2626',
    },
    {
      name: 'Rojo Acción',
      accentColor: '#f87171',
      accentTextColor: '#450a0a',
      dotColor: '#fca5a5',
      scrimTopRgb: '26, 16, 16',
      scrimBottomRgb: '18, 11, 11',
      bgHex: '#180e0e',
      stepColor: '#b91c1c',
    },
    {
      name: 'Verde Herbal',
      accentColor: '#4ade80',
      accentTextColor: '#052e16',
      dotColor: '#86efac',
      scrimTopRgb: '12, 26, 18',
      scrimBottomRgb: '8, 18, 13',
      bgHex: '#0a1911',
      stepColor: '#15803d',
    },
  ],
  inhalador: [
    {
      name: 'Menta Eucalipto',
      accentColor: '#34d399',
      accentTextColor: '#022c22',
      dotColor: '#6ee7b7',
      scrimTopRgb: '8, 28, 22',
      scrimBottomRgb: '6, 22, 18',
      bgHex: '#071d17',
      stepColor: '#065f46',
    },
    {
      name: 'Frescura Cítrica',
      accentColor: '#bef264',
      accentTextColor: '#1a2e05',
      dotColor: '#d9f99d',
      scrimTopRgb: '10, 26, 20',
      scrimBottomRgb: '7, 19, 15',
      bgHex: '#091a14',
      stepColor: '#15803d',
    },
    {
      name: 'Azul Respiración',
      accentColor: '#38bdf8',
      accentTextColor: '#082f49',
      dotColor: '#7dd3fc',
      scrimTopRgb: '8, 24, 38',
      scrimBottomRgb: '6, 18, 30',
      bgHex: '#071625',
      stepColor: '#0369a1',
    },
  ],
  pulmonar: [
    {
      name: 'Celeste Pulmonar',
      accentColor: '#38bdf8',
      accentTextColor: '#082f49',
      dotColor: '#7dd3fc',
      scrimTopRgb: '7, 25, 36',
      scrimBottomRgb: '6, 20, 30',
      bgHex: '#071c26',
      stepColor: '#0369a1',
    },
    {
      name: 'Cian Aire Puro',
      accentColor: '#22d3ee',
      accentTextColor: '#083344',
      dotColor: '#67e8f9',
      scrimTopRgb: '8, 28, 38',
      scrimBottomRgb: '6, 21, 30',
      bgHex: '#061a24',
      stepColor: '#0e7490',
    },
    {
      name: 'Ámbar & Menta',
      accentColor: '#fbbf24',
      accentTextColor: '#451a03',
      dotColor: '#fde68a',
      scrimTopRgb: '20, 24, 34',
      scrimBottomRgb: '12, 18, 28',
      bgHex: '#0f1722',
      stepColor: '#0369a1',
    },
  ],
};

interface NarrativeTemplate {
  name: string;
  /** Indices into baseConfig.scenes[0..3] before the final CTA scene (index 4). */
  order: [number, number, number, number];
  /** Optional headline/tag/subtitle overrides keyed by base scene index (0..4). */
  overrides: Record<
    number,
    {
      tag?: string;
      title?: string;
      subtitle?: string;
      virtues?: string[];
    }
  >;
  cta: CtaCopyState;
}

const CUSTOM_PRODUCT_PALETTES: PaletteVariant[] = [
  {
    name: 'Esmeralda VJ.Lab',
    accentColor: '#10b981',
    accentTextColor: '#042f2e',
    dotColor: '#34d399',
    scrimTopRgb: '4, 24, 15',
    scrimBottomRgb: '3, 18, 12',
    bgHex: '#051f14',
    stepColor: '#065f46',
  },
  {
    name: 'Turquesa Fresco',
    accentColor: '#2dd4bf',
    accentTextColor: '#042f2e',
    dotColor: '#5eead4',
    scrimTopRgb: '6, 26, 28',
    scrimBottomRgb: '4, 20, 22',
    bgHex: '#051d1f',
    stepColor: '#0f766e',
  },
  {
    name: 'Ámbar Estudio',
    accentColor: '#f59e0b',
    accentTextColor: '#1c1917',
    dotColor: '#fbbf24',
    scrimTopRgb: '28, 19, 8',
    scrimBottomRgb: '20, 14, 6',
    bgHex: '#1a1207',
    stepColor: '#b45309',
  },
];

const NARRATIVE_TEMPLATES: Record<BuiltinPromoProductId, NarrativeTemplate[]> = {
  spray: [
    {
      name: 'Enfoque Atletas de Alto Rendimiento',
      order: [1, 2, 3, 0],
      overrides: {
        1: {
          tag: 'ATLETAS DE ALTO RENDIMIENTO',
          title: 'Recuperación y masaje tras entrenamiento exigente',
          subtitle: 'Auxiliar tópico en rocío que brinda sensación refrescante en sobrecarga muscular y calambres.',
        },
        2: {
          tag: '7 INGREDIENTES BOTÁNICOS',
          title: 'Árnica, gaulteria, mentol, eucalipto, alcanfor, clavo y ajo',
          subtitle: 'Alta concentración herbolaria que actúa al contacto sin sensación grasosa.',
        },
        3: {
          tag: 'BIENESTAR CORPORAL · COFEPRIS',
          title: 'Masaje reconfortante en articulaciones y músculos fatigados',
          subtitle: 'Uso tópico externo para descanso físico; no es un medicamento.',
        },
      },
      cta: {
        headline: 'Spray Balsámico del Viejito John',
        subtext: 'Auxiliar de masaje deportivo · 7 extractos naturales · ¡Pídelo hoy!',
        buttonText: '¡Adquiérelo hoy!',
      },
    },
    {
      name: 'Enfoque 7 Extractos Botánicos',
      order: [2, 0, 1, 3],
      overrides: {
        2: {
          tag: '100% NATURAL · ALTA CONCENTRACIÓN',
          title: 'El poder combinado de 7 extractos botánicos',
          subtitle: 'Árnica, gaulteria, mentol, eucalipto, alcanfor, clavo y ajo en práctico rocío.',
        },
        0: {
          tag: 'PRÁCTICO FORMATO EN SPRAY',
          title: 'Rocía directo sin ensuciarte las manos',
          subtitle: 'Ideal para llevar en la maleta del gimnasio, bolso o botiquín familiar.',
        },
        1: {
          tag: 'RUTINA DEPORTIVA Y ACTIVA',
          title: 'Usado por atletas tras jornadas de alto esfuerzo',
        },
      },
      cta: {
        headline: 'Frescura herbolaria al instante en cada rocío',
        subtext: 'Uso externo · Árnica, gaulteria, mentol, eucalipto, alcanfor, clavo y ajo',
        buttonText: '¡Pide el tuyo!',
      },
    },
    {
      name: 'Enfoque Masaje Muscular y Articular',
      order: [3, 1, 2, 0],
      overrides: {
        3: {
          tag: 'MASAJE RECONFORTE CORPORAL',
          title: 'Descanso para rigidez articular, espalda y piernas',
          subtitle: 'Brinda sensación de frescura y bienestar en zonas cansadas o con calambres.',
        },
        1: {
          tag: 'RESPALDO EN ALTO RENDIMIENTO',
          title: 'Acompaña el esfuerzo físico de atletas y adultos activos',
        },
        2: {
          tag: 'FÓRMULA TRADICIONAL VJ.LAB',
          title: '7 ingredientes naturales en un solo spray',
        },
      },
      cta: {
        headline: 'Cuida tus músculos y articulaciones día a día',
        subtext: 'Spray Balsámico Viejito John · Uso tópico externo · Calidad VJ.Lab',
        buttonText: '¡Ordénalo ahora!',
      },
    },
  ],
  gel: [
    {
      name: 'Enfoque Masaje Articular y Muscular',
      order: [1, 2, 0, 3],
      overrides: {
        1: {
          tag: 'MASAJE EN RODILLAS Y ESPALDA',
          title: 'Descanso y confort desde la primera aplicación',
          subtitle:
            'Auxiliar cosmético para masaje en articulaciones y zonas con rigidez, sin sensación grasosa.',
        },
        2: {
          tag: 'RUTINA POST-ENTRENO',
          title: 'Ideal tras el entrenamiento o esfuerzo físico',
          subtitle:
            'Brinda sensación refrescante en hombros, cuello, espalda y piernas fatigadas.',
        },
        0: {
          tag: '7 EXTRACTOS BOTÁNICOS',
          title: 'Árnica, gaulteria, mentol, eucalipto, alcanfor, clavo y ajo',
          virtues: ['Fórmula herbal', 'Efecto frío-calor'],
        },
      },
      cta: {
        headline: 'Gel Balsámico del Viejito John',
        subtext:
          '90, 180, 300 y 700 grs · Auxiliar de masaje corporal · No es un medicamento',
        buttonText: '¡Pide tu Gel hoy!',
      },
    },
    {
      name: 'Enfoque 4 Presentaciones',
      order: [3, 0, 1, 2],
      overrides: {
        3: {
          tag: 'PARA CASA, GIMNASIO O FAMILIA',
          title: 'Desde bolsillo de 90 grs hasta tarro familiar 700 grs',
          subtitle: 'El tamaño práctico para llevar en tu mochila o tener siempre en casa.',
        },
        0: {
          tag: 'TEXTURA EN GEL DE RÁPIDA ABSORCIÓN',
          title: 'No mancha tu ropa y refresca al contacto',
        },
      },
      cta: {
        headline: 'Elige tu tamaño ideal de Gel Viejito John',
        subtext: '90, 180, 300 o 700 grs · Uso tópico externo · Calidad VJ.Lab',
        buttonText: '¡Quiero el mío!',
      },
    },
    {
      name: 'Enfoque Atleta & Bienestar',
      order: [2, 0, 3, 1],
      overrides: {
        2: {
          tag: 'MASAJE DEPORTIVO Y ACTIVO',
          title: 'Relajación muscular en cada jornada exigente',
          subtitle: 'Auxiliar tópico utilizado por deportistas, personas activas y adultos mayores.',
        },
        1: {
          tag: 'BIENESTAR DIARIO COFEPRIS',
          title: 'Masaje reconfortante para toda tu familia',
        },
      },
      cta: {
        headline: 'Siente el respaldo herbal de Viejito John',
        subtext: '7 extractos naturales · Auxiliar de masaje corporal · Uso externo',
        buttonText: '¡Ordénalo ahora!',
      },
    },
  ],
  keratex: [
    {
      name: 'Enfoque Problema y Solución',
      order: [2, 1, 3, 0],
      overrides: {
        2: {
          tag: '¿HONGOS EN LAS UÑAS?',
          title: 'Gotero de absorción rápida directo en la uña',
          subtitle: 'Penetra con precisión sin ardor, sin dolor y sin manchar tu piel.',
        },
        1: {
          tag: 'CALLOS, VERRUGAS Y MEZQUINOS',
          title: 'Pomada en tarro que suaviza desde la raíz',
        },
        3: {
          tag: 'HIGIENE TOTAL AL APLICAR',
          title: 'Tubo aplicador sin contacto directo con tus dedos',
        },
        0: {
          tag: 'LÍNEA COMPLETA KERATEX',
          title: 'Tres soluciones prácticas para uñas y piel sana',
        },
      },
      cta: {
        headline: 'Uñas limpias y piel libre de callos',
        subtext: 'No arde, no quema y no mancha · Tarro, Gotero o Tubo',
        buttonText: '¡Elige Keratex hoy!',
      },
    },
    {
      name: 'Enfoque Sin Contacto ni Ardor',
      order: [3, 2, 0, 1],
      overrides: {
        3: {
          tag: 'APLICACIÓN LIMPIA Y PRECISA',
          title: 'Sin tocar la zona afectada directamente',
          subtitle: 'El tubo aplicador dosifica justo donde lo necesitas con máxima comodidad.',
        },
        0: {
          tag: 'TRES FORMATOS VJ.LAB',
          title: 'Tarro 20 g, Gotero líquido y Tubo aplicador',
        },
      },
      cta: {
        headline: 'Resultados visibles con constancia diaria',
        subtext: 'Sin dolor ni ardor · Pide tu presentación Keratex favorita',
        buttonText: '¡Solicítalo hoy!',
      },
    },
    {
      name: 'Enfoque Cuidado Integral',
      order: [1, 3, 2, 0],
      overrides: {
        1: {
          tag: 'SUAVIZA Y LUBRICA',
          title: 'Combate callosidades difíciles paso a paso',
        },
        2: {
          tag: 'ACCIÓN LÍQUIDA PROFUNDA',
          title: 'Ideal para uñas engrosadas o con micosis',
        },
      },
      cta: {
        headline: 'Confía en la eficacia práctica de Keratex',
        subtext: 'Disponible en 3 formatos para cada necesidad · VJ.Lab',
        buttonText: '¡Adquiérelo ahora!',
      },
    },
  ],
  johnyboy: [
    {
      name: 'Enfoque Rutina Nocturna',
      order: [3, 1, 2, 0],
      overrides: {
        3: {
          tag: 'MODO DE USO NOCTURNO',
          title: 'Solo 20 minutos en la noche y enjuaga con jabón neutro',
          subtitle: 'Incrementa el tiempo poco a poco para que tu rostro se adapte al activo.',
        },
        1: {
          tag: 'PIEL LUMINOSA Y PAREJA',
          title: 'Ideal para mujeres que combaten paño y manchas de sol',
        },
        2: {
          tag: 'TAMBIÉN PARA HOMBRES',
          title: 'Controla barros, espinillas y brotes de acné',
        },
        0: {
          tag: 'CREMA FACIAL JOHNY BOY',
          title: 'Tu aliado nocturno para un rostro limpio',
        },
      },
      cta: {
        headline: 'Transforma tu rutina de noche hoy',
        subtext: 'Para mujeres y hombres · Aplica 20 min y lava con jabón neutro',
        buttonText: '¡Pídela ahora!',
      },
    },
    {
      name: 'Enfoque Unisex (Mujeres y Hombres)',
      order: [1, 2, 0, 3],
      overrides: {
        1: {
          tag: 'PARA ELLA · ROSTRO CUIDADO',
          title: 'Suave aplicación en mejillas y zonas con manchas solares',
        },
        2: {
          tag: 'PARA ÉL · CUIDADO REAL',
          title: 'Combate imperfecciones sin complicaciones',
        },
        0: {
          tag: 'EFICACIA COMPROBADA',
          title: 'Barros, espinillas, acné y paño bajo control',
        },
      },
      cta: {
        headline: 'Porque la belleza también está en tu rostro',
        subtext: 'Fórmula unisex de uso nocturno · Johny Boy Crema VJ.Lab',
        buttonText: '¡Consíguela hoy!',
      },
    },
    {
      name: 'Enfoque Progresivo Seguro',
      order: [0, 3, 2, 1],
      overrides: {
        0: {
          tag: 'ADIÓS MANCHAS POR EL SOL',
          title: 'Unifica y renueva la apariencia de tu rostro',
        },
        3: {
          tag: 'ADAPTACIÓN GRADUAL',
          title: 'Empieza con 20 minutos e incrementa progresivamente',
        },
      },
      cta: {
        headline: 'Cuida tu piel noche a noche con Johny Boy',
        subtext: 'Contra barros, acné, paño y sol · Respaldo VJ.Lab',
        buttonText: '¡Haz tu pedido!',
      },
    },
  ],
  fungiderm: [
    {
      name: 'Enfoque Pies Libres de Hongos',
      order: [1, 2, 3, 0],
      overrides: {
        1: {
          tag: '¿COMEZÓN, MAL OLOR O DESCAMACIÓN?',
          title: 'Pomada Fungiderm entre dedos, planta del pie e ingle',
          subtitle: 'Fórmula fuerte con azufre, gobernadora, ácido bórico y óxido de zinc.',
        },
        2: {
          tag: 'PROTECCIÓN EN CALZADO Y PIEL',
          title: 'Talco secante y Spray práctico para cero humedad',
        },
        3: {
          tag: 'BAÑO DE SULFATO DE COBRE',
          title: '1 sobre de 1 gr en 1 L de agua por 20 min, un día sí y un día no',
        },
        0: {
          tag: 'SISTEMA COMPLETO 4 EN 1',
          title: 'Pomada, Talco, Spray y Sulfato de Cobre VJ.Lab',
        },
      },
      cta: {
        headline: '¡Recupera la salud y frescura de tus pies!',
        subtext: 'Pomada, Talco, Spray y Sulfato de Cobre · Tratamiento completo',
        buttonText: '¡Pide tu kit hoy!',
      },
    },
    {
      name: 'Enfoque Ritual Sulfato + Spray',
      order: [3, 1, 2, 0],
      overrides: {
        3: {
          tag: 'TERAPIA ALTERNADA 20 MIN',
          title: 'Disuelve 1 gr de Sulfato de Cobre y sumerge tus pies',
          subtitle: 'Alterna un día sí y un día no para frenar el pie de atleta.',
        },
        2: {
          tag: 'CERO SUDORACIÓN EXCESIVA',
          title: 'Talco en zapatos y Spray directo en la zona afectada',
        },
      },
      cta: {
        headline: 'Combate el pie de atleta desde todos los frentes',
        subtext: '4 presentaciones Keratex Fungiderm de VJ.Lab',
        buttonText: '¡Ordénalo hoy!',
      },
    },
    {
      name: 'Enfoque Frescura Diaria en Calzado',
      order: [2, 3, 1, 0],
      overrides: {
        2: {
          tag: 'ADIÓS MAL OLOR Y SUDOR',
          title: 'Aplica Talco Fungiderm directo en tus zapatos y pies',
        },
        1: {
          tag: 'ACCIÓN EN PLANTAS E INGLE',
          title: 'Pomada protectora contra hongos y escoriación',
        },
      },
      cta: {
        headline: 'Pies secos, frescos y protegidos todo el día',
        subtext: 'Elige Pomada, Talco, Spray o Sulfato de Cobre',
        buttonText: '¡Llévatelo hoy!',
      },
    },
  ],
  inhalador: [
    {
      name: 'Enfoque Despeje Instantáneo',
      order: [1, 2, 3, 0],
      overrides: {
        1: {
          tag: '¿NARIZ TAPADA O GRIPA?',
          title: 'Descongestiona en segundos donde estés',
          subtitle: 'Alivio nasal inmediato sin pastillas, listo para llevar en el bolsillo.',
        },
        2: {
          tag: 'AROMA HERBAL PURO',
          title: 'Mentol, alcanfor y eucalipto en cada inhalación',
        },
        3: {
          tag: 'FÁCIL Y PORTÁTIL',
          title: 'Destapa, acerca e inhala profundamente',
        },
        0: {
          tag: 'INHALADOR NASAL VIEJITO JOHN',
          title: 'Tu compañero diario de alivio respiratorio',
        },
      },
      cta: {
        headline: '¡Destapa tu nariz al instante!',
        subtext: 'Mentol, Alcanfor y Eucalipto 100% prácticos · Calidad VJ.Lab',
        buttonText: '¡Llévalo contigo!',
      },
    },
    {
      name: 'Enfoque 3 Activos Naturales',
      order: [2, 0, 1, 3],
      overrides: {
        2: {
          tag: 'FÓRMULA EXPECTORANTE NATURAL',
          title: 'El poder refrescante del eucalipto y mentol',
        },
        0: {
          tag: 'DISEÑO DE BOLSILLO VJ.LAB',
          title: 'Siempre a la mano en oficina, auto o viaje',
        },
      },
      cta: {
        headline: 'Respira profundo y sin congestión hoy',
        subtext: 'Inhalador Nasal del Viejito John · Pídelo ahora',
        buttonText: '¡Pídelo hoy!',
      },
    },
    {
      name: 'Enfoque Uso Diario Práctico',
      order: [3, 1, 0, 2],
      overrides: {
        3: {
          tag: 'DOS PASOS SENCILLOS',
          title: 'Inhala suavemente en cada fosa nasal cuando lo necesites',
        },
        1: {
          tag: 'ALIVIO PARA RESFRIADO',
          title: 'Siente el aire fresco abrir tus vías respiratorias',
        },
      },
      cta: {
        headline: 'Aire fresco en tu bolsillo con Viejito John',
        subtext: 'Expectorante natural de mentol, alcanfor y eucalipto',
        buttonText: '¡Adquiérelo hoy!',
      },
    },
  ],
  pulmonar: [
    {
      name: 'Enfoque Alivio en Pecho y Nariz',
      order: [1, 2, 3, 0],
      overrides: {
        1: {
          tag: '¿CONGESTIÓN O TOS MOLESTA?',
          title: 'Aplícalo en pecho y por fuera de las fosas nasales',
          subtitle: 'Alivio respiratorio reconfortante de día o antes de dormir.',
        },
        2: {
          tag: 'VASELINA TRANSPARENTE PURA',
          title: 'Eucalipto expectorante que libera tus vías respiratorias',
          virtues: ['Vaselina transparente', 'No mancha tu ropa'],
        },
        3: {
          tag: 'VIDRIO ÁMBAR PROTECTOR',
          title: 'Conserva frescos sus aceites esenciales en 50 y 100 grs',
        },
        0: {
          tag: '3 TAMAÑOS PARA TI',
          title: 'Tubo de bolsillo 5 grs y frascos ámbar de 50 y 100 grs',
        },
      },
      cta: {
        headline: 'Respira con alivio toda la temporada',
        subtext: 'Vaselina transparente con eucalipto · 5, 50 y 100 grs',
        buttonText: '¡Pídelo hoy!',
      },
    },
    {
      name: 'Enfoque Textura & Eucalipto',
      order: [2, 1, 0, 3],
      overrides: {
        2: {
          tag: 'UNGÜENTO EN VASELINA TRANSPARENTE',
          title: 'Fórmula pura de eucalipto, mentol y alcanfor',
          subtitle: 'Textura suave en vaselina cristalina que actúa como expectorante natural.',
        },
        1: {
          tag: 'TUBO APLICADOR DE 5 GRS',
          title: 'Unta directo en pecho y fosas nasales por fuera sin ensuciarte',
        },
        0: {
          tag: 'LÍNEA COMPLETA PULMONAR',
          title: 'Presentación portátil 5 grs y familiar 50 y 100 grs',
        },
      },
      cta: {
        headline: 'Descongestiona con el Ungüento Pulmonar VJ.Lab',
        subtext: 'Disponible en tubo de 5 grs y ámbar de 50 y 100 grs',
        buttonText: '¡Ordénalo ahora!',
      },
    },
    {
      name: 'Enfoque Noches Tranquilas (50 y 100 grs)',
      order: [3, 1, 2, 0],
      overrides: {
        3: {
          tag: 'FRASCOS ÁMBAR 50 Y 100 GRS',
          title: 'Ideal para el botiquín familiar y noches de descanso',
          subtitle: 'Envase de vidrio ámbar que resguarda la potencia aromática del eucalipto.',
        },
        1: {
          tag: 'USO EXTERNO SEGURO',
          title: 'Masaje en el pecho y aplicación externa alrededor de la nariz',
        },
        2: {
          tag: 'EXPECTORANTE NATURAL',
          title: 'Calma síntomas del resfriado y despeja el pecho',
        },
      },
      cta: {
        headline: 'Cuida la respiración de toda tu familia',
        subtext: 'Tubo 5 grs para llevar · Frascos ámbar 50 y 100 grs en casa',
        buttonText: '¡Quiero el mío!',
      },
    },
  ],
};

function varySceneMotion(scene: PromoScene, seed: number, slotPos: number): PromoScene {
  if (seed === 0) return scene;
  const mode = (seed + slotPos) % 4;
  // Flip or shift zoom & pan directions so each video edit moves differently
  const zoomDelta = Math.abs(scene.zoomTo - scene.zoomFrom) || 0.08;
  const isZoomOut = mode === 1 || mode === 3;
  const zoomFrom = isZoomOut ? Math.min(1.12, 1.0 + zoomDelta) : 1.0;
  const zoomTo = isZoomOut ? 1.0 : Math.min(1.12, 1.0 + zoomDelta);

  const flipX = mode === 1 || mode === 2;
  const flipY = mode === 2 || mode === 3;
  const panXFrom = flipX ? scene.panXTo : scene.panXFrom;
  const panXTo = flipX ? scene.panXFrom : scene.panXTo;
  const panYFrom = flipY ? scene.panYTo : scene.panYFrom;
  const panYTo = flipY ? scene.panYFrom : scene.panYTo;

  // Slightly vary subtle pan if original was centered static (0.5 -> 0.5)
  const nudge = scene.fitMode === 'cover' || !scene.fitMode ? 0.035 : 0;
  return {
    ...scene,
    zoomFrom,
    zoomTo,
    panXFrom: panXFrom === panXTo ? Math.max(0.42, 0.5 - (mode % 2 === 0 ? nudge : -nudge)) : panXFrom,
    panXTo: panXFrom === panXTo ? Math.min(0.58, 0.5 + (mode % 2 === 0 ? nudge : -nudge)) : panXTo,
    panYFrom,
    panYTo,
  };
}

export function buildVideoVariantForProduct(
  productId: PromoProductId,
  baseConfig: PromoProductConfig,
  variantIndex: number
): ResolvedVideoVariant {
  const palettes = isCustomPromoProductId(productId)
    ? CUSTOM_PRODUCT_PALETTES
    : PALETTES_BY_PRODUCT[productId];
  if (variantIndex <= 0) {
    return {
      variantIndex: 0,
      variantLabel: 'Versión Original',
      visualStyle: 'editorial',
      visualStyleLabel: STYLE_CYCLE[0].label,
      transitionMode: 'crossfade',
      transitionLabel: TRANSITION_CYCLE[0].label,
      suggestedMusicPreset: 'corporativo',
      palette: palettes[0],
      scenes: baseConfig.scenes,
      cta: baseConfig.defaultCta,
    };
  }

  const customTemplates: NarrativeTemplate[] = [
    {
      name: 'Enfoque Producto primero',
      order: [0, 2, 1, 3],
      overrides: {},
      cta: {
        ...baseConfig.defaultCta,
        buttonText: '¡Pídelo hoy!',
      },
    },
    {
      name: 'Enfoque Etiqueta y Calidad',
      order: [2, 0, 3, 1],
      overrides: {},
      cta: {
        ...baseConfig.defaultCta,
        buttonText: '¡Solicítalo ahora!',
      },
    },
    {
      name: 'Enfoque Beneficios Rápidos',
      order: [1, 3, 0, 2],
      overrides: {},
      cta: {
        ...baseConfig.defaultCta,
        buttonText: '¡Ordena directo!',
      },
    },
  ];

  const templates = isCustomPromoProductId(productId)
    ? customTemplates
    : NARRATIVE_TEMPLATES[productId];
  const tplIdx = (variantIndex - 1) % templates.length;
  const cycleRound = Math.floor((variantIndex - 1) / templates.length);
  const template = templates[tplIdx];

  const styleObj = STYLE_CYCLE[(variantIndex + cycleRound) % STYLE_CYCLE.length];
  const transitionObj =
    TRANSITION_CYCLE[(variantIndex * 3 + cycleRound) % TRANSITION_CYCLE.length];
  const palette = palettes[(variantIndex + cycleRound) % palettes.length];
  const suggestedMusicPreset = MUSIC_CYCLE[variantIndex % MUSIC_CYCLE.length];

  // Re-time the 4 content scenes cleanly across [0, 17.2s], preserving CTA at [17.2s, 21.0s]
  const contentEnd = baseConfig.scenes[baseConfig.scenes.length - 1]?.startSec ?? 17.2;
  const slotDur = contentEnd / 4;

  const reorderedContentScenes: PromoScene[] = template.order.map((origIdx, pos) => {
    const orig = baseConfig.scenes[origIdx] ?? baseConfig.scenes[pos];
    const ov = template.overrides[origIdx];
    const startSec = Number((pos * slotDur).toFixed(1));
    const endSec = Number(((pos + 1) * slotDur).toFixed(1));
    const merged: PromoScene = {
      ...orig,
      startSec,
      endSec,
      tag: ov?.tag ?? orig.tag,
      title: ov?.title ?? orig.title,
      subtitle: ov?.subtitle ?? orig.subtitle,
      virtues: ov?.virtues ?? orig.virtues,
    };
    return varySceneMotion(merged, variantIndex, pos);
  });

  const baseCtaScene = baseConfig.scenes[baseConfig.scenes.length - 1];
  const ctaOverride = template.overrides[baseConfig.scenes.length - 1];
  const finalCtaScene = varySceneMotion(
    {
      ...baseCtaScene,
      tag: ctaOverride?.tag ?? baseCtaScene.tag,
      title: template.cta.headline,
      subtitle: template.cta.subtext,
      virtues: ctaOverride?.virtues ?? baseCtaScene.virtues,
    },
    variantIndex,
    4
  );

  return {
    variantIndex,
    variantLabel: template.name,
    visualStyle: styleObj.id,
    visualStyleLabel: styleObj.label,
    transitionMode: transitionObj.id,
    transitionLabel: transitionObj.label,
    suggestedMusicPreset,
    palette,
    scenes: [...reorderedContentScenes, finalCtaScene],
    cta: template.cta,
  };
}
