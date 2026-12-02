import React from 'react';
import Svg, { Rect, G, Line, Text as SvgText } from 'react-native-svg';

import { FONTS, BORDER_RADIUS, ColorScheme, font } from '../constants/theme';

const AXIS_W = 36;
const LABEL_H = 22;
const TOP_PAD = 8;
const SECTIONS = 4;
const BAR_GAP = 2;

function formatAxisLabel(label: string): string {
  const n = parseFloat(label);
  if (isNaN(n)) return label;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace('.', ',')}M`;
  if (n >= 10_000) return `${Math.round(n / 1_000)}K`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace('.', ',').replace(',0', '')}K`;
  return `${Math.round(n)}`;
}

interface Props {
  groups: { label: string; values: number[] }[];
  colors: string[];
  width: number;
  maxValue: number;
  height?: number;
  theme: ColorScheme;
}

// Barras agrupadas en SVG: siempre caben en el ancho dado (sin scroll)
export default function BarsChart({ groups, colors, width, maxValue, height = 180, theme }: Props) {
  const plotW = Math.max(width - AXIS_W, 1);
  const n = Math.max(groups.length, 1);
  const k = Math.max(colors.length, 1);
  const slot = plotW / n;
  // Etiquetas X: una de cada N cuando el hueco es estrecho, contando desde el final
  const maxChars = Math.max(1, ...groups.map((g) => g.label.length));
  const step = Math.max(1, Math.ceil((maxChars * 7 + 6) / slot));
  const maxBarW = k === 1 ? 36 : 16;
  const fill = k === 1 ? 0.6 : 0.8;
  const barW = Math.max(1, Math.min(maxBarW, (slot * fill - (k - 1) * BAR_GAP) / k));
  const groupW = k * barW + (k - 1) * BAR_GAP;
  const baseY = TOP_PAD + height;
  const labelProps = { fill: theme.textMuted, fontSize: FONTS.sizes.xs, fontFamily: font('regular').fontFamily };

  return (
    <Svg width={width} height={baseY + LABEL_H}>
      {Array.from({ length: SECTIONS + 1 }, (_, i) => {
        const v = (maxValue / SECTIONS) * i;
        const y = baseY - (i / SECTIONS) * height;
        return (
          <G key={i}>
            <SvgText x={AXIS_W - 6} y={y + 3} textAnchor="end" {...labelProps}>
              {formatAxisLabel(String(v))}
            </SvgText>
            {i === 0 && <Line x1={AXIS_W} y1={y} x2={width} y2={y} stroke={theme.border} strokeWidth={1} />}
          </G>
        );
      })}
      {groups.map((g, i) => {
        const x0 = AXIS_W + slot * i + (slot - groupW) / 2;
        return (
          <G key={i}>
            {g.values.map((val, s) => {
              const h = Math.max((val / maxValue) * height, val > 0 ? 2 : 0);
              return (
                <Rect
                  key={s}
                  x={x0 + s * (barW + BAR_GAP)}
                  y={baseY - h}
                  width={barW}
                  height={h}
                  rx={BORDER_RADIUS.sm}
                  ry={BORDER_RADIUS.sm}
                  fill={colors[s]}
                />
              );
            })}
            {(groups.length - 1 - i) % step === 0 && (
              <SvgText x={x0 + groupW / 2} y={baseY + 15} textAnchor="middle" {...labelProps}>
                {g.label}
              </SvgText>
            )}
          </G>
        );
      })}
    </Svg>
  );
}
