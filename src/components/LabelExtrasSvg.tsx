/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo } from 'react';
import { Barcode, Calendar } from 'lucide-react';
import {
  computeInsideExtrasRects,
  encodeCode128B,
  type LabelExtrasConfig,
} from '../utils/labelExtras';

export function BarcodeSvg({
  x,
  y,
  w,
  h,
  value,
  drawBackground = true,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  value: string;
  drawBackground?: boolean;
}) {
  const encoded = useMemo(() => encodeCode128B(value), [value]);
  const quietX = w * 0.05;
  const innerW = w - quietX * 2;
  const textH = h * 0.24;
  const barsTop = y + h * 0.08;
  const barsH = Math.max(h - textH - h * 0.14, h * 0.4);
  const modW = innerW / encoded.totalModules;
  const fontSize = Math.min(textH * 0.85, (innerW / Math.max(encoded.text.length, 6)) * 1.45);
  const radius = Math.min(h * 0.12, w * 0.06);

  return (
    <g>
      {drawBackground && (
        <rect x={x} y={y} width={w} height={h} rx={radius} ry={radius} fill="#FFFFFF" />
      )}
      {encoded.bars.map((bar, idx) => (
        <rect
          key={idx}
          x={x + quietX + bar.x * modW}
          y={barsTop}
          width={Math.max(bar.w * modW, 0.005)}
          height={barsH}
          fill="#0F172A"
        />
      ))}
      <text
        x={x + w / 2}
        y={y + h - h * 0.04}
        textAnchor="middle"
        fill="#0F172A"
        fontSize={fontSize}
        fontWeight="700"
        fontFamily="JetBrains Mono, monospace"
      >
        {encoded.text}
      </text>
    </g>
  );
}

export function ExpiryBadgeSvg({
  x,
  y,
  w,
  h,
  extras,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  extras: LabelExtrasConfig;
}) {
  const radius = Math.min(h * 0.16, w * 0.08);
  const strokeW = Math.max(h * 0.035, 0.006);
  const label = (extras.expiryLabel || 'CAD:').trim();
  const labelFontSize = Math.min(h * 0.42, w * 0.15);
  const padX = w * 0.07;
  const labelApproxW = label.length * labelFontSize * 0.62;
  const valueStartX = x + padX + labelApproxW + w * 0.04;
  const valueAreaW = Math.max(w - (valueStartX - x) - padX, w * 0.25);
  const val = (extras.expiryValue || '12/2027').trim();
  const valFontSize = Math.min(h * 0.44, (valueAreaW / Math.max(val.length, 4)) * 1.55);

  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={radius}
        ry={radius}
        fill="#FFFFFF"
        stroke="#64748B"
        strokeWidth={strokeW}
      />
      <text
        x={x + padX}
        y={y + h * 0.62}
        fill="#334155"
        fontSize={labelFontSize}
        fontWeight="800"
        fontFamily="Plus Jakarta Sans, Arial, sans-serif"
      >
        {label}
      </text>

      {extras.expiryBlankBox ? (
        <line
          x1={valueStartX}
          y1={y + h * 0.72}
          x2={valueStartX + valueAreaW}
          y2={y + h * 0.72}
          stroke="#94A3B8"
          strokeWidth={Math.max(h * 0.03, 0.005)}
        />
      ) : (
        <text
          x={valueStartX + valueAreaW / 2}
          y={y + h * 0.63}
          textAnchor="middle"
          fill="#0F172A"
          fontSize={valFontSize}
          fontWeight="700"
          fontFamily="JetBrains Mono, monospace"
        >
          {val}
        </text>
      )}
    </g>
  );
}

export function InsideExtrasSvg({
  w,
  h,
  extras,
}: {
  w: number;
  h: number;
  extras: LabelExtrasConfig;
}) {
  if (!extras.showExpiry && !extras.showBarcode) return null;

  const { expiryRect, barcodeRect } = computeInsideExtrasRects(w, h, extras);

  return (
    <g>
      {extras.showExpiry && (
        <ExpiryBadgeSvg
          x={expiryRect.x}
          y={expiryRect.y}
          w={expiryRect.w}
          h={expiryRect.h}
          extras={extras}
        />
      )}
      {extras.showBarcode && (
        <BarcodeSvg
          x={barcodeRect.x}
          y={barcodeRect.y}
          w={barcodeRect.w}
          h={barcodeRect.h}
          value={extras.barcodeValue}
        />
      )}
    </g>
  );
}

const POSITION_PRESETS = [
  { label: 'Inf. izq.', x: 4, y: 88 },
  { label: 'Inf. centro', x: 50, y: 88 },
  { label: 'Inf. der.', x: 96, y: 88 },
  { label: 'Sup. izq.', x: 4, y: 8 },
  { label: 'Sup. der.', x: 96, y: 8 },
];

const CORNER_PRESETS = [
  { label: 'Recta', mm: 0 },
  { label: '2 mm', mm: 2 },
  { label: '4 mm', mm: 4 },
  { label: '6 mm', mm: 6 },
  { label: '10 mm', mm: 10 },
];

export function LabelExtrasControls({
  extras,
  onChange,
  showPositionControls = false,
}: {
  extras: LabelExtrasConfig;
  onChange: (next: LabelExtrasConfig) => void;
  showPositionControls?: boolean;
}) {
  const cornerMm = Math.max(0, Number(extras.cornerRadiusMm ?? 0));

  return (
    <div className="space-y-3 pt-3 border-t border-slate-200">
      {/* Rounded Corners Control */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="flex items-center gap-2 font-semibold text-slate-800">
            <span
              aria-hidden="true"
              className="w-4 h-4 border-2 border-emerald-700 bg-emerald-50 inline-block shrink-0"
              style={{ borderRadius: `${Math.min(cornerMm * 0.75, 7)}px` }}
            />
            <span>Esquinas redondeadas</span>
          </span>
          <span className="font-mono text-[11px] font-semibold text-emerald-800 tabular-nums">
            {cornerMm === 0 ? 'Rectas (0 mm)' : `${cornerMm.toFixed(cornerMm % 1 === 0 ? 0 : 1)} mm`}
          </span>
        </div>

        <input
          type="range"
          min={0}
          max={20}
          step={0.5}
          value={cornerMm}
          aria-label="Radio de esquinas redondeadas en milímetros"
          onChange={(e) =>
            onChange({ ...extras, cornerRadiusMm: Number(e.target.value) })
          }
          className="w-full accent-emerald-800"
        />

        <div className="flex flex-wrap gap-1.5">
          {CORNER_PRESETS.map((preset) => {
            const active = Math.abs(cornerMm - preset.mm) < 0.01;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => onChange({ ...extras, cornerRadiusMm: preset.mm })}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-800 text-white border-emerald-800'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <p className="text-[11px] text-slate-500">
          Se aplica en la vista previa y al descargar en PDF/PNG (con guía de corte punteada si está activa).
        </p>
      </div>

      <span className="block text-xs font-semibold text-slate-800 pt-1">
        Espacio dentro de la etiqueta (caducidad y código de barras)
      </span>

      {/* Expiry Date Toggle + Options */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5">
        <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
          <span className="flex items-center gap-2 font-semibold text-slate-800">
            <Calendar className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
            <span>Espacio para fecha de caducidad</span>
          </span>
          <input
            type="checkbox"
            checked={extras.showExpiry}
            onChange={(e) => onChange({ ...extras, showExpiry: e.target.checked })}
            className="accent-emerald-800"
          />
        </label>

        {extras.showExpiry && (
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1 text-[11px] text-slate-600">
                <span>Texto indicador</span>
                <input
                  type="text"
                  maxLength={14}
                  value={extras.expiryLabel}
                  onChange={(e) => onChange({ ...extras, expiryLabel: e.target.value })}
                  placeholder="CAD:"
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold text-slate-900"
                />
              </label>

              <label className="block space-y-1 text-[11px] text-slate-600">
                <span>Fecha impresa</span>
                <input
                  type="text"
                  maxLength={14}
                  disabled={extras.expiryBlankBox}
                  value={extras.expiryValue}
                  onChange={(e) => onChange({ ...extras, expiryValue: e.target.value })}
                  placeholder="12/2027"
                  className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-mono text-xs text-slate-900 disabled:opacity-50"
                />
              </label>
            </div>

            <label className="flex items-center gap-2 text-[11px] text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={extras.expiryBlankBox}
                onChange={(e) => onChange({ ...extras, expiryBlankBox: e.target.checked })}
                className="accent-emerald-800"
              />
              <span>Dejar línea en blanco para sellar o escribir a mano</span>
            </label>

            {showPositionControls && (
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex flex-wrap gap-1.5">
                  {POSITION_PRESETS.map((pos) => (
                    <button
                      key={`exp-${pos.label}`}
                      type="button"
                      onClick={() =>
                        onChange({ ...extras, expiryX: pos.x, expiryY: pos.y })
                      }
                      className="px-2 py-1 text-[10px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                    >
                      {pos.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-2 text-[10px] text-slate-600">
                  <label className="space-y-0.5">
                    <span>Horizontal ({Math.round(extras.expiryX ?? 5)}%)</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={extras.expiryX ?? 5}
                      onChange={(e) =>
                        onChange({ ...extras, expiryX: Number(e.target.value) })
                      }
                      className="w-full accent-emerald-800"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span>Vertical ({Math.round(extras.expiryY ?? 80)}%)</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={extras.expiryY ?? 80}
                      onChange={(e) =>
                        onChange({ ...extras, expiryY: Number(e.target.value) })
                      }
                      className="w-full accent-emerald-800"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span>Tamaño ({Math.round((extras.expiryScale ?? 1) * 100)}%)</span>
                    <input
                      type="range"
                      min={0.6}
                      max={1.6}
                      step={0.05}
                      value={extras.expiryScale ?? 1}
                      onChange={(e) =>
                        onChange({ ...extras, expiryScale: Number(e.target.value) })
                      }
                      className="w-full accent-emerald-800"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Barcode Toggle + Options */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2.5">
        <label className="flex items-center justify-between gap-2 text-xs cursor-pointer">
          <span className="flex items-center gap-2 font-semibold text-slate-800">
            <Barcode className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
            <span>Código de barras (Code 128)</span>
          </span>
          <input
            type="checkbox"
            checked={extras.showBarcode}
            onChange={(e) => onChange({ ...extras, showBarcode: e.target.checked })}
            className="accent-emerald-800"
          />
        </label>

        {extras.showBarcode && (
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <label className="block space-y-1 text-[11px] text-slate-600">
              <span>Número o código del producto</span>
              <input
                type="text"
                maxLength={24}
                value={extras.barcodeValue}
                onChange={(e) => onChange({ ...extras, barcodeValue: e.target.value })}
                placeholder="7501234567890"
                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg font-mono text-xs text-slate-900"
              />
            </label>

            {showPositionControls && (
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex flex-wrap gap-1.5">
                  {POSITION_PRESETS.map((pos) => (
                    <button
                      key={`bar-${pos.label}`}
                      type="button"
                      onClick={() =>
                        onChange({ ...extras, barcodeX: pos.x, barcodeY: pos.y })
                      }
                      className="px-2 py-1 text-[10px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                    >
                      {pos.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-2 text-[10px] text-slate-600">
                  <label className="space-y-0.5">
                    <span>Horizontal ({Math.round(extras.barcodeX ?? 58)}%)</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={extras.barcodeX ?? 58}
                      onChange={(e) =>
                        onChange({ ...extras, barcodeX: Number(e.target.value) })
                      }
                      className="w-full accent-emerald-800"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span>Vertical ({Math.round(extras.barcodeY ?? 74)}%)</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={extras.barcodeY ?? 74}
                      onChange={(e) =>
                        onChange({ ...extras, barcodeY: Number(e.target.value) })
                      }
                      className="w-full accent-emerald-800"
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span>Tamaño ({Math.round((extras.barcodeScale ?? 1) * 100)}%)</span>
                    <input
                      type="range"
                      min={0.6}
                      max={1.6}
                      step={0.05}
                      value={extras.barcodeScale ?? 1}
                      onChange={(e) =>
                        onChange({ ...extras, barcodeScale: Number(e.target.value) })
                      }
                      className="w-full accent-emerald-800"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
