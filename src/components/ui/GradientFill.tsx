import { useId, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

export interface GradientStop {
  offset: number;
  color: string;
  opacity?: number;
}

interface GradientFillProps {
  stops: GradientStop[];
  /** Gradient direction in unit coordinates. Defaults to top → bottom. */
  from?: { x: number; y: number };
  to?: { x: number; y: number };
  borderRadius?: number;
}

/**
 * Absolutely positioned SVG gradient that fills its parent. Put it first
 * inside a View with `overflow: 'hidden'`. Uses react-native-svg, which ships
 * in Expo Go, so we don't need another native dependency.
 */
export function GradientFill({
  stops,
  from = { x: 0, y: 0 },
  to = { x: 0, y: 1 },
  borderRadius = 0,
}: GradientFillProps) {
  const id = `g${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const [size, setSize] = useState({ width: 0, height: 0 });

  // Measure the parent and draw the SVG at that exact pixel size. With "100%" sizing on iOS, the SVG
  // keeps its first-layout size when the parent later grows (text wrapping, fonts loading, entrance
  // animations), leaving the bottom/right of cards and buttons unpainted.
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
  };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" onLayout={onLayout}>
      {size.width > 0 && size.height > 0 && (
        <Svg width={size.width} height={size.height}>
          <Defs>
            <LinearGradient id={id} x1={from.x} y1={from.y} x2={to.x} y2={to.y}>
              {stops.map((s) => (
                <Stop key={s.offset} offset={s.offset} stopColor={s.color} stopOpacity={s.opacity ?? 1} />
              ))}
            </LinearGradient>
          </Defs>
          <Rect width={size.width} height={size.height} rx={borderRadius} fill={`url(#${id})`} />
        </Svg>
      )}
    </View>
  );
}
