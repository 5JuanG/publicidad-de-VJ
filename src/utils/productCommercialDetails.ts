/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
  BuiltinPromoProductId,
  PromoProductConfig,
  PromoProductId,
  PromoScene,
} from './promoVideoVariants';
import { isCustomPromoProductId } from './promoVideoVariants';

export type VideoClipMode = 'corto' | 'informativo';

export interface PresentationPriceItem {
  label: string;
  price: string;
  note: string;
}

export interface ProductOrderInfo {
  whatsapp: string;
  deliveryNote: string;
  paymentNote: string;
}

export interface ExplanatoryProductData {
  defaultPricing: PresentationPriceItem[];
  defaultOrderInfo: ProductOrderInfo;
  voiceScript: string;
  scenes: PromoScene[];
  ctaHeadline: string;
  ctaSubtext: string;
  ctaButtonText: string;
}

export const EXPLANATORY_DURATION_SEC = 26;

export const EXPLANATORY_PRODUCT_DATA: Record<BuiltinPromoProductId, ExplanatoryProductData> = {
  spray: {
    defaultPricing: [
      { label: 'Spray 60 ml', price: '$145 MXN', note: 'Formato portátil para mochila o bolso' },
      { label: 'Spray 120 ml', price: '$230 MXN', note: 'Uso frecuente post-entreno y casa' },
      { label: 'Dúo Ahorro (2 pzas)', price: '$410 MXN', note: 'Ideal para atletas y familia' },
    ],
    defaultOrderInfo: {
      whatsapp: '55 1234 5678',
      deliveryNote: 'Envíos a todo México y entregas locales el mismo día.',
      paymentNote: 'Transferencia, tarjeta o pago contra entrega según zona.',
    },
    voiceScript:
      'Conoce a fondo el Spray Balsámico del Viejito John, el auxiliar tópico de masaje corporal preferido por atletas de alto rendimiento y personas activas. Su fórmula concentrada combina siete extractos tradicionales: árnica, gaulteria, mentol, eucalipto, alcanfor, clavo y ajo para brindar sensación refrescante y descanso ante sobrecarga muscular, calambres y rigidez articular sin ensuciar tus manos. Disponible en presentación de sesenta mililitros desde ciento cuarenta y cinco pesos, ciento veinte mililitros en doscientos treinta pesos y paquete dúo en cuatrocientos diez pesos. Haz tu pedido directo por WhatsApp eligiendo tu presentación favorita. Uso tópico externo; este producto no es un medicamento.',
    ctaHeadline: 'Adquiere hoy tu Spray Balsámico Viejito John',
    ctaSubtext: 'Elige tu presentación, escríbenos por WhatsApp y recibe directo en tu domicilio.',
    ctaButtonText: '¡Pedir ahora!',
    scenes: [
      {
        id: 'info-virtudes',
        startSec: 0,
        endSec: 5.2,
        tag: 'VIDEO EXPLICATIVO · VIRTUDES CLAVE',
        title: '¿Por qué atletas eligen Spray Balsámico Viejito John?',
        subtitle:
          'Auxiliar tópico en rocío que brinda sensación frío-calor refrescante tras entrenamiento intenso, sobrecarga o calambres.',
        virtues: ['Absorción inmediata', 'Sin sensación grasosa'],
        imageKey: 'sprayBottle',
        fitMode: 'cutout-hero',
        zoomFrom: 1.0,
        zoomTo: 1.05,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.5,
      },
      {
        id: 'info-ingredientes',
        startSec: 5.2,
        endSec: 10.6,
        tag: '7 EXTRACTOS BOTÁNICOS A FONDO',
        title: 'Árnica, Gaulteria, Mentol, Eucalipto, Alcanfor, Clavo y Ajo',
        subtitle:
          'Cada rocío combina siete activos herbolarios para masaje reconfortante en músculos fatigados y zonas de rigidez.',
        virtues: ['100% Natural', 'Alta concentración'],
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
        id: 'info-aplicacion',
        startSec: 10.6,
        endSec: 16.0,
        tag: 'MODO DE USO Y ARMONÍA COFEPRIS',
        title: 'Aplicación limpia en segundos antes o después de entrenar',
        subtitle:
          'Rocía a 15 cm en piernas, espalda, hombros o rodillas y masajea suavemente. Uso externo; no es medicamento.',
        virtues: ['No mancha la ropa', 'Uso tópico responsable'],
        imageKey: 'sprayBottle',
        fitMode: 'protocol-split',
        protocolSteps: [
          {
            step: 'PASO 01 · ROCÍA DIRECTO',
            title: 'Sin manchar tus manos',
            detail:
              'Aplica sobre piel limpia en zonas de tensión muscular, calambres o rigidez articular.',
          },
          {
            step: 'PASO 02 · RESPALDO COFEPRIS',
            title: 'Auxiliar cosmético de masaje',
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
        id: 'info-costos',
        startSec: 16.0,
        endSec: 21.2,
        tag: 'PRESENTACIONES Y COSTOS',
        title: 'Elige el formato y precio ideal para ti',
        subtitle:
          'Opciones individuales y paquete ahorro listos para enviar a casa, gimnasio o equipo deportivo.',
        virtues: ['Precios accesibles', 'Paquete ahorro'],
        imageKey: 'sprayBottle',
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
        title: 'Adquiere hoy tu Spray Balsámico Viejito John',
        subtitle: 'Elige tu presentación, escríbenos por WhatsApp y recibe directo en tu domicilio.',
        virtues: ['Envíos a todo México', 'Pedido directo'],
        imageKey: 'sprayBottle',
        fitMode: 'protocol-split',
        zoomFrom: 1.0,
        zoomTo: 1.03,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.5,
      },
    ],
  },
  gel: {
    defaultPricing: [
      { label: '90 grs', price: '$95 MXN', note: 'Bolsillo y mochila deportiva' },
      { label: '180 grs', price: '$165 MXN', note: 'Uso personal diario en casa' },
      { label: '300 grs', price: '$245 MXN', note: 'Alto rendimiento para entrenamiento' },
      { label: '700 grs', price: '$460 MXN', note: 'Tarro familiar y fisioterapia' },
    ],
    defaultOrderInfo: {
      whatsapp: '55 1234 5678',
      deliveryNote: 'Envíos a domicilio en todo México y entregas locales rápidas.',
      paymentNote: 'Transferencia, depósito o pago contra entrega según cobertura.',
    },
    voiceScript:
      'Conoce todos los beneficios del Gel Balsámico del Viejito John, auxiliar cosmético de masaje corporal para deportistas, trabajadores activos y adultos mayores. Su fórmula herbal con árnica, gaulteria, mentol, eucalipto, alcanfor, clavo y ajo brinda sensación refrescante, relajación muscular tras el ejercicio y descanso en rodillas, espalda y hombros sin manchar ni engrasar. Puedes adquirirlo en cuatro tamaños: noventa gramos en noventa y cinco pesos, ciento ochenta gramos en ciento sesenta y cinco pesos, trescientos gramos en doscientos cuarenta y cinco pesos y tarro familiar de setecientos gramos en cuatrocientos sesenta pesos. Haz tu pedido directo por WhatsApp. Uso tópico externo; este producto no es un medicamento.',
    ctaHeadline: 'Pide hoy tu Gel Balsámico del Viejito John',
    ctaSubtext: '90, 180, 300 y 700 grs disponibles · Envío rápido por WhatsApp.',
    ctaButtonText: '¡Pedir mi Gel!',
    scenes: [
      {
        id: 'info-virtudes',
        startSec: 0,
        endSec: 5.2,
        tag: 'VIDEO EXPLICATIVO · VIRTUDES DEL GEL',
        title: 'Fórmula herbal de rápida absorción que no engrasa',
        subtitle:
          'Auxiliar cosmético para masaje en rodillas, espalda, cuello y piernas fatigadas con sensación fría refrescante.',
        virtues: ['No mancha la ropa', 'Sensación frío-calor'],
        imageKey: 'botanical',
        fitMode: 'cover',
        zoomFrom: 1.0,
        zoomTo: 1.09,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.48,
      },
      {
        id: 'info-ingredientes',
        startSec: 5.2,
        endSec: 10.6,
        tag: '7 EXTRACTOS BOTÁNICOS TRADICIONALES',
        title: 'Árnica, Gaulteria, Mentol, Eucalipto, Alcanfor, Clavo y Ajo',
        subtitle:
          'Combinación equilibrada en base gel cristalina ideal para masaje deportivo y descanso articular diario.',
        virtues: ['7 activos naturales', 'Aroma herbal fresco'],
        imageKey: 'athlete',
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
        id: 'info-aplicacion',
        startSec: 10.6,
        endSec: 16.0,
        tag: 'MODO DE USO Y ARMONÍA COFEPRIS',
        title: 'Masaje suave en adultos mayores y deportistas',
        subtitle:
          'Aplica una porción moderada con masaje circular hasta absorber. Uso externo responsable; no es un medicamento.',
        virtues: ['Uso tópico externo', 'Para toda la familia'],
        imageKey: 'elderly',
        fitMode: 'protocol-split',
        protocolSteps: [
          {
            step: 'PASO 01 · MASAJE SUAVE',
            title: 'En articulaciones y músculos',
            detail:
              'Ideal en rodillas, espalda, hombros y pantorrillas después del ejercicio o jornada diaria.',
          },
          {
            step: 'PASO 02 · USO RESPONSABLE',
            title: 'Auxiliar cosmético COFEPRIS',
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
        id: 'info-costos',
        startSec: 16.0,
        endSec: 21.2,
        tag: '4 PRESENTACIONES Y COSTOS',
        title: 'Elige el tamaño que mejor se adapte a tu necesidad',
        subtitle:
          'Desde tarro práctico de 90 grs hasta presentación rendidora de 700 grs para hogar o consultorio.',
        virtues: ['4 tamaños disponibles', 'Mejor precio en 700 g'],
        imageKey: 'family',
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
        title: 'Pide hoy tu Gel Balsámico del Viejito John',
        subtitle: '90, 180, 300 y 700 grs disponibles · Envío rápido por WhatsApp.',
        virtues: ['Envíos a todo México', 'Atención directa'],
        imageKey: 'family',
        fitMode: 'protocol-split',
        zoomFrom: 1.0,
        zoomTo: 1.03,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.5,
      },
    ],
  },
  pulmonar: {
    defaultPricing: [
      { label: 'Tubo 5 grs', price: '$45 MXN', note: 'Aplicador de bolsillo práctico' },
      { label: 'Ámbar 50 grs', price: '$140 MXN', note: 'Frasco de vidrio para buró' },
      { label: 'Ámbar 100 grs', price: '$235 MXN', note: 'Tamaño familiar rendidor' },
    ],
    defaultOrderInfo: {
      whatsapp: '55 1234 5678',
      deliveryNote: 'Envíos a todo el país o entrega directa acordada por mensaje.',
      paymentNote: 'Transferencia, tarjeta o efectivo contra entrega.',
    },
    voiceScript:
      'Conoce a detalle el Ungüento Pulmonar del Viejito John en sus tres presentaciones: práctico tubo aplicador de cinco gramos en cuarenta y cinco pesos, frasco de vidrio ámbar de cincuenta gramos en ciento cuarenta pesos y presentación familiar de cien gramos en doscientos treinta y cinco pesos. Elaborado en vaselina transparente pura con mentol, alcanfor y eucalipto expectorante natural para aplicar en el pecho y por fuera de las fosas nasales. Pídelo por WhatsApp hoy mismo.',
    ctaHeadline: 'Adquiere Ungüento Pulmonar del Viejito John',
    ctaSubtext: 'Elige tubo de 5 grs o frasco ámbar de 50 y 100 grs · Pedido directo por WhatsApp.',
    ctaButtonText: '¡Pedir ahora!',
    scenes: [
      {
        id: 'info-virtudes',
        startSec: 0,
        endSec: 5.2,
        tag: 'VIDEO EXPLICATIVO · VIRTUDES',
        title: 'Vaselina transparente con eucalipto expectorante',
        subtitle:
          'Descongestiona vías respiratorias ante tos, gripa o resfriado con textura cristalina que no mancha.',
        virtues: ['Tubo 5 g · Ámbar 50 y 100 g', 'Alivio respiratorio'],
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
        id: 'info-activos',
        startSec: 5.2,
        endSec: 10.6,
        tag: 'FÓRMULA EN VASELINA TRANSPARENTE',
        title: 'Mentol, Alcanfor y Eucalipto en vidrio ámbar protector',
        subtitle:
          'Los frascos ámbar protegen la potencia aromática de sus aceites esenciales durante toda la temporada.',
        virtues: ['Expectorante natural', 'Textura pura'],
        imageKey: 'pulmonarAbierto',
        fitMode: 'cover',
        zoomFrom: 1.0,
        zoomTo: 1.09,
        panXFrom: 0.5,
        panXTo: 0.48,
        panYFrom: 0.5,
        panYTo: 0.46,
      },
      {
        id: 'info-aplicacion',
        startSec: 10.6,
        endSec: 16.0,
        tag: 'MODO DE APLICACIÓN RECOMENDADO',
        title: 'En el pecho y por fuera de las fosas nasales',
        subtitle:
          'El tubo de 5 grs permite aplicar sin contacto directo con las manos; los frascos son ideales antes de dormir.',
        virtues: ['Pecho y nariz externa', 'Fácil de llevar'],
        imageKey: 'pulmonarTubo5',
        fitMode: 'protocol-split',
        protocolSteps: [
          {
            step: 'PASO 01 · EN EL PECHO',
            title: 'Masaje nocturno',
            detail: 'Frota suavemente en el pecho para liberar vapores balsámicos.',
          },
          {
            step: 'PASO 02 · FOSAS NASALES',
            title: 'Por fuera únicamente',
            detail: 'Aplica una capa ligera alrededor de la nariz para respirar con alivio.',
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
        title: 'Compara los 3 tamaños y elige el tuyo',
        subtitle: 'Desde tubo portátil hasta frasco familiar de 100 grs.',
        virtues: ['3 tamaños', 'Envío inmediato'],
        imageKey: 'pulmonarAmbar100',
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
        title: 'Adquiere Ungüento Pulmonar del Viejito John',
        subtitle: 'Elige tubo de 5 grs o frasco ámbar de 50 y 100 grs · Pedido directo por WhatsApp.',
        virtues: ['Calidad VJ.Lab', 'Entrega rápida'],
        imageKey: 'pulmonarAmbar50',
        fitMode: 'protocol-split',
        zoomFrom: 1.0,
        zoomTo: 1.03,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.5,
      },
    ],
  },
  keratex: {
    defaultPricing: [
      { label: 'Tarro 20 g', price: '$135 MXN', note: 'Pomada que suaviza y lubrica' },
      { label: 'Gotero líquido', price: '$155 MXN', note: 'Penetración rápida en uñas' },
      { label: 'Tubo aplicador', price: '$145 MXN', note: 'Aplicación limpia sin contacto' },
    ],
    defaultOrderInfo: {
      whatsapp: '55 1234 5678',
      deliveryNote: 'Envíos discretos a todo México.',
      paymentNote: 'Transferencia, tarjeta o efectivo contra entrega.',
    },
    voiceScript:
      'Conoce en detalle la línea Keratex en sus tres presentaciones: pomada en tarro de veinte gramos en ciento treinta y cinco pesos para suavizar y lubricar callos y verrugas; solución en gotero en ciento cincuenta y cinco pesos de rápida penetración para uñas; y tubo aplicador en ciento cuarenta y cinco pesos para usar sin contacto directo. No duele, no arde, no quema ni mancha. Haz tu pedido directo por WhatsApp.',
    ctaHeadline: 'Adquiere hoy tu formato Keratex',
    ctaSubtext: 'Tarro 20 g, Gotero o Tubo Aplicador · Sin ardor ni manchas · Pídelo por WhatsApp.',
    ctaButtonText: '¡Pedir Keratex!',
    scenes: [
      {
        id: 'info-virtudes',
        startSec: 0,
        endSec: 5.2,
        tag: 'VIDEO EXPLICATIVO · 3 FORMATOS',
        title: 'Elige la presentación exacta según tu necesidad',
        subtitle:
          'Para hongos en las uñas, verrugas, callos y mezquinos sin dolor, sin ardor y sin manchar.',
        virtues: ['No arde ni quema', 'No deja mancha'],
        imageKey: 'keratexLineup',
        fitMode: 'cover',
        zoomFrom: 1.0,
        zoomTo: 1.08,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.48,
      },
      {
        id: 'info-gotero-tarro',
        startSec: 5.2,
        endSec: 10.6,
        tag: 'COMPARATIVA POR PRESENTACIÓN',
        title: 'Tarro emoliente vs. Gotero penetrante vs. Tubo higiénico',
        subtitle:
          'Tarro suaviza callosidades, Gotero penetra veloz en uñas y Tubo evita tocar la zona afectada.',
        virtues: ['Uso en uñas y piel', 'Fácil constancia'],
        imageKey: 'keratexGotero',
        secondaryImageKey: 'keratexTarro',
        fitMode: 'protocol-split',
        protocolSteps: [
          {
            step: 'GOTERO Y TUBO',
            title: 'Precisión en uñas',
            detail: 'Gotero de absorción rápida o tubo aplicador sin contacto manual.',
          },
          {
            step: 'TARRO 20 G',
            title: 'Suaviza callos y verrugas',
            detail: 'Pomada emoliente que ablanda y lubrica zonas queratinizadas.',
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
        id: 'info-aplicacion',
        startSec: 10.6,
        endSec: 16.0,
        tag: 'RUTINA DIARIA SIN COMPLICACIONES',
        title: 'Constancia práctica que cuida tu piel',
        subtitle:
          'Aplica sobre la zona limpia y seca todos los días con total comodidad en casa.',
        virtues: ['Higiénico', 'Aplicación diaria'],
        imageKey: 'keratexTubo',
        fitMode: 'cover',
        zoomFrom: 1.0,
        zoomTo: 1.08,
        panXFrom: 0.48,
        panXTo: 0.52,
        panYFrom: 0.5,
        panYTo: 0.48,
      },
      {
        id: 'info-costos',
        startSec: 16.0,
        endSec: 21.2,
        tag: 'PRESENTACIONES Y COSTOS',
        title: 'Tarro, Gotero y Tubo Aplicador disponibles hoy',
        subtitle: 'Elige una presentación o combina formatos según tu rutina.',
        virtues: ['Precios claros', 'Envío a todo México'],
        imageKey: 'keratexLineup',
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
        title: 'Adquiere hoy tu formato Keratex',
        subtitle: 'Tarro 20 g, Gotero o Tubo Aplicador · Sin ardor ni manchas · Pídelo por WhatsApp.',
        virtues: ['Calidad VJ.Lab', 'Pedido directo'],
        imageKey: 'keratexLineup',
        fitMode: 'protocol-split',
        zoomFrom: 1.0,
        zoomTo: 1.03,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.5,
      },
    ],
  },
  johnyboy: {
    defaultPricing: [
      { label: 'Tarro 30 grs', price: '$160 MXN', note: 'Rutina facial nocturna estándar' },
      { label: 'Tarro 60 grs', price: '$265 MXN', note: 'Doble contenido con ahorro' },
    ],
    defaultOrderInfo: {
      whatsapp: '55 1234 5678',
      deliveryNote: 'Envíos a toda la República Mexicana.',
      paymentNote: 'Transferencia, depósito o tarjeta.',
    },
    voiceScript:
      'Conoce a fondo Johny Boy Crema para hombres y mujeres. Enfocada en barros, espinillas, acné, paño y manchas por el sol. Úsala por la noche empezando veinte minutos y lavando con jabón neutro, aumentando poco a poco el tiempo para adaptar tu piel al activo. Disponible en treinta gramos por ciento sesenta pesos y sesenta gramos por doscientos sesenta y cinco pesos. Pídela por WhatsApp.',
    ctaHeadline: 'Pide tu Johny Boy Crema hoy mismo',
    ctaSubtext: 'Presentaciones de 30 y 60 grs · Envíos a todo México por WhatsApp.',
    ctaButtonText: '¡Pedir Crema!',
    scenes: [
      {
        id: 'info-virtudes',
        startSec: 0,
        endSec: 5.2,
        tag: 'VIDEO EXPLICATIVO · VIRTUDES FACIALES',
        title: 'Cuidado facial unisex para hombres y mujeres',
        subtitle:
          'Auxiliar cosmético nocturno contra barros, espinillas, acné, paño y manchas ocasionadas por el sol.',
        virtues: ['Unisex', 'Uso nocturno'],
        imageKey: 'johnyBoyJar',
        fitMode: 'contain-card',
        zoomFrom: 0.98,
        zoomTo: 1.04,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.5,
      },
      {
        id: 'info-aplicacion-mujeres-hombres',
        startSec: 5.2,
        endSec: 10.6,
        tag: 'RUTINA PARA ELLAS Y ELLOS',
        title: 'Adaptación gradual para todo tipo de rostro',
        subtitle:
          'Aplica en zonas con imperfecciones o manchas solares evitando el contorno directo de los ojos.',
        virtues: ['20 min iniciales', 'Jabón neutro'],
        imageKey: 'johnyBoyWoman',
        fitMode: 'cover',
        zoomFrom: 1.0,
        zoomTo: 1.09,
        panXFrom: 0.5,
        panXTo: 0.52,
        panYFrom: 0.36,
        panYTo: 0.32,
      },
      {
        id: 'info-pasos',
        startSec: 10.6,
        endSec: 16.0,
        tag: 'PROTOCOLO NOCTURNO DETALLADO',
        title: '20 minutos de noche + lavado con jabón neutro',
        subtitle:
          'Incrementa el tiempo de aplicación progresivamente para que tu piel se acostumbre con comodidad.',
        virtues: ['Paso a paso', 'Uso responsable'],
        imageKey: 'johnyBoyBanner',
        fitMode: 'protocol-split',
        protocolSteps: [
          {
            step: 'PASO 01 · NOCHE',
            title: '20 min y enjuaga',
            detail: 'Lava tu cara con jabón neutro después de 20 minutos.',
          },
          {
            step: 'PASO 02 · GRADUAL',
            title: 'Aumenta poco a poco',
            detail: 'Sube el tiempo progresivamente y usa bloqueador de día.',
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
        title: 'Elige tu tamaño ideal de Johny Boy Crema',
        subtitle: 'Disponible en tarro individual y presentación rendidora de 60 grs.',
        virtues: ['30 y 60 grs', 'Envío rápido'],
        imageKey: 'johnyBoyJar',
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
        tag: '¿CÓMO ADQUIRIRLA?',
        title: 'Pide tu Johny Boy Crema hoy mismo',
        subtitle: 'Presentaciones de 30 y 60 grs · Envíos a todo México por WhatsApp.',
        virtues: ['Calidad VJ.Lab', 'Pedido directo'],
        imageKey: 'johnyBoyJar',
        fitMode: 'protocol-split',
        zoomFrom: 1.0,
        zoomTo: 1.03,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.5,
      },
    ],
  },
  fungiderm: {
    defaultPricing: [
      { label: 'Pomada', price: '$110 MXN', note: 'Azufre, gobernadora, bórico y zinc' },
      { label: 'Talco', price: '$95 MXN', note: 'Para piel y calzado secos' },
      { label: 'Spray 60 ml', price: '$130 MXN', note: 'Rocío rápido sin frotar' },
      { label: 'Sulfato 1 g', price: '$35 MXN', note: 'Sobre para baño podal de 20 min' },
    ],
    defaultOrderInfo: {
      whatsapp: '55 1234 5678',
      deliveryNote: 'Compra piezas sueltas o kit completo con envío nacional.',
      paymentNote: 'Transferencia, tarjeta o pago al recibir según zona.',
    },
    voiceScript:
      'Conoce la línea completa Fungiderm contra hongos en la piel, pie de atleta, sudoración excesiva, mal olor y comezón. Combina la pomada desde ciento diez pesos, el talco en noventa y cinco pesos, el spray de sesenta mililitros en ciento treinta pesos y el sobre de sulfato de cobre de un gramo en treinta y cinco pesos para baños podales de veinte minutos un día sí y un día no. Solicita tu kit completo por WhatsApp.',
    ctaHeadline: 'Pide tu línea completa Fungiderm VJ.Lab',
    ctaSubtext: 'Pomada, Talco, Spray 60 ml y Sulfato de Cobre · Pedido directo por WhatsApp.',
    ctaButtonText: '¡Pedir kit!',
    scenes: [
      {
        id: 'info-virtudes',
        startSec: 0,
        endSec: 5.2,
        tag: 'VIDEO EXPLICATIVO · 4 PRESENTACIONES',
        title: 'Cuidado integral para pies, calzado y piel',
        subtitle:
          'Atiende pie de atleta, sudoración excesiva, mal olor, comezón y escoriación en la planta del pie.',
        virtues: ['4 pasos complementarios', 'Acción secante'],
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
        id: 'info-ingredientes',
        startSec: 5.2,
        endSec: 10.6,
        tag: 'ACTIVOS ANTIMICÓTICOS',
        title: 'Azufre, gobernadora, ácido bórico, zinc y sulfato',
        subtitle:
          'Cada presentación cumple una función específica en dedos, planta del pie, ingle o interior del calzado.',
        virtues: ['Fórmula clásica', 'Cero humedad'],
        imageKey: 'fungidermTalco',
        secondaryImageKey: 'fungidermSpray',
        fitMode: 'protocol-split',
        protocolSteps: [
          {
            step: 'POMADA Y SPRAY',
            title: 'Directo en zona afectada',
            detail: 'Entre dedos, planta o ingle después del secado diario.',
          },
          {
            step: 'TALCO Y SULFATO 1 G',
            title: 'Calzado y baño podal',
            detail: 'Talco en zapatos; 1 g de sulfato en 1 L de agua por 20 min cada tercer día.',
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
        id: 'info-uso',
        startSec: 10.6,
        endSec: 16.0,
        tag: 'RUTINA COMPLETA RECOMENDADA',
        title: 'Combina los 4 productos para mejores resultados',
        subtitle:
          'Alterna baño de sulfato de cobre un día sí y un día no con pomada nocturna y talco diario.',
        virtues: ['Pies frescos', 'Fácil de seguir'],
        imageKey: 'fungidermSulfato',
        fitMode: 'cover',
        zoomFrom: 1.0,
        zoomTo: 1.06,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.5,
      },
      {
        id: 'info-costos',
        startSec: 16.0,
        endSec: 21.2,
        tag: 'COSTOS POR PRESENTACIÓN',
        title: 'Elige piezas individuales o lleva el kit completo',
        subtitle: 'Precios accesibles para armar tu tratamiento completo en casa.',
        virtues: ['4 presentaciones', 'Kit completo'],
        imageKey: 'fungidermLabel',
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
        title: 'Pide tu línea completa Fungiderm VJ.Lab',
        subtitle: 'Pomada, Talco, Spray 60 ml y Sulfato de Cobre · Pedido directo por WhatsApp.',
        virtues: ['Envíos a todo México', 'Asesoría por mensaje'],
        imageKey: 'fungidermLabel',
        fitMode: 'protocol-split',
        zoomFrom: 1.0,
        zoomTo: 1.03,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.5,
      },
    ],
  },
  inhalador: {
    defaultPricing: [
      { label: '1 Inhalador', price: '$65 MXN', note: 'Tubo nasal portátil individual' },
      { label: 'Paquete 3 pzas', price: '$175 MXN', note: 'Bolso, auto y oficina' },
    ],
    defaultOrderInfo: {
      whatsapp: '55 1234 5678',
      deliveryNote: 'Envíos rápidos a domicilio o entregas locales.',
      paymentNote: 'Transferencia, tarjeta o efectivo.',
    },
    voiceScript:
      'Conoce a detalle el Inhalador Nasal del Viejito John con mentol, alcanfor y eucalipto expectorantes naturales para ayudarte en gripa, congestión nasal y molestias respiratorias. Llévalo en presentación individual por sesenta y cinco pesos o en paquete de tres piezas por ciento setenta y cinco pesos. Haz tu pedido hoy mismo por WhatsApp.',
    ctaHeadline: 'Adquiere tu Inhalador Nasal Viejito John',
    ctaSubtext: 'Individual o paquete ahorro de 3 piezas · Pedido rápido por WhatsApp.',
    ctaButtonText: '¡Pedir ahora!',
    scenes: [
      {
        id: 'info-virtudes',
        startSec: 0,
        endSec: 5.2,
        tag: 'VIDEO EXPLICATIVO · VIRTUDES',
        title: 'Frescura nasal instantánea donde te encuentres',
        subtitle:
          'Auxiliar de bolsillo contra congestión nasal, gripa y sensación de nariz tapada.',
        virtues: ['Sin pastillas', 'Portátil'],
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
        id: 'info-ingredientes',
        startSec: 5.2,
        endSec: 10.6,
        tag: '3 EXPECTORANTES NATURALES',
        title: 'Mentol, Alcanfor y Eucalipto en equilibrio perfecto',
        subtitle:
          'Vapores aromáticos botánicos que refrescan y despejan tus vías respiratorias al instante.',
        virtues: ['Aroma puro', 'Efecto inmediato'],
        imageKey: 'inhalerTube',
        secondaryImageKey: 'botanical',
        fitMode: 'protocol-split',
        protocolSteps: [
          {
            step: 'MENTOL Y ALCANFOR',
            title: 'Despeje inmediato',
            detail: 'Sensación fresca que libera la congestión al primer respiro.',
          },
          {
            step: 'EUCALIPTO NATURAL',
            title: 'Apoyo respiratorio',
            detail: 'Expectorante tradicional de aroma limpio y reconfortante.',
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
        id: 'info-uso',
        startSec: 10.6,
        endSec: 16.0,
        tag: 'MODO DE USO PRÁCTICO',
        title: 'Destapa, acerca a cada fosa nasal e inhala',
        subtitle:
          'Diseño higiénico de bolsillo para oficina, escuela, viajes o cambios bruscos de clima.',
        virtues: ['Larga duración', 'Fácil de usar'],
        imageKey: 'inhalerTube',
        fitMode: 'cutout-hero',
        zoomFrom: 1.02,
        zoomTo: 1.08,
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
        title: 'Elige pieza individual o paquete de 3 unidades',
        subtitle: 'Ten uno siempre a la mano en casa, en tu auto y en tu bolsillo.',
        virtues: ['Desde $65 MXN', 'Paquete ahorro'],
        imageKey: 'inhalerTube',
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
        title: 'Adquiere tu Inhalador Nasal Viejito John',
        subtitle: 'Individual o paquete ahorro de 3 piezas · Pedido rápido por WhatsApp.',
        virtues: ['Calidad VJ.Lab', 'Entrega inmediata'],
        imageKey: 'inhalerTube',
        fitMode: 'protocol-split',
        zoomFrom: 1.0,
        zoomTo: 1.03,
        panXFrom: 0.5,
        panXTo: 0.5,
        panYFrom: 0.5,
        panYTo: 0.5,
      },
    ],
  },
};

export function buildExplanatoryVideoConfig(
  productId: PromoProductId,
  baseConfig: PromoProductConfig,
  overrideData?: ExplanatoryProductData
): PromoProductConfig {
  const data =
    overrideData ??
    (isCustomPromoProductId(productId) ? undefined : EXPLANATORY_PRODUCT_DATA[productId]);
  if (!data) return baseConfig;
  return {
    ...baseConfig,
    filePrefix: `${baseConfig.filePrefix}-explicativo`,
    defaultCta: {
      headline: data.ctaHeadline,
      subtext: data.ctaSubtext,
      buttonText: data.ctaButtonText,
    },
    scenes: data.scenes,
  };
}

export function buildPurchaseProtocolSteps(orderInfo: ProductOrderInfo) {
  const waClean = orderInfo.whatsapp.trim() || '55 1234 5678';
  return [
    {
      step: 'PASO 01 · ELIGE Y ESCRIBE',
      title: `WhatsApp: ${waClean}`,
      detail: 'Indícanos producto, presentación y cantidad que necesitas.',
    },
    {
      step: 'PASO 02 · PAGO Y ENVÍO',
      title: 'Entrega rápida garantizada',
      detail: `${orderInfo.deliveryNote} ${orderInfo.paymentNote}`.trim(),
    },
  ];
}

export function buildWhatsAppOrderLink(
  whatsapp: string,
  productLabel: string,
  pricing: PresentationPriceItem[]
): string {
  const digits = whatsapp.replace(/\D+/g, '');
  const normalizedPhone =
    digits.length === 10 ? `52${digits}` : digits || '525512345678';
  const summary = pricing.map((p) => `${p.label} (${p.price})`).join(', ');
  const text = `Hola, vi el video informativo de ${productLabel} (${summary}) y me gustaría hacer un pedido.`;
  return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(text)}`;
}

export function buildCustomerVideoShareUrl(
  productId: PromoProductId,
  pricing: PresentationPriceItem[],
  orderInfo: ProductOrderInfo
): string {
  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://ais-pre-qg36mrlxzg6gyavfsyuvnk-459704904377.us-west2.run.app';
  const params = new URLSearchParams();
  params.set('producto', productId);
  params.set('clip', 'informativo');
  params.set('vista', 'cliente');
  if (orderInfo.whatsapp.trim()) {
    params.set('wa', orderInfo.whatsapp.trim());
  }
  const encodedPrices = pricing.map((p) => p.price.trim()).join('|');
  if (encodedPrices) {
    params.set('precios', encodedPrices);
  }
  return `${origin}/?${params.toString()}#video-promo`;
}

export interface ParsedShareParams {
  productId?: PromoProductId;
  clipMode?: VideoClipMode;
  isCustomerView: boolean;
  whatsapp?: string;
  prices?: string[];
}

const VALID_PRODUCT_IDS: BuiltinPromoProductId[] = [
  'spray',
  'gel',
  'pulmonar',
  'keratex',
  'johnyboy',
  'fungiderm',
  'inhalador',
];

export function parseCustomerShareParams(search: string): ParsedShareParams {
  const params = new URLSearchParams(search);
  const rawProduct = params.get('producto') as BuiltinPromoProductId | null;
  const rawClip = params.get('clip') as VideoClipMode | null;
  const vista = params.get('vista');
  const wa = params.get('wa') ?? undefined;
  const preciosRaw = params.get('precios');

  return {
    productId: rawProduct && VALID_PRODUCT_IDS.includes(rawProduct) ? rawProduct : undefined,
    clipMode: rawClip === 'corto' || rawClip === 'informativo' ? rawClip : undefined,
    isCustomerView: vista === 'cliente',
    whatsapp: wa || undefined,
    prices: preciosRaw ? preciosRaw.split('|') : undefined,
  };
}
