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
import {
  buildWeeklySummary,
  loadIntentions,
  loadJournalEntries,
  loadReflectionInsights,
  ReflectionInsightRecord,
  WeeklySummary,
} from '../storage/mindcareStorage';
import { PageHeading } from '../components/MindCareUI';
import { colors, sharedStyles } from '../theme/mindcareTheme';

export type TabName = 'CheckIn' | 'XAI' | 'Dashboard' | 'Journal' | 'Planner' | 'Toolkit';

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
  onOpenResearchLab,
  refreshToken,
}: {
  onNavigate: (tab: TabName) => void;
  onOpenResearchLab: () => void;
  refreshToken: number;
}) {
  const [affirmation, setAffirmation] = useState('Take this one gentle step at a time.');
  const [refreshing, setRefreshing] = useState(false);
  const [moodSummary, setMoodSummary] = useState<
    Array<{ key: string; label: string; average: number; count: number }>
  >([]);
  const [latestInsight, setLatestInsight] = useState<ReflectionInsightRecord | null>(null);
  const [weeklySummary, setWeeklySummary] = useState<WeeklySummary>({
    journalCount: 0,
    averageMood: null,
    reflectionCount: 0,
    topThemes: [],
    completedIntentions: 0,
    totalIntentions: 0,
  });

  const loadData = useCallback(async () => {
    try {
      const msg = await getDailyAffirmation();
      if (msg) setAffirmation(msg);
    } catch {
      // Keep fallback affirmation when API is offline
    }

    const [entries, insights, intentions] = await Promise.all([
      loadJournalEntries(),
      loadReflectionInsights(),
      loadIntentions(),
    ]);

    setLatestInsight(insights[0] || null);
    setWeeklySummary(buildWeeklySummary({ moodEntries: entries, insights, intentions }));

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
        count: d.count,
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
  const hasMoodData = moodSummary.some((item) => item.count > 0);

  const cards: Array<{
    tab?: TabName;
    actionFn?: () => void;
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
      tab: 'XAI',
      icon: 'analytics-outline',
      title: 'Explainable AI check-in',
      description: 'Inspect LinearSVC word contributions and confirm student stressor themes.',
      action: 'Check language signal',
    },
    {
      actionFn: onOpenResearchLab,
      icon: 'flask-outline',
      title: 'Research lab',
      description: 'Review saved Dreaddit metrics, confusion matrix, and model limits.',
      action: 'Open Research Lab',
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

  function handleStepPress(route: string) {
    if (route === '/planner') onNavigate('Planner');
    else if (route === '/toolkit') onNavigate('Toolkit');
    else if (route === '/journal') onNavigate('Journal');
    else onNavigate('XAI');
  }

  return (
    <ScrollView
      style={sharedStyles.screenContainer}
      contentContainerStyle={sharedStyles.scrollContent}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.green} />}
      showsVerticalScrollIndicator={false}
    >
      <PageHeading
        eyebrow="Your personal wellness space"
        title="A thoughtful check-in with yourself."
        description="Track personal mood trends, confirmed stressor themes, and weekly reflection habits—kept strictly separate from aggregate Research Lab benchmarks."
      />

      {/* Latest Reflection Insights */}
      <View style={[sharedStyles.card, { marginBottom: 14 }]}>
        <Text style={sharedStyles.eyebrow}>Latest reflection insights</Text>
        <Text style={styles.sectionTitle}>Explainable AI summary</Text>
        {!latestInsight ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyCopy}>
              No saved reflection summary yet. Run an optional XAI Check-in and save your confirmed
              stressor themes without storing raw journal text.
            </Text>
            <TouchableOpacity
              style={[sharedStyles.primaryButton, { marginTop: 10 }]}
              onPress={() => onNavigate('XAI')}
            >
              <Text style={sharedStyles.primaryButtonText}>Open XAI Check-in</Text>
              <Ionicons name="arrow-forward" size={16} color="#fff" />
            </TouchableOpacity>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            <View
              style={[
                styles.insightBanner,
                {
                  backgroundColor:
                    latestInsight.signalKey === 'stress_related' ? '#fbf4ea' : colors.selectedBg,
                },
              ]}
            >
              <Text style={styles.insightTitle}>{latestInsight.signalTitle}</Text>
              <Text style={styles.insightMeta}>
                Class: {latestInsight.predictedClass || latestInsight.signalKey}
                {typeof latestInsight.decisionScore === 'number'
                  ? ` · Margin: ${
                      latestInsight.decisionScore >= 0
                        ? `+${latestInsight.decisionScore.toFixed(3)}`
                        : latestInsight.decisionScore.toFixed(3)
                    }`
                  : ''}
              </Text>
            </View>

            {latestInsight.topTerms.length > 0 ? (
              <View>
                <Text style={styles.subLabel}>Top model-attributed terms:</Text>
                <View style={styles.chipWrap}>
                  {latestInsight.topTerms.map((term) => (
                    <View key={term} style={styles.termChip}>
                      <Text style={styles.termChipText}>{term}</Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}

            <View>
              <Text style={styles.subLabel}>User-confirmed stressor themes:</Text>
              {latestInsight.confirmedThemes.length > 0 ? (
                <View style={styles.chipWrap}>
                  {latestInsight.confirmedThemes.map((t) => (
                    <View key={t.key} style={styles.themeChip}>
                      <Text style={styles.themeChipText}>{t.title}</Text>
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={styles.cardDesc}>No specific stressor themes confirmed.</Text>
              )}
            </View>
          </View>
        )}
      </View>

      {/* Weekly Self-Reflection Summary */}
      <View style={[sharedStyles.card, { marginBottom: 14 }]}>
        <Text style={sharedStyles.eyebrow}>Weekly self-reflection summary</Text>
        <Text style={styles.sectionTitle}>Last 7 days (on this device)</Text>
        <View style={styles.weeklyGrid}>
          <View style={styles.weeklyTile}>
            <Text style={styles.weeklyLabel}>Journal</Text>
            <Text style={styles.weeklyVal}>{weeklySummary.journalCount}</Text>
          </View>
          <View style={styles.weeklyTile}>
            <Text style={styles.weeklyLabel}>Avg mood</Text>
            <Text style={styles.weeklyVal}>
              {weeklySummary.averageMood !== null ? `${weeklySummary.averageMood}/5` : '—'}
            </Text>
          </View>
          <View style={styles.weeklyTile}>
            <Text style={styles.weeklyLabel}>Saved XAI</Text>
            <Text style={styles.weeklyVal}>{weeklySummary.reflectionCount}</Text>
          </View>
        </View>
        {weeklySummary.topThemes.length > 0 ? (
          <View style={[styles.chipWrap, { marginTop: 10 }]}>
            {weeklySummary.topThemes.map((t) => (
              <View key={t.key} style={styles.termChip}>
                <Text style={styles.termChipText}>
                  {t.title} ({t.count})
                </Text>
              </View>
            ))}
          </View>
        ) : null}
        <Text style={[styles.cardDesc, { marginTop: 10 }]}>
          Planner intentions completed: {weeklySummary.completedIntentions}
          {weeklySummary.totalIntentions > 0 ? ` of ${weeklySummary.totalIntentions}` : ''}.
        </Text>
      </View>

      {/* Recommended Next Steps */}
      {latestInsight?.suggestions && latestInsight.suggestions.length > 0 ? (
        <View style={[sharedStyles.card, { marginBottom: 14 }]}>
          <Text style={sharedStyles.eyebrow}>Recommended next steps</Text>
          <Text style={styles.sectionTitle}>Matched to your confirmed themes</Text>
          <View style={{ gap: 8 }}>
            {latestInsight.suggestions.map((step) => (
              <TouchableOpacity
                key={`${step.title}-${step.route}`}
                style={styles.stepRow}
                onPress={() => handleStepPress(step.route)}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.stepTitle}>{step.title}</Text>
                  <Text style={styles.cardDesc}>{step.description}</Text>
                </View>
                <Ionicons name="arrow-forward" size={16} color={colors.green} />
              </TouchableOpacity>
            ))}
          </View>
        </View>
      ) : null}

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
              onPress={() => (card.actionFn ? card.actionFn() : card.tab && onNavigate(card.tab))}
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
          <Text style={[sharedStyles.eyebrow, { marginBottom: 0 }]}>Personal mood trend</Text>
          <Text style={styles.trendSub}>Last 7 days</Text>
        </View>

        {!hasMoodData ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyCopy}>
              No mood entries logged in the last 7 days yet. Add an entry in Mood Journal to see
              your personal trend here.
            </Text>
          </View>
        ) : (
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
        )}

        <View style={sharedStyles.noticeBox}>
          <Ionicons name="lock-closed-outline" size={15} color={colors.muted} />
          <Text style={sharedStyles.noticeText}>
            Privacy boundary: personal entries stay on this device and are strictly separated from
            the aggregate benchmarks shown in Research Lab.
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { fontSize: 17, fontWeight: '700', color: colors.heading, marginBottom: 10 },
  emptyBox: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyCopy: { fontSize: 12.5, lineHeight: 18, color: colors.mutedText },
  insightBanner: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  insightTitle: { fontSize: 14, fontWeight: '700', color: colors.ink },
  insightMeta: { fontSize: 11.5, color: colors.mutedText, marginTop: 4 },
  subLabel: { fontSize: 11, fontWeight: '700', color: colors.mutedText, marginBottom: 6 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  termChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.soft,
    borderWidth: 1,
    borderColor: colors.border,
  },
  termChipText: { fontSize: 11, fontWeight: '600', color: colors.ink },
  themeChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.paleGreen,
  },
  themeChipText: { fontSize: 11.5, fontWeight: '700', color: colors.green },
  weeklyGrid: { flexDirection: 'row', gap: 8 },
  weeklyTile: {
    flex: 1,
    padding: 10,
    borderRadius: 12,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  weeklyLabel: { fontSize: 10.5, color: colors.mutedText },
  weeklyVal: { fontSize: 18, fontWeight: '800', color: colors.heading, marginTop: 3 },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: 12,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  stepTitle: { fontSize: 13.5, fontWeight: '700', color: colors.ink },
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
