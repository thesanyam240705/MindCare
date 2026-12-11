import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  BookHeart,
  BrainCircuit,
  CalendarCheck,
  CheckCircle2,
  HeartHandshake,
  Info,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
  Wind,
} from 'lucide-react'
import { analyzeLanguageSignal } from '../languageSignalApi.js'

const green = '#2e6e56'
const muted = '#718075'
const border = '#e1e8df'
const cardStyle = {
  background: '#fff',
  border: `1px solid ${border}`,
  borderRadius: 18,
  padding: 22,
  boxShadow: '0 12px 35px #293e3208',
}
const MAX_TEXT_BYTES = 16 * 1024

function PageHeading() {
  return (
    <div style={{ marginBottom: 28 }}>
      <p className="eyebrow">Optional language check-in</p>
      <h1 style={{ fontSize: 'clamp(32px, 4vw, 46px)', lineHeight: 1.12, letterSpacing: '-1.8px', margin: '0 0 12px', color: '#253c31' }}>
        Put your feelings into words.
      </h1>
      <p style={{ color: muted, fontSize: 14, lineHeight: 1.8, maxWidth: 720, margin: 0 }}>
        Share a short reflection and MindCare&apos;s research model will look for language patterns in the text. This is an optional self-reflection aid, not a mental-health assessment.
      </p>
    </div>
  )
}

function getSuggestionIcon(route) {
  if (route === '/toolkit') return Wind
  if (route === '/planner') return CalendarCheck
  if (route === '/support') return HeartHandshake
  return BookHeart
}

function getRouteLabel(route) {
  if (route === '/toolkit') return 'Calm toolkit'
  if (route === '/planner') return 'Self-care planner'
  if (route === '/support') return 'Support'
  if (route === '/journal') return 'Mood journal'
  return 'Explore'
}

function ResultPanel({ result, onStartAgain }) {
  const signal = result.signal
  const isStress = signal.key === 'stress_related'
  const isFollowUp = signal.key === 'supportive_follow_up'
  const accent = isFollowUp ? '#8a5b38' : isStress ? '#956d21' : green
  const tint = isFollowUp ? '#fbf1e9' : isStress ? '#fbf6e9' : '#edf5ee'
  const themes = result.themes || []
  const educationalContext = result.educational_context

  return (
    <section style={{ display: 'grid', gap: 16 }} aria-live="polite">
      <div style={cardStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: green, marginBottom: 18 }}>
          <span style={{ width: 42, height: 42, borderRadius: 14, display: 'grid', placeItems: 'center', background: '#e8f1e8' }}><CheckCircle2 size={21} /></span>
          <div>
            <p className="eyebrow" style={{ margin: 0 }}>Your language check-in</p>
            <span style={{ display: 'block', fontSize: 11, color: muted }}>Reflection summary ready</span>
          </div>
        </div>

        <p style={{ margin: '0 0 8px', color: muted, fontSize: 10, fontWeight: 800, letterSpacing: '.09em' }}>YOUR REFLECTION</p>
        <blockquote style={{ margin: '0 0 20px', padding: '0 0 0 14px', borderLeft: '3px solid #d8e6d8', color: '#50665a', lineHeight: 1.8, fontSize: 14, whiteSpace: 'pre-wrap' }}>
          {result.reflection}
        </blockquote>

        <div style={{ background: tint, borderRadius: 15, padding: 18, border: `1px solid ${accent}22` }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, color: accent, marginBottom: 9 }}>
            <Activity size={18} />
            <strong style={{ fontSize: 16 }}>{signal.title}</strong>
          </div>
          <p style={{ margin: 0, color: '#45594e', fontSize: 13.5, lineHeight: 1.8 }}>{signal.description}</p>
          {signal.model_note && (
            <p style={{ margin: '10px 0 0', paddingTop: 10, borderTop: `1px solid ${accent}1c`, color: '#617469', fontSize: 11.5, lineHeight: 1.65 }}>
              {signal.model_note}
            </p>
          )}
        </div>

        {themes.length > 0 ? (
          <div style={{ marginTop: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 6 }}>
              <Sparkles size={15} color={green} />
              <strong style={{ color: '#273a32', fontSize: 13.5 }}>Key themes noticed in your words</strong>
            </div>
            <p style={{ color: muted, fontSize: 11.5, lineHeight: 1.6, margin: '0 0 12px' }}>
              Grouped directly from phrases you wrote to help organize what may be weighing on you right now.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
              {themes.map((theme) => (
                <div key={theme.key} style={{ padding: 14, borderRadius: 13, background: '#f8faf6', border: `1px solid ${border}` }}>
                  <strong style={{ display: 'block', color: '#273a32', fontSize: 13, marginBottom: 5 }}>{theme.title}</strong>
                  <p style={{ margin: '0 0 10px', color: '#5b6f63', fontSize: 12, lineHeight: 1.6 }}>{theme.summary}</p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {theme.matched_phrases?.map((phrase) => (
                      <span key={phrase} style={{ padding: '4px 9px', borderRadius: 999, background: '#edf4ec', color: green, fontSize: 11, fontWeight: 600 }}>
                        “{phrase}”
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : result.language_cues?.length > 0 && (
          <div style={{ marginTop: 18 }}>
            <strong style={{ display: 'block', color: '#273a32', fontSize: 13, marginBottom: 7 }}>Words and phrases in your reflection</strong>
            <p style={{ color: muted, fontSize: 11, lineHeight: 1.6, margin: '0 0 10px' }}>These phrases appeared in the text you submitted. They are not symptoms or conclusions about you.</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {result.language_cues.map((cue) => <span key={cue} style={{ padding: '6px 10px', borderRadius: 999, background: '#f1f5ef', border: `1px solid ${border}`, color: '#53665a', fontSize: 11 }}>{cue}</span>)}
            </div>
          </div>
        )}

        <div style={{ marginTop: 18, display: 'flex', alignItems: 'flex-start', gap: 9, color: muted }}>
          <ShieldCheck size={17} style={{ flexShrink: 0, marginTop: 2 }} />
          <p style={{ margin: 0, fontSize: 11, lineHeight: 1.7 }}>{result.disclaimer}</p>
        </div>
      </div>

      <div style={cardStyle}>
        <p className="eyebrow" style={{ marginTop: 0 }}>Tailored next steps</p>
        <h2 style={{ margin: '0 0 6px', color: '#273a32', fontSize: 20 }}>Practical ways to support yourself right now</h2>
        <p style={{ margin: '0 0 16px', color: muted, fontSize: 12.5, lineHeight: 1.6 }}>
          Small, realistic actions matched to the themes in your reflection—pick just one that feels doable today.
        </p>
        <div style={{ display: 'grid', gap: 12 }}>
          {result.suggestions.map((suggestion) => {
            const Icon = getSuggestionIcon(suggestion.route)
            return (
              <div key={`${suggestion.title}-${suggestion.route}`} style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: 14, border: `1px solid ${border}`, borderRadius: 14, background: '#fcfdfb' }}>
                <span style={{ width: 40, height: 40, flexShrink: 0, borderRadius: 13, background: '#e8f1e8', color: green, display: 'grid', placeItems: 'center', marginTop: 2 }}><Icon size={19} /></span>
                <div style={{ flex: 1 }}>
                  {suggestion.category && (
                    <span style={{ display: 'inline-block', marginBottom: 5, padding: '2px 8px', borderRadius: 999, background: '#eef4ed', color: green, fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em' }}>
                      {suggestion.category}
                    </span>
                  )}
                  <strong style={{ display: 'block', fontSize: 14, color: '#273a32' }}>{suggestion.title}</strong>
                  <span style={{ display: 'block', marginTop: 4, fontSize: 12.5, color: '#586b60', lineHeight: 1.65 }}>{suggestion.description}</span>
                </div>
                <Link
                  to={suggestion.route}
                  state={suggestion.route === '/support' ? {
                    concerns: themes.map((item) => item.key),
                    associatedConditions: educationalContext?.associated_conditions || [],
                  } : undefined}
                  aria-label={`Open ${suggestion.title}`}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '7px 11px', borderRadius: 999, background: '#eef4ed', color: green, fontSize: 11.5, fontWeight: 700, textDecoration: 'none', whiteSpace: 'nowrap', marginTop: 4 }}
                >
                  {getRouteLabel(suggestion.route)} <ArrowRight size={14} />
                </Link>
              </div>
            )
          })}
        </div>
      </div>

      {educationalContext && (
        <div style={{ ...cardStyle, background: '#fafcf9' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#273a32' }}>
              <Info size={18} color={green} />
              <h2 style={{ margin: 0, fontSize: 17 }}>{educationalContext.heading}</h2>
            </div>
            <span style={{ padding: '4px 10px', borderRadius: 999, background: '#eef4ed', color: green, fontSize: 10.5, fontWeight: 700 }}>
              Educational info · Not a diagnosis
            </span>
          </div>
          <p style={{ margin: '0 0 14px', color: '#56695e', fontSize: 12.5, lineHeight: 1.75 }}>
            {educationalContext.intro}
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 10 }}>
            {educationalContext.associated_conditions?.map((item) => (
              <div key={item.name} style={{ padding: 14, borderRadius: 13, background: '#fff', border: `1px solid ${border}` }}>
                <strong style={{ display: 'block', color: '#273a32', fontSize: 13, marginBottom: 6 }}>{item.name}</strong>
                <p style={{ margin: '0 0 6px', color: '#53665b', fontSize: 12, lineHeight: 1.6 }}>
                  <strong style={{ color: '#395244' }}>Shared experiences:</strong> {item.overlap}
                </p>
                <p style={{ margin: 0, color: muted, fontSize: 11.5, lineHeight: 1.55 }}>{item.note}</p>
              </div>
            ))}
          </div>

          {educationalContext.when_to_seek_help?.length > 0 && (
            <div style={{ marginTop: 14, padding: 14, borderRadius: 13, background: '#f2f7f1', border: '1px solid #d9e7d9' }}>
              <strong style={{ display: 'block', color: '#273a32', fontSize: 12.5, marginBottom: 7 }}>
                When to consider speaking with a qualified professional
              </strong>
              <ul style={{ margin: '0 0 10px', paddingLeft: 18, color: '#516459', fontSize: 12, lineHeight: 1.7 }}>
                {educationalContext.when_to_seek_help.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between', fontSize: 12 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
                  <span style={{ color: '#4f6358' }}>India Tele-MANAS: <a href="tel:14416" style={{ color: green, fontWeight: 700 }}>14416</a></span>
                  <span style={{ color: muted }}>|</span>
                  <span style={{ color: '#4f6358' }}>Emergency: <a href="tel:112" style={{ color: green, fontWeight: 700 }}>112</a></span>
                </div>
                <Link
                  to="/support"
                  state={{
                    concerns: themes.map((item) => item.key),
                    associatedConditions: educationalContext.associated_conditions || [],
                  }}
                  className="button button-primary"
                  style={{ minHeight: 38, fontSize: 12.5 }}
                >
                  Find nearby psychiatrists & specialists <ArrowRight size={15} />
                </Link>
              </div>
            </div>
          )}
        </div>
      )}

      <div style={{ ...cardStyle, background: '#f7faf5' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <div>
            <strong style={{ color: '#273a32', fontSize: 14 }}>Would you like to reflect again?</strong>
            <p style={{ margin: '5px 0 0', color: muted, fontSize: 12 }}>Your submitted text is not saved by this feature.</p>
          </div>
          <button type="button" className="button button-primary" onClick={onStartAgain}>New check-in <ArrowRight size={16} /></button>
        </div>
      </div>

      {isFollowUp && <p style={{ margin: 0, color: muted, fontSize: 12, lineHeight: 1.7 }}>The model returned a broad distress-related research label. It cannot determine your safety or diagnose a condition. You can visit the <Link to="/support" style={{ color: green, fontWeight: 700 }}>support page</Link> to find human support options.</p>}
    </section>
  )
}

export default function LanguageSignal() {
  const [reflection, setReflection] = useState('')
  const [consent, setConsent] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const byteLength = new TextEncoder().encode(reflection).length

  async function handleSubmit(event) {
    event.preventDefault()
    if (!consent || loading) return
    setLoading(true)
    setError('')
    try {
      setResult(await analyzeLanguageSignal(reflection, consent))
    } catch (issue) {
      setError(issue.message || 'The analysis could not be completed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  function reset() {
    setReflection('')
    setConsent(false)
    setResult(null)
    setError('')
  }

  return (
    <>
      <PageHeading />
      {!result ? (
        <form onSubmit={handleSubmit} style={{ ...cardStyle, display: 'grid', gap: 17 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
            <span style={{ width: 42, height: 42, borderRadius: 14, background: '#e8f1e8', color: green, display: 'grid', placeItems: 'center' }}><BrainCircuit size={21} /></span>
            <div>
              <strong style={{ display: 'block', color: '#273a32', fontSize: 15 }}>How have you been feeling lately?</strong>
              <span style={{ color: muted, fontSize: 11 }}>There is no right or wrong way to write.</span>
            </div>
          </div>

          <label htmlFor="language-reflection" style={{ color: '#3d5548', fontSize: 12, fontWeight: 700 }}>Your reflection</label>
          <textarea
            id="language-reflection"
            value={reflection}
            onChange={(event) => { setReflection(event.target.value); setError('') }}
            rows={6}
            maxLength={16000}
            placeholder="For example: I have been feeling overwhelmed lately and finding it difficult to concentrate."
            required
            style={{ width: '100%', boxSizing: 'border-box', resize: 'vertical', border: `1px solid ${border}`, borderRadius: 13, padding: 15, font: 'inherit', color: '#344b3e', lineHeight: 1.7, outlineColor: green, background: '#fcfdfb' }}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', color: muted, fontSize: 10 }}>
            <span>Only submit text you are comfortable sharing.</span>
            <span>{byteLength.toLocaleString()} / {MAX_TEXT_BYTES.toLocaleString()} bytes</span>
          </div>

          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: 13, borderRadius: 12, background: '#f4f7f1', color: '#53665a', fontSize: 12, lineHeight: 1.7, cursor: 'pointer' }}>
            <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} style={{ marginTop: 3, accentColor: green }} />
            <span>I agree to send this reflection to the MindCare API for optional, non-diagnostic language analysis. The text is processed in memory and is not intentionally stored by this endpoint.</span>
          </label>

          {error && <p role="alert" style={{ margin: 0, padding: 12, borderRadius: 10, color: '#9b3d34', background: '#fff2f0', fontSize: 12, lineHeight: 1.6 }}>{error}</p>}

          <button type="submit" className="button button-primary" disabled={!consent || !reflection.trim() || byteLength > MAX_TEXT_BYTES || loading} style={{ width: '100%', justifyContent: 'center', opacity: !consent || !reflection.trim() || byteLength > MAX_TEXT_BYTES || loading ? 0.6 : 1 }}>
            {loading ? 'Analysing language…' : 'Analyse my reflection'} <ArrowRight size={16} />
          </button>

          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', color: muted }}>
            <LockKeyhole size={15} style={{ flexShrink: 0, marginTop: 2 }} />
            <p style={{ margin: 0, fontSize: 11, lineHeight: 1.7 }}>MindCare does not save this reflection in a journal or database through this feature. Do not enter names, contact details, or information you do not want to share.</p>
          </div>
        </form>
      ) : (
        <ResultPanel result={result} onStartAgain={reset} />
      )}

      <aside style={{ marginTop: 18, border: `1px solid ${border}`, borderRadius: 15, padding: 16, background: '#f8faf6' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: green, marginBottom: 6 }}><ShieldCheck size={17} /><strong style={{ fontSize: 12 }}>A note about this feature</strong></div>
        <p style={{ color: muted, fontSize: 11, lineHeight: 1.7, margin: 0 }}>This model compares word and character patterns from public Reddit text. It correctly classified 73.6% of a held-out set of 715 samples; that is not confidence in this result or clinical accuracy. This academic prototype is not a medical device, screening instrument, diagnosis, or crisis detector. A non-stress prediction must never be used to dismiss distress. For immediate danger in India, call 112. Tele-MANAS is available at 14416.</p>
      </aside>
    </>
  )
}
