import AsyncStorage from '@react-native-async-storage/async-storage';

export interface JournalEntry {
  id: number;
  mood: 'Very low' | 'Low' | 'Okay' | 'Good' | 'Great';
  note: string;
  date: string;
  indicator?: {
    top_indicator: string;
    confidence: number | null;
    safety_flag?: boolean;
  };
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

const KEYS = {
  JOURNAL: 'mindcare_journal_entries',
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
