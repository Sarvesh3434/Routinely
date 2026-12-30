import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { BedDouble, Coffee, X } from 'lucide-react-native';
import type { RestDayType, ScheduledRestDay } from '@routinely/shared';
import { radius, spacing, typography, useTheme } from '../theme';
import { ScalePressable } from './AnimatedPrimitives';
import { Card } from './Card';
import { getRestDayStyle } from './heatmapColors';

interface RestDayCardProps {
  dateStr: string;
  isFuture: boolean;
  existing: ScheduledRestDay | null;
  onSave: (input: {
    restDate: string;
    dayType: RestDayType;
    note: string | null;
  }) => Promise<void>;
  onRemove: (restDate: string) => Promise<void>;
}

export function RestDayCard({
  dateStr,
  isFuture,
  existing,
  onSave,
  onRemove,
}: RestDayCardProps) {
  const { colors, resolvedScheme } = useTheme();
  const [note, setNote] = useState(existing?.note ?? '');
  const [saving, setSaving] = useState(false);

  const restVisual = getRestDayStyle(resolvedScheme, 'rest');
  const cheatVisual = getRestDayStyle(resolvedScheme, 'cheat');
  const activeVisual = existing
    ? getRestDayStyle(resolvedScheme, existing.dayType)
    : null;

  useEffect(() => {
    setNote(existing?.note ?? '');
  }, [dateStr, existing?.note]);

  const handleSet = async (dayType: RestDayType) => {
    setSaving(true);
    try {
      await onSave({
        restDate: dateStr,
        dayType,
        note: note.trim() ? note.trim() : null,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    setSaving(true);
    try {
      await onRemove(dateStr);
      setNote('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card
      style={[
        styles.card,
        activeVisual
          ? {
              backgroundColor: activeVisual.bg,
              borderColor: activeVisual.border,
            }
          : undefined,
      ]}
    >
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text
            style={[
              typography.titleSm,
              { color: activeVisual ? activeVisual.text : colors.textPrimary },
            ]}
          >
            {activeVisual
              ? `${activeVisual.label} Scheduled`
              : isFuture
                ? 'Plan Rest / Cheat Day'
                : 'Mark Rest / Cheat Day'}
          </Text>
          <Text
            style={[
              typography.micro,
              { color: activeVisual ? activeVisual.text : colors.textMuted },
            ]}
          >
            {activeVisual
              ? `${dateStr} · Streak protected automatically`
              : isFuture
                ? `Schedule ${dateStr} off in advance — streak stays safe`
                : 'Skip this day without breaking your streak'}
          </Text>
        </View>
        {existing ? (
          <ScalePressable
            disabled={saving}
            scaleTo={0.9}
            onPress={() => void handleRemove()}
            accessibilityLabel="Remove scheduled rest or cheat day"
            style={[
              styles.removeBtn,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.borderSubtle,
              },
            ]}
          >
            <X size={15} color={colors.textSecondary} />
          </ScalePressable>
        ) : null}
      </View>

      <View style={styles.buttonsRow}>
        <ScalePressable
          disabled={saving}
          scaleTo={0.95}
          onPress={() => void handleSet('rest')}
          style={[
            styles.typeBtn,
            {
              backgroundColor:
                existing?.dayType === 'rest'
                  ? restVisual.border
                  : colors.surfaceSubtle,
              borderColor:
                existing?.dayType === 'rest'
                  ? restVisual.border
                  : colors.borderSubtle,
            },
          ]}
        >
          <BedDouble
            size={16}
            color={
              existing?.dayType === 'rest' ? '#FFFFFF' : restVisual.text
            }
          />
          <Text
            style={[
              typography.caption,
              {
                color:
                  existing?.dayType === 'rest' ? '#FFFFFF' : restVisual.text,
                fontWeight: existing?.dayType === 'rest' ? '700' : '600',
              },
            ]}
          >
            Rest Day (R)
          </Text>
        </ScalePressable>

        <ScalePressable
          disabled={saving}
          scaleTo={0.95}
          onPress={() => void handleSet('cheat')}
          style={[
            styles.typeBtn,
            {
              backgroundColor:
                existing?.dayType === 'cheat'
                  ? cheatVisual.border
                  : colors.surfaceSubtle,
              borderColor:
                existing?.dayType === 'cheat'
                  ? cheatVisual.border
                  : colors.borderSubtle,
            },
          ]}
        >
          <Coffee
            size={16}
            color={
              existing?.dayType === 'cheat' ? '#FFFFFF' : cheatVisual.text
            }
          />
          <Text
            style={[
              typography.caption,
              {
                color:
                  existing?.dayType === 'cheat' ? '#FFFFFF' : cheatVisual.text,
                fontWeight: existing?.dayType === 'cheat' ? '700' : '600',
              },
            ]}
          >
            Cheat Day (C)
          </Text>
        </ScalePressable>
      </View>

      <View style={styles.noteRow}>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="Optional note (e.g. Travel, Recovery, Party)"
          placeholderTextColor={colors.textMuted}
          style={[
            styles.noteInput,
            {
              color: colors.textPrimary,
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.borderSubtle,
            },
          ]}
        />
        {existing ? (
          <ScalePressable
            disabled={saving}
            scaleTo={0.94}
            onPress={() => void handleSet(existing.dayType)}
            style={[
              styles.saveNoteBtn,
              {
                backgroundColor: colors.surfaceSubtle,
                borderColor: colors.borderSubtle,
              },
            ]}
          >
            <Text style={[typography.micro, { color: colors.textPrimary }]}>
              Save
            </Text>
          </ScalePressable>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm + 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  removeBtn: {
    width: 30,
    height: 30,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  typeBtn: {
    flex: 1,
    height: 40,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs + 2,
  },
  noteRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  noteInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 3,
    fontSize: 13,
  },
  saveNoteBtn: {
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    justifyContent: 'center',
  },
});
