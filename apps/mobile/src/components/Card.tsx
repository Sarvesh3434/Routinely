import React from 'react';
import { Platform, StyleSheet, View, type ViewProps } from 'react-native';
import { radius, spacing, useTheme } from '../theme';

interface CardProps extends ViewProps {
  children: React.ReactNode;
  padded?: boolean;
}

export function Card({ children, padded = true, style, ...rest }: CardProps) {
  const { colors, resolvedScheme } = useTheme();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.borderSubtle,
        },
        resolvedScheme === 'light' && styles.lightShadow,
        padded && styles.padded,
        style,
      ]}
      {...rest}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  lightShadow:
    Platform.OS === 'web'
      ? {
          shadowColor: '#0F172A',
          shadowOpacity: 0.05,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 4 },
        }
      : {
          elevation: 2,
          shadowColor: '#0F172A',
          shadowOpacity: 0.06,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 3 },
        },
  padded: {
    padding: spacing.lg,
  },
});
