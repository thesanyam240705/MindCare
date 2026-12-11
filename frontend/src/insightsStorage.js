/**
 * Privacy-preserving local storage helper for personal reflection insights.
 *
 * Only structured summary metadata (signal label, confirmed stressor theme keys/titles,
 * top non-identifying model terms, and timestamp) is persisted in browser localStorage.
 * Raw user reflection text is NEVER persisted here.
 */

export const INSIGHTS_STORAGE_KEY = 'mindcare_reflection_insights'
export const JOURNAL_STORAGE_KEY = 'mindcare_journal_entries'
export const INTENTIONS_STORAGE_KEY = 'mindcare_intentions'

function getLocalDateKey(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function loadReflectionInsights() {
  try {
    const raw = localStorage.getItem(INSIGHTS_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveReflectionInsight(insight) {
  const existing = loadReflectionInsights()
  const nextRecord = {
    id: insight.id || Date.now(),
    createdAt: insight.createdAt || new Date().toISOString(),
    signalKey: insight.signalKey || '',
    signalTitle: insight.signalTitle || '',
    predictedClass: insight.predictedClass || '',
    decisionScore: typeof insight.decisionScore === 'number' ? insight.decisionScore : null,
    confirmedThemes: Array.isArray(insight.confirmedThemes) ? insight.confirmedThemes : [],
    topTerms: Array.isArray(insight.topTerms) ? insight.topTerms.slice(0, 5) : [],
    suggestions: Array.isArray(insight.suggestions) ? insight.suggestions.slice(0, 4) : [],
  }
  const updated = [nextRecord, ...existing.filter((item) => item.id !== nextRecord.id)].slice(0, 20)
  try {
    localStorage.setItem(INSIGHTS_STORAGE_KEY, JSON.stringify(updated))
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('mindcare-data-updated'))
    }
  } catch {
    // Ignore storage quota errors in restricted browsers.
  }
  return nextRecord
}

export function loadMoodEntries() {
  try {
    const raw = localStorage.getItem(JOURNAL_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function buildSevenDayMoodTrend(entries, referenceDate = new Date()) {
  const scoreMap = { 'Very low': 1, Low: 2, Okay: 3, Good: 4, Great: 5 }
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(referenceDate)
    date.setDate(date.getDate() - (6 - index))
    return {
      key: getLocalDateKey(date),
      label: date.toLocaleDateString('en-US', { weekday: 'short' }),
      total: 0,
      count: 0,
    }
  })

  entries.forEach((entry) => {
    const key = getLocalDateKey(entry.date || entry.createdAt)
    const slot = days.find((item) => item.key === key)
    if (!slot) return
    const score = scoreMap[entry.mood]
    if (!score) return
    slot.total += score
    slot.count += 1
  })

  return days.map((item) => ({
    ...item,
    average: item.count ? Math.round((item.total / item.count) * 10) / 10 : 0,
  }))
}

export function buildWeeklySummary({ moodEntries, insights, intentions }) {
  const now = new Date()
  const sevenDaysAgo = new Date(now)
  sevenDaysAgo.setDate(now.getDate() - 6)
  sevenDaysAgo.setHours(0, 0, 0, 0)

  const recentMoods = moodEntries.filter((entry) => {
    const dt = new Date(entry.date || entry.createdAt)
    return !Number.isNaN(dt.getTime()) && dt >= sevenDaysAgo
  })

  const scoreMap = { 'Very low': 1, Low: 2, Okay: 3, Good: 4, Great: 5 }
  const scoredMoods = recentMoods.map((item) => scoreMap[item.mood]).filter(Boolean)
  const averageMood = scoredMoods.length
    ? Math.round((scoredMoods.reduce((sum, val) => sum + val, 0) / scoredMoods.length) * 10) / 10
    : null

  const recentInsights = insights.filter((item) => {
    const dt = new Date(item.createdAt)
    return !Number.isNaN(dt.getTime()) && dt >= sevenDaysAgo
  })

  const themeCounts = {}
  recentInsights.forEach((item) => {
    ;(item.confirmedThemes || []).forEach((theme) => {
      if (!theme?.key) return
      if (!themeCounts[theme.key]) {
        themeCounts[theme.key] = { key: theme.key, title: theme.title, count: 0 }
      }
      themeCounts[theme.key].count += 1
    })
  })

  const topThemes = Object.values(themeCounts).sort((a, b) => b.count - a.count)
  const completedIntentions = Array.isArray(intentions)
    ? intentions.filter((item) => item.done).length
    : 0

  return {
    journalCount: recentMoods.length,
    averageMood,
    reflectionCount: recentInsights.length,
    topThemes,
    completedIntentions,
    totalIntentions: Array.isArray(intentions) ? intentions.length : 0,
  }
}
