import { Platform } from 'react-native';
import { loadSavedApiUrl } from '../storage/mindcareStorage';

export interface CheckInAnswers {
  mood: number;
  stress: number;
  sleep: number;
  energy: number;
  connection: number;
}

export interface CheckInResult {
  total: number;
  max_total: number;
  responses: CheckInAnswers;
  focus_areas: string[];
  suggestions: string[];
  notice: string;
}

export interface LanguageTheme {
  key: string;
  title: string;
  summary: string;
  matched_phrases: string[];
}

export interface LanguageSuggestion {
  category?: string;
  title: string;
  description: string;
  route: string;
}

export interface AssociatedCondition {
  name: string;
  overlap: string;
  note: string;
}

export interface EducationalContext {
  heading: string;
  intro: string;
  associated_conditions: AssociatedCondition[];
  when_to_seek_help: string[];
}

export interface LanguageSignalResult {
  model_ready: boolean;
  reflection?: string;
  signal?: {
    key: string;
    title: string;
    description: string;
    model_note?: string;
  };
  themes?: LanguageTheme[];
  suggestions?: LanguageSuggestion[];
  educational_context?: EducationalContext;
  language_cues?: string[];
  disclaimer?: string;
  code?: string;
  error?: string;
}

export interface SpecialistRole {
  key: string;
  title: string;
  credential: string;
  best_for: string;
  what_they_do: string;
  search_term: string;
}

export interface PublicPathway {
  title: string;
  cost: string;
  description: string;
  action_label: string;
  url: string;
}

export interface NearbyPlace {
  id: string;
  name: string;
  category: string;
  is_mental_health_specific: boolean;
  distance_km: number;
  address: string;
  phone: string;
  website: string;
  opening_hours: string;
  lat: number;
  lon: number;
  directions_url: string;
}

export interface CareGuidanceResult {
  concerns: Array<{ key: string; label: string }>;
  recommended_roles: SpecialistRole[];
  visit_questions: string[];
  public_pathways: PublicPathway[];
  safety_note: string;
}

export interface NearbyCareResult extends CareGuidanceResult {
  location: {
    label: string;
    lat: number | null;
    lon: number | null;
    radius_km: number;
  };
  directory_status: string;
  places: NearbyPlace[];
  external_search_links: Array<{ title: string; url: string }>;
}

export interface HealthStatus {
  status: string;
  service: string;
  model_ready?: boolean;
}

export function getDefaultApiBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
  if (envUrl) {
    return envUrl.replace(/\/+$/, '');
  }
  // Android emulator maps host loopback to 10.0.2.2; physical phones should set LAN IP in Support -> Server Settings.
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:5001';
  }
  return 'http://127.0.0.1:5001';
}

export async function resolveApiBaseUrl(): Promise<string> {
  const saved = await loadSavedApiUrl();
  if (saved && saved.trim().length > 0) {
    return saved.trim().replace(/\/+$/, '');
  }
  return getDefaultApiBaseUrl();
}

async function fetchJson<T>(
  path: string,
  init?: RequestInit,
  timeoutMs = 7000
): Promise<{ ok: boolean; status: number; data: T }> {
  const baseUrl = await resolveApiBaseUrl();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${baseUrl}${path}`, {
      ...init,
      signal: controller.signal,
    });
    const data = (await response.json().catch(() => ({}))) as T;
    return { ok: response.ok, status: response.status, data };
  } finally {
    clearTimeout(timeout);
  }
}

export async function checkApiHealth(): Promise<HealthStatus> {
  const { ok, data } = await fetchJson<HealthStatus & { error?: string }>('/api/health');
  if (!ok) {
    throw new Error(data.error || 'MindCare API unreachable');
  }
  return data;
}

export async function submitCheckIn(answers: CheckInAnswers): Promise<CheckInResult> {
  const { ok, data } = await fetchJson<CheckInResult & { error?: string }>('/api/check-in', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ answers }),
  });
  if (!ok) {
    throw new Error(data.error || 'Unable to submit check-in. Check your Flask server connection.');
  }
  return data;
}

export async function getDailyAffirmation(): Promise<string> {
  const { ok, data } = await fetchJson<{ message?: string; error?: string }>('/api/affirmation');
  if (!ok || !data.message) {
    throw new Error(data.error || 'Unable to load affirmation.');
  }
  return data.message;
}

export async function analyzeLanguageSignal(
  text: string,
  consent: boolean
): Promise<LanguageSignalResult> {
  if (!consent) {
    throw new Error('Explicit consent is required before sending text for language analysis.');
  }

  const { ok, status, data } = await fetchJson<LanguageSignalResult>('/api/language-signal', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, consent: true }),
  });

  if (status === 503 && (data.code === 'model_not_ready' || data.error === 'language_signal_not_configured')) {
    return {
      model_ready: false,
      code: data.code,
      error: data.error,
    };
  }

  if (!ok) {
    throw new Error(data.error || 'Unable to analyze text signal.');
  }
  return data;
}

export async function getCareGuidance(concerns: string[]): Promise<CareGuidanceResult> {
  const { ok, data } = await fetchJson<CareGuidanceResult & { error?: string }>('/api/care-guidance', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ concerns }),
  });
  if (!ok) {
    throw new Error(data.error || 'Unable to load specialist guidance.');
  }
  return data;
}

export async function findNearbyCare(params: {
  query?: string;
  lat?: number;
  lon?: number;
  care_type?: string;
  concerns?: string[];
}): Promise<NearbyCareResult> {
  const { ok, data } = await fetchJson<NearbyCareResult & { error?: string }>(
    '/api/nearby-care',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    },
    12000
  );
  if (!ok) {
    throw new Error(data.error || 'Unable to search nearby care options.');
  }
  return data;
}
