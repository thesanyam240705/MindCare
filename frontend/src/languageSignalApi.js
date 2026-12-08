const ENDPOINT = '/api/language-signal'
const MAX_TEXT_BYTES = 16 * 1024

export async function analyzeLanguageSignal(text, consent) {
  const reflection = typeof text === 'string' ? text.trim() : ''

  if (consent !== true) {
    throw new Error('Consent is required before language analysis.')
  }
  if (!reflection) {
    throw new Error('Write a short reflection before submitting.')
  }
  if (new TextEncoder().encode(reflection).length > MAX_TEXT_BYTES) {
    throw new Error('Your reflection is too long. Please keep it under 16 KB.')
  }

  let response
  try {
    response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: reflection, consent }),
    })
  } catch {
    throw new Error('MindCare could not reach the language-analysis service. Check that Flask is running.')
  }

  const payload = await response.json().catch(() => ({}))
  if (!response.ok) {
    if (response.status === 503 || payload.code === 'model_not_ready') {
      throw new Error('The language-signal model is not ready yet. Train it and make sure ml/artifacts/model.joblib exists, then try again.')
    }
    if (response.status === 413) {
      throw new Error('Your reflection is too long. Please keep it under 16 KB.')
    }
    throw new Error(payload.error || 'The language analysis could not be completed. Please try again.')
  }

  if (!payload.signal || !Array.isArray(payload.suggestions)) {
    throw new Error('The language-analysis service returned an unexpected response.')
  }
  return payload
}
