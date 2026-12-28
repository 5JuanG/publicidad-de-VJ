/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type MusicPresetId = 'none' | 'corporativo' | 'energetico' | 'relajante' | 'custom';

export type VoiceOptionId = 'Kore' | 'Charon' | 'Puck' | 'Zephyr' | 'Fenrir';

export const MUSIC_PRESETS: Array<{
  id: MusicPresetId;
  label: string;
  description: string;
}> = [
  {
    id: 'corporativo',
    label: 'Corporativo moderno',
    description: 'Piano eléctrico cálido con pulso suave estilo farmacia/salud',
  },
  {
    id: 'energetico',
    label: 'Deportivo y dinámico',
    description: 'Ritmo motivador con bajo suave y marimba brillante (116 BPM)',
  },
  {
    id: 'relajante',
    label: 'Bienestar acústico',
    description: 'Arpegios suaves estilo arpa acústica para sensación de alivio',
  },
  {
    id: 'custom',
    label: 'Mi propia música (MP3 / WAV)',
    description: 'Sube una canción o pista de audio desde tu dispositivo',
  },
  {
    id: 'none',
    label: 'Sin música',
    description: 'Solo video (o únicamente con voz comercial)',
  },
];

export const VOICE_OPTIONS: Array<{
  id: VoiceOptionId;
  label: string;
  styleHint: string;
}> = [
  {
    id: 'Kore',
    label: 'Voz femenina clara y cálida',
    styleHint:
      'Locutora comercial profesional en español de México, voz cálida, confiable, clara y persuasiva, ritmo ágil para comercial de 20 segundos',
  },
  {
    id: 'Charon',
    label: 'Voz masculina profunda y confiable',
    styleHint:
      'Locutor comercial profesional en español de México, voz grave, segura, cercana y persuasiva, ritmo firme para comercial de salud',
  },
  {
    id: 'Puck',
    label: 'Voz masculina dinámica y enérgica',
    styleHint:
      'Locutor comercial entusiasta en español latinoamericano, tono dinámico y motivador para producto deportivo y cuidado diario',
  },
  {
    id: 'Zephyr',
    label: 'Voz femenina fresca y amigable',
    styleHint:
      'Locutora comercial joven y natural en español latinoamericano, sonrisa en la voz, clara y amigable',
  },
  {
    id: 'Fenrir',
    label: 'Voz masculina potente de impacto',
    styleHint:
      'Locutor comercial con fuerza y claridad en español latinoamericano, énfasis persuasivo para llamado a la compra',
  },
];

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function decodeAudioBufferFromBase64(base64: string): Promise<AudioBuffer> {
  const ctx = new AudioContext();
  try {
    const buffer = base64ToArrayBuffer(base64);
    return await ctx.decodeAudioData(buffer);
  } finally {
    ctx.close().catch(() => {});
  }
}

export async function decodeAudioBufferFromFile(file: File): Promise<AudioBuffer> {
  const ctx = new AudioContext();
  try {
    const buffer = await file.arrayBuffer();
    return await ctx.decodeAudioData(buffer);
  } finally {
    ctx.close().catch(() => {});
  }
}

function schedulePresetMusic(
  audioCtx: AudioContext,
  preset: Exclude<MusicPresetId, 'none' | 'custom'>,
  musicBus: GainNode,
  startOffsetSec: number,
  totalDurationSec: number
): Array<{ stop: (when?: number) => void }> {
  const stoppable: Array<{ stop: (when?: number) => void }> = [];
  const baseTime = audioCtx.currentTime;
  const remainingSec = Math.max(0.5, totalDurationSec - startOffsetSec);

  const filter = audioCtx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = preset === 'energetico' ? 2200 : preset === 'corporativo' ? 1450 : 1200;
  filter.connect(musicBus);

  const progression = [
    { root: 130.81, notes: [261.63, 329.63, 392.0, 493.88] }, // Cmaj7
    { root: 98.0, notes: [246.94, 293.66, 392.0, 440.0] }, // G6
    { root: 110.0, notes: [220.0, 261.63, 329.63, 493.88] }, // Am9
    { root: 87.31, notes: [220.0, 261.63, 349.23, 440.0] }, // Fmaj7
  ];

  const barDur = preset === 'energetico' ? 2.07 : preset === 'corporativo' ? 2.5 : 3.2;

  const scheduleTone = (
    freq: number,
    type: OscillatorType,
    absVideoTime: number,
    dur: number,
    peakGain: number
  ) => {
    if (absVideoTime + dur <= startOffsetSec || absVideoTime >= totalDurationSec) return;
    const delay = Math.max(0, absVideoTime - startOffsetSec);
    const t0 = baseTime + delay;
    const playDur = Math.min(dur, totalDurationSec - Math.max(absVideoTime, startOffsetSec));
    if (playDur <= 0.04) return;

    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);

    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peakGain, t0 + Math.min(0.04, playDur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + playDur);

    osc.connect(g);
    g.connect(filter);
    osc.start(t0);
    osc.stop(t0 + playDur + 0.02);
    stoppable.push(osc);
  };

  // Noise buffer for crisp light percussion when needed
  let noiseBuffer: AudioBuffer | null = null;
  if (preset === 'energetico' || preset === 'corporativo') {
    const len = Math.floor(audioCtx.sampleRate * 0.08);
    noiseBuffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const ch = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
    }
  }

  const scheduleHat = (absVideoTime: number, gainLevel: number) => {
    if (!noiseBuffer || absVideoTime < startOffsetSec || absVideoTime >= totalDurationSec) return;
    const t0 = baseTime + (absVideoTime - startOffsetSec);
    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuffer;

    const hp = audioCtx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 5200;

    const g = audioCtx.createGain();
    g.gain.setValueAtTime(gainLevel, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.06);

    src.connect(hp);
    hp.connect(g);
    g.connect(musicBus);
    src.start(t0);
    src.stop(t0 + 0.07);
    stoppable.push(src);
  };

  const numBars = Math.ceil((startOffsetSec + remainingSec) / barDur);
  for (let bar = 0; bar < numBars; bar++) {
    const barStart = bar * barDur;
    if (barStart + barDur < startOffsetSec) continue;
    const chord = progression[bar % progression.length];

    if (preset === 'corporativo') {
      // Warm electric piano pad + gentle syncopated marimba pulse
      chord.notes.forEach((f) => {
        scheduleTone(f, 'sine', barStart, barDur * 0.92, 0.11);
      });
      scheduleTone(chord.root, 'triangle', barStart, barDur * 0.85, 0.14);

      const beats = 4;
      const step = barDur / beats;
      for (let b = 0; b < beats; b++) {
        const note = chord.notes[b % chord.notes.length];
        scheduleTone(note * 2, 'sine', barStart + b * step, step * 0.6, 0.055);
        scheduleHat(barStart + b * step + step * 0.5, 0.045);
      }
    } else if (preset === 'energetico') {
      // Energetic 116 BPM groove: kick-like low sine, rhythmic bass, bright marimba stabs + crisp hats
      const steps = 8;
      const step = barDur / steps;
      for (let s = 0; s < steps; s++) {
        const st = barStart + s * step;
        if (s % 2 === 0) {
          // Soft sub kick
          if (st >= startOffsetSec && st < totalDurationSec) {
            const t0 = baseTime + (st - startOffsetSec);
            const kick = audioCtx.createOscillator();
            const kg = audioCtx.createGain();
            kick.type = 'sine';
            kick.frequency.setValueAtTime(120, t0);
            kick.frequency.exponentialRampToValueAtTime(46, t0 + 0.11);
            kg.gain.setValueAtTime(0.28, t0);
            kg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
            kick.connect(kg);
            kg.connect(musicBus);
            kick.start(t0);
            kick.stop(t0 + 0.19);
            stoppable.push(kick);
          }
        }
        // Bouncy bassline on 0, 2, 3, 5, 6
        if (s === 0 || s === 2 || s === 3 || s === 5 || s === 6) {
          scheduleTone(chord.root, 'triangle', st, step * 0.8, 0.16);
        }
        // Bright chord pulse on offbeats
        if (s % 2 === 1) {
          scheduleHat(st, 0.065);
          chord.notes.slice(0, 3).forEach((f) => {
            scheduleTone(f * 1.0, 'triangle', st, step * 0.72, 0.06);
          });
        } else {
          const arpNote = chord.notes[s % chord.notes.length] * 2;
          scheduleTone(arpNote, 'sine', st, step * 0.55, 0.055);
        }
      }
    } else if (preset === 'relajante') {
      // Serene acoustic-style harp arpeggios + soft warm pad
      chord.notes.forEach((f) => {
        scheduleTone(f, 'sine', barStart, barDur * 0.98, 0.085);
      });
      const arpPattern = [0, 1, 2, 3, 2, 1];
      const step = barDur / arpPattern.length;
      arpPattern.forEach((noteIdx, i) => {
        const f = chord.notes[noteIdx];
        scheduleTone(f * 2, 'sine', barStart + i * step, step * 1.4, 0.065);
      });
    }
  }

  return stoppable;
}

export interface PromoAudioSessionParams {
  musicPreset: MusicPresetId;
  musicVolume: number; // 0..1
  customMusicBuffer: AudioBuffer | null;
  voiceEnabled: boolean;
  voiceBuffer: AudioBuffer | null;
  startOffsetSec: number;
  totalDurationSec: number;
  destinationNode?: MediaStreamAudioDestinationNode;
}

export function startPromoAudioSession(
  audioCtx: AudioContext,
  params: PromoAudioSessionParams
): () => void {
  const stoppable: Array<{ stop: (when?: number) => void }> = [];
  const baseTime = audioCtx.currentTime;

  const master = audioCtx.createGain();
  master.gain.setValueAtTime(1.0, baseTime);
  master.connect(audioCtx.destination);
  if (params.destinationNode) {
    master.connect(params.destinationNode);
  }

  // Music Bus with automatic gentle ducking while voiceover speaks
  const musicBus = audioCtx.createGain();
  musicBus.connect(master);

  const hasActiveVoice =
    params.voiceEnabled &&
    params.voiceBuffer !== null &&
    params.startOffsetSec < params.voiceBuffer.duration;

  const fullMusicLevel = Math.max(0.0001, params.musicVolume * 0.45);
  const duckedMusicLevel = Math.max(0.0001, params.musicVolume * 0.16);

  if (params.musicPreset !== 'none') {
    if (hasActiveVoice && params.voiceBuffer) {
      const voiceRemaining = params.voiceBuffer.duration - params.startOffsetSec;
      musicBus.gain.setValueAtTime(0.0001, baseTime);
      musicBus.gain.linearRampToValueAtTime(duckedMusicLevel, baseTime + 0.35);
      musicBus.gain.setValueAtTime(
        duckedMusicLevel,
        baseTime + Math.max(0.4, voiceRemaining)
      );
      musicBus.gain.linearRampToValueAtTime(
        fullMusicLevel,
        baseTime + voiceRemaining + 0.7
      );
    } else {
      musicBus.gain.setValueAtTime(0.0001, baseTime);
      musicBus.gain.linearRampToValueAtTime(fullMusicLevel, baseTime + 0.45);
    }

    const fadeOutStart = Math.max(
      0.5,
      params.totalDurationSec - params.startOffsetSec - 1.1
    );
    musicBus.gain.setValueAtTime(
      hasActiveVoice ? duckedMusicLevel : fullMusicLevel,
      baseTime + Math.max(0.46, fadeOutStart)
    );
    musicBus.gain.linearRampToValueAtTime(
      0.0001,
      baseTime + Math.max(0.6, params.totalDurationSec - params.startOffsetSec)
    );

    if (params.musicPreset === 'custom' && params.customMusicBuffer) {
      const src = audioCtx.createBufferSource();
      src.buffer = params.customMusicBuffer;
      src.loop = true;
      const offsetInTrack =
        params.customMusicBuffer.duration > 0
          ? params.startOffsetSec % params.customMusicBuffer.duration
          : 0;
      src.connect(musicBus);
      src.start(baseTime, offsetInTrack);
      src.stop(
        baseTime + Math.max(0.1, params.totalDurationSec - params.startOffsetSec + 0.1)
      );
      stoppable.push(src);
    } else if (params.musicPreset !== 'custom') {
      const presetNodes = schedulePresetMusic(
        audioCtx,
        params.musicPreset,
        musicBus,
        params.startOffsetSec,
        params.totalDurationSec
      );
      stoppable.push(...presetNodes);
    }
  }

  // Commercial Voiceover Bus
  if (hasActiveVoice && params.voiceBuffer) {
    const voiceBus = audioCtx.createGain();
    voiceBus.gain.setValueAtTime(1.0, baseTime);
    voiceBus.connect(master);

    const vSrc = audioCtx.createBufferSource();
    vSrc.buffer = params.voiceBuffer;
    vSrc.connect(voiceBus);
    vSrc.start(baseTime, params.startOffsetSec);
    stoppable.push(vSrc);
  }

  return () => {
    try {
      master.gain.cancelScheduledValues(audioCtx.currentTime);
      master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), audioCtx.currentTime);
      master.gain.linearRampToValueAtTime(0.0001, audioCtx.currentTime + 0.1);
      stoppable.forEach((node) => {
        try {
          node.stop(audioCtx.currentTime + 0.12);
        } catch {
          // already stopped
        }
      });
    } catch {
      // ignore cleanup error
    }
  };
}
