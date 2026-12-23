import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CheckSquare, Folder } from 'lucide-react-native';
import { Card, ScreenContainer } from '../../src/components';
import { getDatabaseContext } from '../../src/database';
import { radius, spacing, typography, useTheme } from '../../src/theme';

interface CategoryPreview {
  id: string;
  name: string;
  color: string;
}

export default function ActivitiesScreen() {
  const { colors } = useTheme();
  const [categories, setCategories] = useState<CategoryPreview[]>([]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const { db, activeUserId } = await getDatabaseContext();
      const rows = await db.getAllAsync<CategoryPreview>(
        'SELECT id, name, color FROM categories WHERE user_id = ? AND deleted_at IS NULL ORDER BY sort_order ASC',
        activeUserId
      );
      if (mounted) {
        setCategories(rows);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={[typography.titleLg, { color: colors.textPrimary }]}>
          Activities
        </Text>
        <Text style={[typography.body, { color: colors.textSecondary }]}>
          Manage daily, weekly, monthly, and yearly habits offline.
        </Text>
      </View>

      <Card>
        <View style={styles.sectionTitleRow}>
          <Folder size={18} color={colors.accent} />
          <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
            Seeded Categories ({categories.length})
          </Text>
        </View>
        <View style={styles.categoryList}>
          {categories.map((cat) => (
            <View
              key={cat.id}
              style={[
                styles.categoryChip,
                {
                  backgroundColor: colors.surfaceSubtle,
                  borderColor: colors.borderSubtle,
                },
              ]}
            >
              <View style={[styles.dot, { backgroundColor: cat.color }]} />
              <Text style={[typography.caption, { color: colors.textPrimary }]}>
                {cat.name}
              </Text>
            </View>
          ))}
        </View>
      </Card>

      <Card>
        <View style={styles.placeholder}>
          <CheckSquare size={26} color={colors.accent} />
          <Text style={[typography.titleSm, { color: colors.textPrimary }]}>
            Activity Builder Coming in Phase 2
          </Text>
          <Text
            style={[
              typography.body,
              styles.centeredText,
              { color: colors.textSecondary },
            ]}
          >
            Create habits with checkbox, quantity, duration, numeric target, and
            completion count tracking modes.
          </Text>
        </View>
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  categoryList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: radius.full,
  },
  placeholder: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  centeredText: {
    textAlign: 'center',
  },
});
