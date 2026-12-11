import { NativeModules, Platform } from 'react-native';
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
  theme_key?: string;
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

export interface WordContribution {
  term: string;
  tfidf: number;
  weight: number;
  contribution: number;
  direction: string;
}

export interface ModelExplanation {
  supported: boolean;
  method: string;
  reason?: string;
  classifier?: string;
  predicted_class?: string;
  supports_probabilities: boolean;
  probability_note?: string;
  decision_score?: number;
  intercept?: number;
  word_subtotal?: number;
  char_subtotal?: number;
  class_orientation?: {
    positive_class: string;
    negative_class: string;
    rule: string;
  };
  active_word_features?: number;
  active_char_features?: number;
  positive_word_contributions: WordContribution[];
  negative_word_contributions: WordContribution[];
  char_contributions?: {
    feature_count: number;
    subtotal: number;
    top_positive: WordContribution[];
    top_negative: WordContribution[];
  };
  summary: string;
}

export interface StudentStressorTheme {
  key: string;
  title: string;
  description: string;
  care_concern_key: string;
  source: string;
  detected: boolean;
  matched_phrases: string[];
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
  stressor_themes?: StudentStressorTheme[];
  model_explanation?: ModelExplanation;
  analysis_separation?: {
    ml_source: string;
    rule_source: string;
  };
  suggestions?: LanguageSuggestion[];
  educational_context?: EducationalContext;
  language_cues?: string[];
  disclaimer?: string;
  code?: string;
  error?: string;
}

export interface StressorSuggestionsResult {
  confirmed_themes: string[];
  care_concerns: string[];
  suggestions: LanguageSuggestion[];
  source: string;
  notice: string;
}

export interface ResearchMetricsResult {
  metrics_ready: boolean;
  model_ready: boolean;
  artifact_source: string;
  experiment: {
    research_focus: string;
    trained_at_utc?: string;
    dataset_preset?: string;
    dataset_citation?: string;
    split_mode?: string;
    train_file?: string | null;
    test_file?: string | null;
    train_samples?: number;
    test_samples?: number;
    classes: string[];
    class_distribution_train: Record<string, number>;
    class_distribution_test: Record<string, number>;
  };
  performance: {
    accuracy: number;
    macro_f1: number;
    weighted_f1: number;
    classification_report: Record<string, {
      precision?: number;
      recall?: number;
      'f1-score'?: number;
      support?: number;
    }>;
  };
  confusion_matrix: {
    labels: string[];
    matrix: number[][];
  };
  top_terms_per_class: Record<string, Array<{ term: string; weight: number }>>;
  model_architecture: {
    pipeline_type: string;
    steps: Array<{ name: string; type: string }>;
    vectorizers: Array<{
      name: string;
      type: string;
      analyzer: string;
      ngram_range: number[] | null;
      max_features: number | null;
      min_df: number | null;
      sublinear_tf: boolean | null;
      fitted_vocabulary_size: number;
    }>;
    classifier: {
      type: string;
      C: number | null;
      class_weight: string | null;
      classes: string[];
      total_features: number | null;
      intercept: number | null;
      supports_probabilities: boolean;
      supports_decision_function: boolean;
    } | null;
  } | null;
  limitations: string[];
  disclaimer: string;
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
  metrics_ready?: boolean;
}

function extractHostFromScriptUrl(): string | null {
  try {
    const sourceCode = NativeModules?.SourceCode;
    const scriptUrl: string | undefined =
      sourceCode?.getConstants?.()?.scriptURL ?? sourceCode?.scriptURL;
    if (typeof scriptUrl === 'string' && scriptUrl.length > 0) {
      const match = scriptUrl.match(/^https?:\/\/([^/:]+)(?::\d+)?/i);
      if (match?.[1]) return match[1];
    }
    const platformConstants = NativeModules?.PlatformConstants;
    const serverHost: string | undefined =
      platformConstants?.getConstants?.()?.ServerHost ?? platformConstants?.ServerHost;
    if (typeof serverHost === 'string' && serverHost.length > 0) {
      return serverHost.split(':')[0];
    }
    return null;
  } catch {
    return null;
  }
}

export function getDefaultApiBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
  if (envUrl) {
    return envUrl.replace(/\/+$/, '');
  }

  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.hostname) {
    return `http://${window.location.hostname}:5001`;
  }

  const bundlerHost = extractHostFromScriptUrl();
  const isTunnelHost =
    bundlerHost && /\.(exp\.direct|ngrok|loca\.lt|expo\.dev)$/i.test(bundlerHost);
  if (
    bundlerHost &&
    !isTunnelHost &&
    bundlerHost !== 'localhost' &&
    bundlerHost !== '127.0.0.1'
  ) {
    return `http://${bundlerHost}:5001`;
  }

  // Android emulator maps host loopback to 10.0.2.2; physical phones use the Metro host IP above or Support -> Server Settings.
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:5001';
  }
  return 'http://127.0.0.1:5001';
}

export async function resolveApiBaseUrl(): Promise<string> {
  const saved = await loadSavedApiUrl();
  const detected = getDefaultApiBaseUrl();
  if (saved && saved.trim().length > 0) {
    const cleanSaved = saved.trim().replace(/\/+$/, '');
    const isStaleLoopback =
      /^https?:\/\/(127\.0\.0\.1|localhost|10\.0\.2\.2)(:\d+)?$/i.test(cleanSaved);
    const detectedIsLan =
      !/^https?:\/\/(127\.0\.0\.1|localhost|10\.0\.2\.2)(:\d+)?$/i.test(detected);
    if (Platform.OS !== 'web' && isStaleLoopback && detectedIsLan) {
      return detected;
    }
    return cleanSaved;
  }
  return detected;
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
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    const detail = isAbort ? 'Request timed out' : (err instanceof Error ? err.message : 'Network request failed');
    throw new Error(
      `Could not connect to MindCare server at ${baseUrl} (${detail}). ` +
        'Ensure Flask is running on port 5001 and check Support -> Flask Backend URL.'
    );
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

  const { ok, status, data } = await fetchJson<LanguageSignalResult>(
    '/api/language-signal',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, consent: true }),
    },
    15000
  );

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

export async function fetchStressorSuggestions(
  confirmedThemes: string[],
  signalKey?: string
): Promise<StressorSuggestionsResult> {
  const { ok, data } = await fetchJson<StressorSuggestionsResult & { error?: string }>(
    '/api/stressor-suggestions',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        confirmed_themes: confirmedThemes,
        signal_key: signalKey || null,
      }),
    }
  );
  if (!ok || !Array.isArray(data.suggestions)) {
    throw new Error(data.error || 'Unable to update personalized suggestions.');
  }
  return data;
}

export async function getResearchMetrics(): Promise<ResearchMetricsResult> {
  const { ok, status, data } = await fetchJson<
    ResearchMetricsResult & { code?: string; error?: string }
  >('/api/research-metrics');
  if (!ok) {
    if (status === 503 || data.code === 'metrics_not_ready') {
      throw new Error(data.error || 'Saved evaluation metrics (ml/artifacts/metrics.json) are not ready yet.');
    }
    throw new Error(data.error || 'Unable to load Research Lab metrics.');
  }
  if (!data.performance || !data.confusion_matrix) {
    throw new Error('The Research Lab API returned an incomplete metrics payload.');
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
