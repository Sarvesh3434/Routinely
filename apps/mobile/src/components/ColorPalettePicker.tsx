import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Palette, RotateCcw } from 'lucide-react-native';
import type { AccentTheme } from '@routinely/shared';
import { radius, spacing, typography, useTheme } from '../theme';
import {
  ACCENT_PALETTES,
  CUSTOM_SWATCH_PRESETS,
  normalizeHexColor,
} from '../theme/tokens';
import { ScalePressable } from './AnimatedPrimitives';

interface ColorPalettePickerProps {
  onSelectPreset: (theme: AccentTheme) => Promise<void>;
  onSelectCustomHex: (hex: string | null) => Promise<void>;
}

export function ColorPalettePicker({
  onSelectPreset,
  onSelectCustomHex,
}: ColorPalettePickerProps) {
  const { colors, accentTheme, customAccentHex, setAccentTheme, setCustomAccentHex } =
    useTheme();
  const [hexDraft, setHexDraft] = useState(customAccentHex ?? colors.accent);
  const [hexError, setHexError] = useState<string | null>(null);

  useEffect(() => {
    if (customAccentHex) {
      setHexDraft(customAccentHex);
    }
  }, [customAccentHex]);

  const handlePreset = async (id: AccentTheme) => {
    setHexError(null);
    setAccentTheme(id);
    setCustomAccentHex(null);
    await onSelectCustomHex(null);
    await onSelectPreset(id);
  };

  const handleApplyHex = async (raw: string) => {
    const normalized = normalizeHexColor(raw);
    if (!normalized) {
      setHexError('Use a valid hex code like #06B6D4');
      return;
    }
    setHexError(null);
    setHexDraft(normalized);
    setCustomAccentHex(normalized);
    await onSelectCustomHex(normalized);
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Palette size={16} color={colors.accent} />
        <Text style={[typography.bodyMedium, { color: colors.textPrimary, flex: 1 }]}>
          Color Palette (10 Presets)
        </Text>
        {customAccentHex ? (
          <ScalePressable
            scaleTo={0.94}
            onPress={() => void handlePreset(accentTheme)}
            style={[
              styles.resetBtn,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.borderSubtle,
              },
            ]}
          >
            <RotateCcw size={12} color={colors.textSecondary} />
            <Text style={[typography.micro, { color: colors.textSecondary }]}>
              Reset
            </Text>
          </ScalePressable>
        ) : null}
      </View>

      <View style={styles.grid}>
        {ACCENT_PALETTES.map((p) => {
          const active = !customAccentHex && accentTheme === p.id;
          return (
            <ScalePressable
              key={p.id}
              scaleTo={0.94}
              onPress={() => void handlePreset(p.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[
                styles.chip,
                {
                  backgroundColor: active
                    ? colors.accentSoft
                    : colors.surfaceSubtle,
                  borderColor: active ? colors.accent : colors.borderSubtle,
                },
              ]}
            >
              <View style={[styles.swatch, { backgroundColor: p.swatch }]} />
              <Text
                style={[
                  typography.micro,
                  {
                    color: active ? colors.accent : colors.textPrimary,
                    fontWeight: active ? '700' : '500',
                  },
                ]}
              >
                {p.label}
              </Text>
            </ScalePressable>
          );
        })}
      </View>

      <View
        style={[
          styles.customSection,
          { borderTopColor: colors.borderSubtle },
        ]}
      >
        <Text style={[typography.caption, { color: colors.textSecondary }]}>
          Custom Accent Color
        </Text>

        <View style={styles.swatchRow}>
          {CUSTOM_SWATCH_PRESETS.map((hex) => {
            const active = customAccentHex === hex;
            return (
              <ScalePressable
                key={hex}
                scaleTo={0.88}
                onPress={() => void handleApplyHex(hex)}
                accessibilityLabel={`Custom color ${hex}`}
              >
                <View
                  style={[
                    styles.colorDot,
                    {
                      backgroundColor: hex,
                      borderColor: active ? colors.textPrimary : 'transparent',
                      borderWidth: active ? 2.5 : 0,
                    },
                  ]}
                />
              </ScalePressable>
            );
          })}
        </View>

        <View style={styles.hexRow}>
          <View
            style={[
              styles.previewDot,
              {
                backgroundColor: normalizeHexColor(hexDraft) ?? colors.accent,
                borderColor: colors.borderSubtle,
              },
            ]}
          />
          <TextInput
            value={hexDraft}
            onChangeText={(t) => {
              setHexDraft(t);
              if (hexError) setHexError(null);
            }}
            autoCapitalize="characters"
            maxLength={7}
            placeholder="#2563EB"
            placeholderTextColor={colors.textMuted}
            style={[
              styles.hexInput,
              {
                color: colors.textPrimary,
                backgroundColor: colors.surfaceSubtle,
                borderColor: hexError ? colors.danger : colors.borderSubtle,
              },
            ]}
          />
          <ScalePressable
            scaleTo={0.94}
            onPress={() => void handleApplyHex(hexDraft)}
            style={[styles.applyBtn, { backgroundColor: colors.accent }]}
          >
            <Text style={[typography.caption, { color: colors.accentText }]}>
              Apply
            </Text>
          </ScalePressable>
        </View>

        {hexError ? (
          <Text style={[typography.micro, { color: colors.danger }]}>
            {hexError}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm + 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 3,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  swatch: {
    width: 12,
    height: 12,
    borderRadius: radius.full,
  },
  customSection: {
    marginTop: spacing.xs,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    gap: spacing.sm,
  },
  swatchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  colorDot: {
    width: 28,
    height: 28,
    borderRadius: radius.full,
  },
  hexRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  previewDot: {
    width: 34,
    height: 34,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  hexInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 4,
    fontSize: 14,
  },
  applyBtn: {
    height: 38,
    paddingHorizontal: spacing.md + 2,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
