import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Sparkles } from 'lucide-react-native';
import {
  parseQuickLogInput,
  type Activity,
  type QuickLogMatch,
} from '@routinely/shared';
import { radius, spacing, typography, useTheme } from '../theme';
import { ScalePressable } from './AnimatedPrimitives';
import { Card } from './Card';

interface QuickLogBarProps {
  activities: Activity[];
  disabled?: boolean;
  onApplyMatches: (matches: QuickLogMatch[]) => Promise<void>;
}

export function QuickLogBar({
  activities,
  disabled = false,
  onApplyMatches,
}: QuickLogBarProps) {
  const { colors } = useTheme();
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);

  const matches = useMemo(
    () => parseQuickLogInput(text, activities),
    [activities, text]
  );

  const handleSubmit = async () => {
    if (disabled || matches.length === 0) return;
    setSaving(true);
    try {
      await onApplyMatches(matches);
      setText('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card padded style={styles.card}>
      <View style={styles.labelRow}>
        <Sparkles size={15} color={colors.accent} />
        <Text style={[typography.caption, { color: colors.textSecondary }]}>
          Quick Log (e.g. "water 1.5 and read 20 pages")
        </Text>
      </View>

      <View style={styles.inputRow}>
        <TextInput
          value={text}
          onChangeText={setText}
          editable={!disabled}
          onSubmitEditing={() => void handleSubmit()}
          placeholder="Type what you did..."
          placeholderTextColor={colors.textMuted}
          style={[
            styles.input,
            {
              color: colors.textPrimary,
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.borderSubtle,
            },
          ]}
        />
        <ScalePressable
          scaleTo={0.93}
          disabled={disabled || saving || matches.length === 0}
          onPress={() => void handleSubmit()}
          style={[
            styles.logBtn,
            {
              backgroundColor:
                matches.length > 0 ? colors.accent : colors.surfaceSubtle,
              opacity: disabled || saving ? 0.6 : 1,
            },
          ]}
        >
          <Text
            style={[
              typography.caption,
              {
                color:
                  matches.length > 0 ? colors.accentText : colors.textMuted,
              },
            ]}
          >
            {saving ? '...' : matches.length > 0 ? `Log (${matches.length})` : 'Log'}
          </Text>
        </ScalePressable>
      </View>

      {matches.length > 0 ? (
        <View style={styles.previewRow}>
          {matches.map((m) => (
            <View
              key={m.activityId}
              style={[
                styles.previewChip,
                {
                  backgroundColor: colors.accentSoft,
                  borderColor: colors.borderSubtle,
                },
              ]}
            >
              <Text style={[typography.micro, { color: colors.accent }]}>
                {m.title}:{' '}
                {m.trackingType === 'checkbox'
                  ? 'Done'
                  : `+${m.value} ${m.targetUnit}`}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  inputRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 5,
    fontSize: 14,
  },
  logBtn: {
    height: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
  },
  previewChip: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radius.full,
    borderWidth: 1,
  },
});
