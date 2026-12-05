import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getDailyAffirmation } from '../config/api';
import { loadJournalEntries } from '../storage/mindcareStorage';
import { PageHeading } from '../components/MindCareUI';
import { colors, sharedStyles } from '../theme/mindcareTheme';

export type TabName = 'CheckIn' | 'Dashboard' | 'Journal' | 'Planner' | 'Toolkit';

const SCORE_MAP: Record<string, number> = {
  'Very low': 1,
  Low: 2,
  Okay: 3,
  Good: 4,
  Great: 5,
};

function getLocalDateKey(value: string | Date): string {
  const date = new Date(value);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function DashboardScreen({
  onNavigate,
  refreshToken,
}: {
  onNavigate: (tab: TabName) => void;
  refreshToken: number;
}) {
  const [affirmation, setAffirmation] = useState('Take this one gentle step at a time.');
  const [refreshing, setRefreshing] = useState(false);
  const [moodSummary, setMoodSummary] = useState<
    Array<{ key: string; label: string; average: number }>
  >([]);

  const loadData = useCallback(async () => {
    try {
      const msg = await getDailyAffirmation();
      if (msg) setAffirmation(msg);
    } catch {
      // Keep fallback affirmation when API is offline
    }

    const entries = await loadJournalEntries();
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date();
      date.setDate(date.getDate() - (6 - index));
      return {
        key: getLocalDateKey(date),
        label: date.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 3),
        total: 0,
        count: 0,
      };
    });

    entries.forEach((entry) => {
      const key = getLocalDateKey(entry.date || new Date());
      const bucket = days.find((d) => d.key === key);
      if (!bucket) return;
      bucket.total += SCORE_MAP[entry.mood] || 0;
      bucket.count += 1;
    });

    setMoodSummary(
      days.map((d) => ({
        key: d.key,
        label: d.label,
        average: d.count ? Math.round((d.total / d.count) * 10) / 10 : 0,
      }))
    );
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData, refreshToken]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const trendMax = useMemo(
    () => Math.max(1, ...moodSummary.map((item) => item.average || 0)),
    [moodSummary]
  );

  const cards: Array<{
    tab: TabName;
    icon: keyof typeof Ionicons.glyphMap;
    title: string;
    description: string;
    action: string;
  }> = [
    {
      tab: 'CheckIn',
      icon: 'pulse-outline',
      title: 'Daily reflection',
      description: 'Pause and notice how you have been feeling.',
      action: 'Start a check-in',
    },
    {
      tab: 'Journal',
      icon: 'book-outline',
      title: 'Mood journal',
      description: 'Put a few words to what is on your mind.',
      action: 'Open journal',
    },
    {
      tab: 'Planner',
      icon: 'calendar-outline',
      title: 'Self-care planner',
      description: 'Set gentle intentions and nourish your routine.',
      action: 'Open planner',
    },
    {
      tab: 'Toolkit',
      icon: 'leaf-outline',
      title: 'Calm toolkit',
      description: 'Try a breathing or grounding exercise.',
      action: 'Explore toolkit',
    },
  ];

  return (
    <ScrollView
      style={sharedStyles.screenContainer}
      contentContainerStyle={sharedStyles.scrollContent}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.green} />}
      showsVerticalScrollIndicator={false}
    >
      <PageHeading
        eyebrow="Your space"
        title="A little check-in with yourself."
        description="Use this space to reflect, try a calming activity, and keep track of small steps that support your wellbeing."
      />

      <View style={styles.grid}>
        {cards.map((card) => (
          <View key={card.title} style={sharedStyles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.iconBox}>
                <Ionicons name={card.icon} size={20} color={colors.green} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{card.title}</Text>
                <Text style={styles.cardDesc}>{card.description}</Text>
              </View>
            </View>
            <TouchableOpacity
              style={sharedStyles.primaryButton}
              onPress={() => onNavigate(card.tab)}
              activeOpacity={0.85}
            >
              <Text style={sharedStyles.primaryButtonText}>{card.action}</Text>
              <Ionicons name="arrow-forward" size={16} color="#fff" />
            </TouchableOpacity>
          </View>
        ))}
      </View>

      {/* Gentle Reminder */}
      <View style={[sharedStyles.card, styles.reminderCard]}>
        <View style={styles.reminderIcon}>
          <Ionicons name="heart-outline" size={22} color={colors.green} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={sharedStyles.eyebrow}>A gentle reminder</Text>
          <Text style={styles.reminderTitle}>Progress can be small and still matter.</Text>
          <Text style={styles.reminderCopy}>
            There is no need to solve everything at once. Choose one manageable next step for today.
          </Text>
        </View>
      </View>

      {/* Daily Affirmation & Mood Trend */}
      <View style={[sharedStyles.card, { marginTop: 14 }]}>
        <View style={styles.affirmationRow}>
          <View style={styles.iconBox}>
            <Ionicons name="sparkles-outline" size={20} color={colors.green} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={sharedStyles.eyebrow}>Daily affirmation</Text>
            <Text style={styles.affirmationText}>“{affirmation}”</Text>
          </View>
        </View>

        <View style={styles.trendHeader}>
          <Text style={[sharedStyles.eyebrow, { marginBottom: 0 }]}>Mood trend</Text>
          <Text style={styles.trendSub}>Last 7 days</Text>
        </View>

        <View style={styles.chartRow}>
          {moodSummary.map((item) => {
            const barHeight = Math.max(10, (item.average / trendMax) * 78);
            return (
              <View key={item.key} style={styles.barCol}>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      {
                        height: barHeight,
                        backgroundColor: item.average > 0 ? colors.trendActive : colors.trendEmpty,
                      },
                    ]}
                  />
                </View>
                <Text style={styles.barLabel}>{item.label}</Text>
              </View>
            );
          })}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  grid: {
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: colors.paleGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.ink,
  },
  cardDesc: {
    fontSize: 12,
    lineHeight: 18,
    color: colors.mutedText,
    marginTop: 2,
  },
  reminderCard: {
    marginTop: 14,
    backgroundColor: colors.bannerBg,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  reminderIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.bannerIconBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reminderTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: 4,
  },
  reminderCopy: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.mutedText,
  },
  affirmationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 18,
  },
  affirmationText: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 22,
    color: colors.ink,
  },
  trendHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
    paddingTop: 14,
    marginBottom: 12,
  },
  trendSub: {
    fontSize: 11,
    color: colors.mutedText,
  },
  chartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    height: 110,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  barTrack: {
    height: 82,
    width: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  barFill: {
    width: '72%',
    maxWidth: 28,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
  },
  barLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.mutedText,
    textTransform: 'uppercase',
  },
});
