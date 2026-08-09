import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Polyline, Line, Circle } from 'react-native-svg';
import { radius, spacing, fonts, type ThemeColors } from '@/lib/theme';
import { useTheme, useThemedStyles } from '@/lib/use-theme';

export interface ScoreSeries {
  playerId: string;
  name: string;
  values: (number | null)[];
}

const PADDING = { top: 12, right: 12, bottom: 8, left: 34 };

export function ScoreChart({ series, height = 180 }: { series: ScoreSeries[]; height?: number }) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [width, setWidth] = useState(0);

  const palette = [
    colors.primaryLight, colors.accent, colors.success,
    colors.danger, colors.gold, colors.primary,
  ];

  const points = series.flatMap((s) => s.values.filter((v): v is number => v !== null));
  if (points.length === 0) return null;

  const rawMin = Math.min(...points, 0);
  const rawMax = Math.max(...points, 0);
  const span = rawMax - rawMin || 1;
  const min = rawMin - span * 0.08;
  const max = rawMax + span * 0.08;

  const steps = Math.max(...series.map((s) => s.values.length)) - 1;
  const plotW = Math.max(width - PADDING.left - PADDING.right, 1);
  const plotH = height - PADDING.top - PADDING.bottom;

  const x = (i: number) => PADDING.left + (steps === 0 ? plotW / 2 : (i / steps) * plotW);
  const y = (v: number) => PADDING.top + plotH - ((v - min) / (max - min)) * plotH;

  const zeroY = y(0);
  const showZero = rawMin < 0;

  return (
    <View style={styles.wrap} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 && (
        <Svg width={width} height={height}>
          <Line
            x1={PADDING.left} y1={PADDING.top} x2={PADDING.left} y2={PADDING.top + plotH}
            stroke={colors.border} strokeWidth={1}
          />
          {showZero && (
            <Line
              x1={PADDING.left} y1={zeroY} x2={width - PADDING.right} y2={zeroY}
              stroke={colors.textMuted} strokeWidth={1} strokeDasharray="3 3"
            />
          )}
          {series.map((s, si) => {
            const color = palette[si % palette.length];
            // A null marks a player who had not joined yet, so the line restarts
            // rather than diving to zero.
            const segments: string[][] = [];
            let current: string[] = [];
            s.values.forEach((v, i) => {
              if (v === null) {
                if (current.length) segments.push(current);
                current = [];
                return;
              }
              current.push(`${x(i)},${y(v)}`);
            });
            if (current.length) segments.push(current);

            return (
              <React.Fragment key={s.playerId}>
                {segments.map((seg, i) =>
                  seg.length === 1 ? (
                    <Circle
                      key={i}
                      cx={parseFloat(seg[0].split(',')[0])}
                      cy={parseFloat(seg[0].split(',')[1])}
                      r={2.5}
                      fill={color}
                    />
                  ) : (
                    <Polyline
                      key={i}
                      points={seg.join(' ')}
                      fill="none"
                      stroke={color}
                      strokeWidth={2}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                    />
                  )
                )}
              </React.Fragment>
            );
          })}
        </Svg>
      )}
      <View style={styles.axisLabels} pointerEvents="none">
        <Text style={styles.axisText}>{Math.round(rawMax)}</Text>
        <Text style={styles.axisText}>{Math.round(rawMin)}</Text>
      </View>
      <View style={styles.legend}>
        {series.map((s, si) => (
          <View key={s.playerId} style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: palette[si % palette.length] }]} />
            <Text style={styles.legendText}>{s.name}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const makeStyles = (colors: ThemeColors) => StyleSheet.create({
  wrap: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.sm,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  axisLabels: {
    position: 'absolute',
    left: spacing.sm,
    top: spacing.sm + 6,
    bottom: 40,
    justifyContent: 'space-between',
  },
  axisText: { fontSize: 10, fontFamily: fonts.semiBold, color: colors.textMuted },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.xs,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { fontSize: 11, fontFamily: fonts.semiBold, color: colors.textSecondary },
});
