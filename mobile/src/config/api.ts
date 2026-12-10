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

export interface LanguageSignalResult {
  model_ready: boolean;
  top_indicator?: string;
  confidence?: number | null;
  probabilities?: Record<string, number>;
  safety_flag?: boolean;
  notice: string;
  error?: string;
  message?: string;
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

async function fetchJson<T>(path: string, init?: RequestInit): Promise<{ ok: boolean; status: number; data: T }> {
  const baseUrl = await resolveApiBaseUrl();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);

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

export async function analyzeLanguageSignal(text: string): Promise<LanguageSignalResult> {
  const { ok, status, data } = await fetchJson<LanguageSignalResult>('/api/language-signal', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
  if (status === 503 && data.error === 'language_signal_not_configured') {
    return {
      model_ready: false,
      error: data.error,
      message: data.message,
      notice: data.notice,
    };
  }
  if (!ok) {
    throw new Error(data.message || data.error || 'Unable to analyze text signal.');
  }
  return data;
}
