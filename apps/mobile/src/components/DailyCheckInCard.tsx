import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import type { DailyCheckIn, DailyMood } from '@routinely/shared';
import { radius, spacing, typography, useTheme } from '../theme';
import { ScalePressable } from './AnimatedPrimitives';
import { Card } from './Card';

const MOOD_OPTIONS: { value: DailyMood; label: string; emoji: string }[] = [
  { value: 'great', label: 'Great', emoji: '😄' },
  { value: 'good', label: 'Good', emoji: '🙂' },
  { value: 'okay', label: 'Okay', emoji: '😐' },
  { value: 'low', label: 'Low', emoji: '😔' },
  { value: 'rough', label: 'Rough', emoji: '😫' },
];

interface DailyCheckInCardProps {
  dateStr: string;
  existing: DailyCheckIn | null;
  onSave: (input: {
    checkInDate: string;
    mood: DailyMood;
    energy: number;
    note: string | null;
  }) => Promise<void>;
}

export function DailyCheckInCard({
  dateStr,
  existing,
  onSave,
}: DailyCheckInCardProps) {
  const { colors } = useTheme();
  const [mood, setMood] = useState<DailyMood | null>(existing?.mood ?? null);
  const [energy, setEnergy] = useState<number>(existing?.energy ?? 3);
  const [note, setNote] = useState<string>(existing?.note ?? '');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setMood(existing?.mood ?? null);
    setEnergy(existing?.energy ?? 3);
    setNote(existing?.note ?? '');
    setSavedNotice(false);
  }, [dateStr, existing?.energy, existing?.mood, existing?.note]);

  const handleSelectMood = async (nextMood: DailyMood) => {
    setMood(nextMood);
    await onSave({
      checkInDate: dateStr,
      mood: nextMood,
      energy,
      note: note.trim() ? note.trim() : null,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleSaveNote = async () => {
    if (!mood) return;
    await onSave({
      checkInDate: dateStr,
      mood,
      energy,
      note: note.trim() ? note.trim() : null,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <Card style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
          Daily Check-In
        </Text>
        <Text
          style={[
            typography.micro,
            { color: savedNotice ? colors.success : colors.textMuted },
          ]}
        >
          {savedNotice ? 'Saved' : mood ? `Energy ${energy}/5` : 'Tap your mood'}
        </Text>
      </View>

      <View style={styles.moodRow}>
        {MOOD_OPTIONS.map((item) => {
          const active = mood === item.value;
          return (
            <ScalePressable
              key={item.value}
              scaleTo={0.92}
              onPress={() => void handleSelectMood(item.value)}
              style={styles.moodItem}
            >
              <View
                style={[
                  styles.moodChip,
                  {
                    backgroundColor: active
                      ? colors.accentSoft
                      : colors.surfaceSubtle,
                    borderColor: active ? colors.accent : colors.borderSubtle,
                  },
                ]}
              >
                <Text style={styles.emoji}>{item.emoji}</Text>
                <Text
                  style={[
                    typography.micro,
                    { color: active ? colors.accent : colors.textSecondary },
                  ]}
                >
                  {item.label}
                </Text>
              </View>
            </ScalePressable>
          );
        })}
      </View>

      {mood ? (
        <View style={styles.detailWrap}>
          <View style={styles.energyRow}>
            <Text style={[typography.micro, { color: colors.textSecondary }]}>
              Energy
            </Text>
            <View style={styles.energyDots}>
              {[1, 2, 3, 4, 5].map((lvl) => (
                <ScalePressable
                  key={lvl}
                  scaleTo={0.9}
                  onPress={() => {
                    setEnergy(lvl);
                    void onSave({
                      checkInDate: dateStr,
                      mood,
                      energy: lvl,
                      note: note.trim() ? note.trim() : null,
                    });
                  }}
                  style={[
                    styles.energyPill,
                    {
                      backgroundColor:
                        energy >= lvl ? colors.accent : colors.surfaceSubtle,
                      borderColor:
                        energy >= lvl ? colors.accent : colors.borderSubtle,
                    },
                  ]}
                >
                  <Text
                    style={[
                      typography.micro,
                      {
                        color:
                          energy >= lvl
                            ? colors.accentText
                            : colors.textSecondary,
                      },
                    ]}
                  >
                    {lvl}
                  </Text>
                </ScalePressable>
              ))}
            </View>
          </View>

          <View style={styles.noteRow}>
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="Short reflection for today (optional)"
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
            <ScalePressable
              scaleTo={0.94}
              onPress={() => void handleSaveNote()}
              style={[
                styles.saveBtn,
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
          </View>
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm + 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  moodRow: {
    flexDirection: 'row',
    gap: spacing.xs + 2,
  },
  moodItem: {
    flex: 1,
  },
  moodChip: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xs + 4,
    borderRadius: radius.md,
    borderWidth: 1,
    gap: 2,
  },
  emoji: {
    fontSize: 18,
  },
  detailWrap: {
    gap: spacing.sm,
    marginTop: 2,
  },
  energyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  energyDots: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  energyPill: {
    width: 28,
    height: 26,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
  saveBtn: {
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    justifyContent: 'center',
  },
});
