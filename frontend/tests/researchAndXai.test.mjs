import assert from 'node:assert/strict'
import test from 'node:test'

import { getResearchMetrics } from '../src/api.js'
import {
  buildSevenDayMoodTrend,
  buildWeeklySummary,
  INSIGHTS_STORAGE_KEY,
  loadReflectionInsights,
  saveReflectionInsight,
} from '../src/insightsStorage.js'
import { analyzeLanguageSignal, fetchStressorSuggestions } from '../src/languageSignalApi.js'
import { buildConfusionMatrixCells, formatPct } from '../src/researchHelpers.js'

function installMockLocalStorage() {
  const store = new Map()
  globalThis.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
  }
  return store
}

test('buildConfusionMatrixCells formats counts and row percentages accurately', () => {
  const rows = buildConfusionMatrixCells({
    labels: ['non_stress', 'stress'],
    matrix: [
      [243, 103],
      [87, 282],
    ],
  })

  assert.equal(rows.length, 2)
  assert.equal(rows[0].actualLabel, 'non_stress')
  assert.equal(rows[0].rowTotal, 346)
  assert.deepEqual(rows[0].cells[0], {
    predictedLabel: 'non_stress',
    count: 243,
    rowPct: 70.2,
    isDiagonal: true,
  })
  assert.deepEqual(rows[1].cells[0], {
    predictedLabel: 'non_stress',
    count: 87,
    rowPct: 23.6,
    isDiagonal: false,
  })
  assert.equal(formatPct(0.7343), '73.43%')
  assert.equal(formatPct(null), '—')
})

test('getResearchMetrics handles 503 missing metrics and network failures cleanly', async () => {
  const originalFetch = globalThis.fetch
  try {
    globalThis.fetch = async () => ({
      ok: false,
      status: 503,
      json: async () => ({ code: 'metrics_not_ready', error: 'Metrics file missing' }),
    })
    await assert.rejects(() => getResearchMetrics(), /Metrics file missing/)

    globalThis.fetch = async () => {
      throw new Error('ECONNREFUSED')
    }
    await assert.rejects(() => getResearchMetrics(), /Unable to reach the MindCare Research Lab API/)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('analyzeLanguageSignal and fetchStressorSuggestions handle validation and API failures', async () => {
  await assert.rejects(() => analyzeLanguageSignal('text', false), /Consent is required/)
  await assert.rejects(() => analyzeLanguageSignal('   ', true), /Write a short reflection/)

  const originalFetch = globalThis.fetch
  try {
    globalThis.fetch = async () => ({
      ok: false,
      status: 503,
      json: async () => ({ code: 'model_not_ready' }),
    })
    await assert.rejects(() => analyzeLanguageSignal('Exam deadlines feel heavy.', true), /not ready yet/)

    globalThis.fetch = async () => {
      throw new Error('Network down')
    }
    await assert.rejects(() => fetchStressorSuggestions(['exam_pressure'], 'stress_related'), /Unable to reach MindCare/)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('insightsStorage saves summary metadata without raw reflection text and computes weekly stats', () => {
  const store = installMockLocalStorage()
  saveReflectionInsight({
    id: 101,
    createdAt: new Date().toISOString(),
    signalKey: 'stress_related',
    signalTitle: 'Stress-related language signal',
    predictedClass: 'stress',
    decisionScore: 1.235,
    reflection: 'Sensitive raw text that must never be saved',
    confirmedThemes: [{ key: 'exam_pressure', title: 'Examination pressure', detected: true }],
    topTerms: ['deadlines', 'exams'],
    suggestions: [{ category: 'Exam', title: 'Pause', description: 'Breathe', route: '/toolkit' }],
  })

  const rawStored = store.get(INSIGHTS_STORAGE_KEY)
  assert.ok(rawStored)
  assert.equal(rawStored.includes('Sensitive raw text'), false)

  const loaded = loadReflectionInsights()
  assert.equal(loaded.length, 1)
  assert.equal(loaded[0].confirmedThemes[0].key, 'exam_pressure')

  const today = new Date().toISOString().slice(0, 10)
  const moodEntries = [
    { id: 1, mood: 'Good', note: 'Solid day', date: today },
    { id: 2, mood: 'Okay', note: 'Tired', date: today },
  ]
  const trend = buildSevenDayMoodTrend(moodEntries)
  assert.equal(trend.length, 7)
  assert.equal(trend[6].average, 3.5)

  const summary = buildWeeklySummary({
    moodEntries,
    insights: loaded,
    intentions: [{ id: 1, done: true }, { id: 2, done: false }],
  })
  assert.equal(summary.journalCount, 2)
  assert.equal(summary.averageMood, 3.5)
  assert.equal(summary.reflectionCount, 1)
  assert.equal(summary.topThemes[0].key, 'exam_pressure')
  assert.equal(summary.completedIntentions, 1)

  const emptySummary = buildWeeklySummary({ moodEntries: [], insights: [], intentions: [] })
  assert.equal(emptySummary.averageMood, null)
})
