export async function submitCheckIn(answers) {
  const response = await fetch('/api/check-in', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ answers }),
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(payload.error || 'Unable to submit check-in. Please try again.')
  }
  return payload
}

export async function getDailyAffirmation() {
  const response = await fetch('/api/affirmation')
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(payload.error || 'Unable to load a daily affirmation.')
  }
  return payload.message
}

export async function getCareGuidance(concerns) {
  const response = await fetch('/api/care-guidance', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ concerns }),
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(payload.error || 'Unable to load specialist guidance.')
  }
  return payload
}

export async function findNearbyCare(params) {
  const response = await fetch('/api/nearby-care', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(payload.error || 'Unable to search nearby care options.')
  }
  return payload
}

export async function getResearchMetrics() {
  let response
  try {
    response = await fetch('/api/research-metrics')
  } catch {
    throw new Error('Unable to reach the MindCare Research Lab API. Check that Flask is running.')
  }

  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    if (response.status === 503 || payload.code === 'metrics_not_ready') {
      throw new Error(payload.error || 'Evaluation metrics artifact (ml/artifacts/metrics.json) is not available yet.')
    }
    throw new Error(payload.error || 'Unable to load evaluation metrics.')
  }
  if (!payload.performance || !payload.confusion_matrix) {
    throw new Error('The Research Lab API returned an incomplete metrics payload.')
  }
  return payload
}
