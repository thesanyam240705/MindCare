import AsyncStorage from '@react-native-async-storage/async-storage';
import type { LanguageSuggestion } from '../config/api';

export interface JournalEntry {
  id: number;
  mood: 'Very low' | 'Low' | 'Okay' | 'Good' | 'Great';
  note: string;
  date: string;
  indicator?: {
    signal_key: string;
    signal_title: string;
    themes?: string[];
  };
}

export interface ConfirmedThemeSummary {
  key: string;
  title: string;
  detected: boolean;
}

export interface ReflectionInsightRecord {
  id: number;
  createdAt: string;
  signalKey: string;
  signalTitle: string;
  predictedClass: string;
  decisionScore: number | null;
  confirmedThemes: ConfirmedThemeSummary[];
  topTerms: string[];
  suggestions: LanguageSuggestion[];
}

export type IntentionCategory = 'Body' | 'Mind' | 'Rest' | 'Connection';

export interface IntentionItem {
  id: number;
  text: string;
  category: IntentionCategory;
  done: boolean;
}

export interface NourishmentState {
  water: number;
  walk: boolean;
  quietTime: boolean;
  windDown: boolean;
}

export interface WeeklySummary {
  journalCount: number;
  averageMood: number | null;
  reflectionCount: number;
  topThemes: Array<{ key: string; title: string; count: number }>;
  completedIntentions: number;
  totalIntentions: number;
}

const KEYS = {
  JOURNAL: 'mindcare_journal_entries',
  INSIGHTS: 'mindcare_reflection_insights',
  INTENTIONS: 'mindcare_intentions',
  NOURISHMENT: 'mindcare_nourishment',
  API_URL: 'mindcare_api_base_url',
};

export const DEFAULT_INTENTIONS: IntentionItem[] = [
  { id: 1, text: 'Take three slow, conscious breaths', category: 'Mind', done: true },
  { id: 2, text: 'Step away from screens for a 10-minute break', category: 'Rest', done: false },
  { id: 3, text: 'Drink a glass of water after waking up', category: 'Body', done: false },
];

export const DEFAULT_NOURISHMENT: NourishmentState = {
  water: 2,
  walk: false,
  quietTime: true,
  windDown: false,
};

export async function loadJournalEntries(): Promise<JournalEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.JOURNAL);
    return raw ? (JSON.parse(raw) as JournalEntry[]) : [];
  } catch {
    return [];
  }
}

export async function saveJournalEntries(entries: JournalEntry[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.JOURNAL, JSON.stringify(entries));
  } catch {
    // ignore storage failures cleanly
  }
}

export async function loadReflectionInsights(): Promise<ReflectionInsightRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.INSIGHTS);
    const parsed = raw ? (JSON.parse(raw) as ReflectionInsightRecord[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Saves only non-sensitive insight summary metadata (signal label, confirmed themes,
 * top model terms, and suggestions). Raw reflection text is never stored here.
 */
export async function saveReflectionInsight(
  insight: Omit<ReflectionInsightRecord, 'id' | 'createdAt'> & {
    id?: number;
    createdAt?: string;
  }
): Promise<ReflectionInsightRecord> {
  const existing = await loadReflectionInsights();
  const nextRecord: ReflectionInsightRecord = {
    id: insight.id ?? Date.now(),
    createdAt: insight.createdAt ?? new Date().toISOString(),
    signalKey: insight.signalKey || '',
    signalTitle: insight.signalTitle || '',
    predictedClass: insight.predictedClass || '',
    decisionScore: typeof insight.decisionScore === 'number' ? insight.decisionScore : null,
    confirmedThemes: Array.isArray(insight.confirmedThemes) ? insight.confirmedThemes : [],
    topTerms: Array.isArray(insight.topTerms) ? insight.topTerms.slice(0, 5) : [],
    suggestions: Array.isArray(insight.suggestions) ? insight.suggestions.slice(0, 4) : [],
  };
  const updated = [nextRecord, ...existing.filter((item) => item.id !== nextRecord.id)].slice(0, 20);
  try {
    await AsyncStorage.setItem(KEYS.INSIGHTS, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return nextRecord;
}

export function buildWeeklySummary({
  moodEntries,
  insights,
  intentions,
}: {
  moodEntries: JournalEntry[];
  insights: ReflectionInsightRecord[];
  intentions: IntentionItem[];
}): WeeklySummary {
  const now = new Date();
  const sevenDaysAgo = new Date(now);
  sevenDaysAgo.setDate(now.getDate() - 6);
  sevenDaysAgo.setHours(0, 0, 0, 0);

  const scoreMap: Record<string, number> = {
    'Very low': 1,
    Low: 2,
    Okay: 3,
    Good: 4,
    Great: 5,
  };

  const recentMoods = moodEntries.filter((entry) => {
    const dt = new Date(entry.date);
    return !Number.isNaN(dt.getTime()) && dt >= sevenDaysAgo;
  });

  const scoredMoods = recentMoods.map((item) => scoreMap[item.mood]).filter(Boolean);
  const averageMood = scoredMoods.length
    ? Math.round((scoredMoods.reduce((sum, val) => sum + val, 0) / scoredMoods.length) * 10) / 10
    : null;

  const recentInsights = insights.filter((item) => {
    const dt = new Date(item.createdAt);
    return !Number.isNaN(dt.getTime()) && dt >= sevenDaysAgo;
  });

  const themeCounts: Record<string, { key: string; title: string; count: number }> = {};
  recentInsights.forEach((item) => {
    (item.confirmedThemes || []).forEach((theme) => {
      if (!theme?.key) return;
      if (!themeCounts[theme.key]) {
        themeCounts[theme.key] = { key: theme.key, title: theme.title, count: 0 };
      }
      themeCounts[theme.key].count += 1;
    });
  });

  return {
    journalCount: recentMoods.length,
    averageMood,
    reflectionCount: recentInsights.length,
    topThemes: Object.values(themeCounts).sort((a, b) => b.count - a.count),
    completedIntentions: intentions.filter((item) => item.done).length,
    totalIntentions: intentions.length,
  };
}

export async function loadIntentions(): Promise<IntentionItem[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.INTENTIONS);
    return raw ? (JSON.parse(raw) as IntentionItem[]) : DEFAULT_INTENTIONS;
  } catch {
    return DEFAULT_INTENTIONS;
  }
}

export async function saveIntentions(items: IntentionItem[]): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.INTENTIONS, JSON.stringify(items));
  } catch {
    // ignore
  }
}

export async function loadNourishment(): Promise<NourishmentState> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.NOURISHMENT);
    return raw ? (JSON.parse(raw) as NourishmentState) : DEFAULT_NOURISHMENT;
  } catch {
    return DEFAULT_NOURISHMENT;
  }
}

export async function saveNourishment(state: NourishmentState): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.NOURISHMENT, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export async function loadSavedApiUrl(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(KEYS.API_URL);
  } catch {
    return null;
  }
}

export async function saveApiUrl(url: string): Promise<void> {
  try {
    const clean = url.trim().replace(/\/+$/, '');
    if (!clean) {
      await AsyncStorage.removeItem(KEYS.API_URL);
    } else {
      await AsyncStorage.setItem(KEYS.API_URL, clean);
    }
  } catch {
    // ignore
  }
}
