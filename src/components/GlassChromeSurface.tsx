import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

export interface GlassChromeSurfaceProps {
  position?: 'top' | 'bottom';
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/**
 * Edge-to-edge lightly bright smoky translucent gradient overlay for immersive chrome.
 * Attaches seamlessly to the top status bar / bottom screen edge without hard box borders.
 */
export function GlassChromeSurface({
  position = 'top',
  style,
  children,
}: GlassChromeSurfaceProps) {
  const colors: readonly [string, string, ...string[]] =
    position === 'top'
      ? ['rgba(42, 48, 62, 0.56)', 'rgba(50, 56, 72, 0.30)', 'rgba(50, 56, 72, 0)']
      : ['rgba(44, 50, 66, 0)', 'rgba(44, 50, 66, 0.52)', 'rgba(34, 40, 54, 0.68)', 'rgba(26, 30, 42, 0.76)'];

  const locations: readonly [number, number, ...number[]] =
    position === 'top' ? [0, 0.62, 1] : [0, 0.25, 0.62, 1];

  return (
    <View style={[styles.container, style]}>
      <LinearGradient
        pointerEvents="none"
        colors={colors}
        locations={locations}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    backgroundColor: 'transparent',
  },
});
