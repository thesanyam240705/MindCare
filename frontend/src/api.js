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
