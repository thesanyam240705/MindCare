import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  BarChart3,
  BookHeart,
  BrainCircuit,
  CalendarCheck,
  Check,
  CheckCircle2,
  FlaskConical,
  HeartHandshake,
  Info,
  LockKeyhole,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Wind,
} from 'lucide-react'
import { analyzeLanguageSignal, fetchStressorSuggestions } from '../languageSignalApi.js'
import { saveReflectionInsight } from '../insightsStorage.js'

const green = '#2e6e56'
const paleGreen = '#e8f1e8'
const muted = '#718075'
const border = '#e1e8df'
const warmAccent = '#9a6220'
const warmTint = '#fbf4ea'
const cardStyle = {
  background: '#fff',
  border: `1px solid ${border}`,
  borderRadius: 18,
  padding: 22,
  boxShadow: '0 12px 35px #293e3208',
}
const MAX_TEXT_BYTES = 16 * 1024

const SAMPLE_REFLECTIONS = [
  {
    label: 'Academic & sleep strain',
    text: 'I feel completely overwhelmed by my assignment deadlines and final exams, I am sleeping less than usual, and I am struggling to concentrate because I am so stressed.',
  },
  {
    label: 'Steady routine example',
    text: 'Finished my lab report earlier today, met a classmate for coffee after lecture, and planned a quiet evening to read before bed.',
  },
]

function PageHeading() {
  return (
    <div style={{ marginBottom: 28 }}>
      <p className="eyebrow">Explainable AI language check-in</p>
      <h1 style={{ fontSize: 'clamp(32px, 4vw, 46px)', lineHeight: 1.12, letterSpacing: '-1.8px', margin: '0 0 12px', color: '#253c31' }}>
        Understand what the model sees in your words.
      </h1>
      <p style={{ color: muted, fontSize: 14, lineHeight: 1.8, maxWidth: 760, margin: 0 }}>
        Share an optional reflection to inspect how MindCare&apos;s offline TF-IDF + LinearSVC model scores text patterns,
        which terms contributed positively or negatively, and how rule-based student stressor themes map to practical support steps.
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

function ContributionColumn({ title, subtitle, items, maxAbs, barColor, badgeBg, badgeColor, emptyText }) {
  return (
    <div style={{ padding: 15, borderRadius: 14, background: '#fafcf9', border: `1px solid ${border}` }}>
      <strong style={{ display: 'block', color: '#273a32', fontSize: 13 }}>{title}</strong>
      <p style={{ margin: '3px 0 12px', color: muted, fontSize: 11.5, lineHeight: 1.55 }}>{subtitle}</p>
      {items.length === 0 ? (
        <p style={{ margin: 0, color: muted, fontSize: 12, fontStyle: 'italic' }}>{emptyText}</p>
      ) : (
        <div style={{ display: 'grid', gap: 9 }}>
          {items.map((item) => {
            const widthPct = Math.max(8, Math.round((Math.abs(item.contribution) / maxAbs) * 100))
            return (
              <div key={`${item.term}-${item.contribution}`} style={{ display: 'grid', gap: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontSize: 12 }}>
                  <code style={{ padding: '2px 7px', borderRadius: 6, background: badgeBg, color: badgeColor, fontWeight: 700, fontSize: 11.5 }}>
                    {item.term}
                  </code>
                  <span style={{ color: '#475c50', fontSize: 11, fontVariantNumeric: 'tabular-nums' }}>
                    {item.contribution >= 0 ? `+${item.contribution.toFixed(4)}` : item.contribution.toFixed(4)}
                  </span>
                </div>
                <div style={{ height: 7, borderRadius: 999, background: '#eaf0ea', overflow: 'hidden' }}>
                  <div style={{ width: `${widthPct}%`, height: '100%', borderRadius: 999, background: barColor }} />
                </div>
                <span style={{ color: muted, fontSize: 10.5, fontVariantNumeric: 'tabular-nums' }}>
                  TF-IDF {item.tfidf.toFixed(3)} × weight {item.weight >= 0 ? `+${item.weight.toFixed(3)}` : item.weight.toFixed(3)}
                </span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function ExplainabilityCard({ explanation }) {
  if (!explanation) return null

  if (!explanation.supported) {
    return (
      <div style={cardStyle}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#273a32', marginBottom: 8 }}>
          <BarChart3 size={18} color={green} />
          <h2 style={{ margin: 0, fontSize: 18 }}>Model explainability</h2>
        </div>
        <p style={{ margin: 0, color: muted, fontSize: 13, lineHeight: 1.7 }}>
          {explanation.summary || 'Linear feature attribution is not available for the currently loaded model.'}
        </p>
      </div>
    )
  }

  const posItems = explanation.positive_word_contributions || []
  const negItems = explanation.negative_word_contributions || []
  const maxAbs = Math.max(
    0.0001,
    ...posItems.map((i) => Math.abs(i.contribution)),
    ...negItems.map((i) => Math.abs(i.contribution)),
  )
  const posClass = explanation.class_orientation?.positive_class || 'stress'
  const negClass = explanation.class_orientation?.negative_class || 'non_stress'

  return (
    <div style={cardStyle}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
          <span style={{ width: 38, height: 38, borderRadius: 12, background: paleGreen, color: green, display: 'grid', placeItems: 'center' }}>
            <BarChart3 size={19} />
          </span>
          <div>
            <p className="eyebrow" style={{ margin: 0 }}>Model-derived attribution</p>
            <h2 style={{ margin: '2px 0 0', fontSize: 19, color: '#273a32' }}>How the trained LinearSVC arrived at this prediction</h2>
          </div>
        </div>
        <span style={{ padding: '4px 10px', borderRadius: 999, background: '#eef4ed', color: green, fontSize: 11, fontWeight: 700 }}>
          ML attribution · Not clinical inference
        </span>
      </div>

      <p style={{ margin: '0 0 14px', color: '#4c6055', fontSize: 13, lineHeight: 1.75 }}>
        {explanation.summary}
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 16 }}>
        <div style={{ padding: 12, borderRadius: 12, background: '#f7faf5', border: `1px solid ${border}` }}>
          <span style={{ display: 'block', fontSize: 10.5, color: muted, fontWeight: 700, textTransform: 'uppercase' }}>Dataset prediction</span>
          <strong style={{ display: 'block', marginTop: 4, fontSize: 15, color: '#273a32' }}>{explanation.predicted_class}</strong>
        </div>
        <div style={{ padding: 12, borderRadius: 12, background: '#f7faf5', border: `1px solid ${border}` }}>
          <span style={{ display: 'block', fontSize: 10.5, color: muted, fontWeight: 700, textTransform: 'uppercase' }}>LinearSVC decision score</span>
          <strong style={{ display: 'block', marginTop: 4, fontSize: 15, color: explanation.decision_score >= 0 ? warmAccent : green, fontVariantNumeric: 'tabular-nums' }}>
            {explanation.decision_score >= 0 ? `+${explanation.decision_score.toFixed(4)}` : explanation.decision_score.toFixed(4)}
          </strong>
        </div>
        <div style={{ padding: 12, borderRadius: 12, background: '#f7faf5', border: `1px solid ${border}` }}>
          <span style={{ display: 'block', fontSize: 10.5, color: muted, fontWeight: 700, textTransform: 'uppercase' }}>Word n-gram sum</span>
          <strong style={{ display: 'block', marginTop: 4, fontSize: 15, color: '#273a32', fontVariantNumeric: 'tabular-nums' }}>
            {explanation.word_subtotal >= 0 ? `+${explanation.word_subtotal.toFixed(4)}` : explanation.word_subtotal.toFixed(4)}
          </strong>
          <span style={{ fontSize: 10.5, color: muted }}>{explanation.active_word_features} matched terms</span>
        </div>
        <div style={{ padding: 12, borderRadius: 12, background: '#f7faf5', border: `1px solid ${border}` }}>
          <span style={{ display: 'block', fontSize: 10.5, color: muted, fontWeight: 700, textTransform: 'uppercase' }}>Char n-grams + bias</span>
          <strong style={{ display: 'block', marginTop: 4, fontSize: 15, color: '#273a32', fontVariantNumeric: 'tabular-nums' }}>
            {(explanation.char_subtotal + explanation.intercept >= 0 ? '+' : '')}{(explanation.char_subtotal + explanation.intercept).toFixed(4)}
          </strong>
          <span style={{ fontSize: 10.5, color: muted }}>
            char {explanation.char_subtotal >= 0 ? `+${explanation.char_subtotal.toFixed(3)}` : explanation.char_subtotal.toFixed(3)} · bias {explanation.intercept.toFixed(3)}
          </span>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
        <ContributionColumn
          title={`Pushing toward "${posClass}" (+)`}
          subtitle="Active word/bigram TF-IDF features with positive classifier weights"
          items={posItems}
          maxAbs={maxAbs}
          barColor="#c9853b"
          badgeBg="#fbf2e6"
          badgeColor={warmAccent}
          emptyText={`No active word n-grams pushed toward "${posClass}" in this reflection.`}
        />
        <ContributionColumn
          title={`Pushing toward "${negClass}" (-)`}
          subtitle="Active word/bigram TF-IDF features with negative classifier weights"
          items={negItems}
          maxAbs={maxAbs}
          barColor="#4e8a6b"
          badgeBg="#edf5ee"
          badgeColor={green}
          emptyText={`No active word n-grams pushed toward "${negClass}" in this reflection.`}
        />
      </div>

      <div style={{ marginTop: 14, padding: 12, borderRadius: 12, background: '#f4f7f1', fontSize: 11.5, color: '#53665a', lineHeight: 1.65 }}>
        <strong>Methodological transparency:</strong> {explanation.probability_note || 'Exact additive decomposition: Word sum + Character subword sum + Intercept = LinearSVC decision score.'}{' '}
        Character-boundary subwords ({explanation.active_char_features} active 3–5 char n-grams) also contribute {explanation.char_subtotal >= 0 ? `+${explanation.char_subtotal.toFixed(4)}` : explanation.char_subtotal.toFixed(4)} to the hyperplane margin.
      </div>
    </div>
  )
}

function ResultPanel({ result, onStartAgain }) {
  const signal = result.signal
  const isStress = signal.key === 'stress_related'
  const isFollowUp = signal.key === 'supportive_follow_up'
  const accent = isFollowUp ? '#8a5b38' : isStress ? warmAccent : green
  const tint = isFollowUp ? '#fbf1e9' : isStress ? warmTint : '#edf5ee'

  const allStressorThemes = result.stressor_themes || []
  const initialSelected = useMemo(
    () => allStressorThemes.filter((item) => item.detected).map((item) => item.key),
    [allStressorThemes],
  )
  const [confirmedKeys, setConfirmedKeys] = useState(initialSelected)
  const [activeSuggestions, setActiveSuggestions] = useState(result.suggestions || [])
  const [updatingSuggestions, setUpdatingSuggestions] = useState(false)
  const [suggestionError, setSuggestionError] = useState('')
  const [savedNotice, setSavedNotice] = useState(false)

  const educationalContext = result.educational_context
  const explanation = result.model_explanation

  const confirmedThemeObjects = useMemo(
    () => allStressorThemes.filter((item) => confirmedKeys.includes(item.key)),
    [allStressorThemes, confirmedKeys],
  )

  const careConcernsForSupport = useMemo(() => {
    const mapped = confirmedThemeObjects.map((item) => item.care_concern_key).filter(Boolean)
    if (mapped.length > 0) return Array.from(new Set(mapped))
    return (result.themes || []).map((item) => item.key)
  }, [confirmedThemeObjects, result.themes])

  async function toggleTheme(themeKey) {
    const nextKeys = confirmedKeys.includes(themeKey)
      ? confirmedKeys.filter((k) => k !== themeKey)
      : [...confirmedKeys, themeKey]
    setConfirmedKeys(nextKeys)
    setSavedNotice(false)
    setSuggestionError('')
    setUpdatingSuggestions(true)
    try {
      const updated = await fetchStressorSuggestions(nextKeys, signal.key)
      setActiveSuggestions(updated.suggestions)
    } catch (err) {
      setSuggestionError(err.message || 'Could not refresh suggestions for selected themes.')
    } finally {
      setUpdatingSuggestions(false)
    }
  }

  function handleSaveToDashboard() {
    saveReflectionInsight({
      signalKey: signal.key,
      signalTitle: signal.title,
      predictedClass: explanation?.predicted_class || signal.key,
      decisionScore: explanation?.decision_score ?? null,
      confirmedThemes: confirmedThemeObjects.map((item) => ({
        key: item.key,
        title: item.title,
        detected: item.detected,
      })),
      topTerms: (explanation?.positive_word_contributions || []).slice(0, 4).map((item) => item.term),
      suggestions: activeSuggestions.slice(0, 3),
    })
    setSavedNotice(true)
  }

  return (
    <section style={{ display: 'grid', gap: 16 }} aria-live="polite">
      <div style={cardStyle}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: green }}>
            <span style={{ width: 42, height: 42, borderRadius: 14, display: 'grid', placeItems: 'center', background: paleGreen }}><CheckCircle2 size={21} /></span>
            <div>
              <p className="eyebrow" style={{ margin: 0 }}>Your language check-in</p>
              <span style={{ display: 'block', fontSize: 11, color: muted }}>Processed in memory · Not persisted by backend</span>
            </div>
          </div>
          <Link to="/research-lab" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 11px', borderRadius: 999, background: '#eef4ed', color: green, fontSize: 11.5, fontWeight: 700 }}>
            <FlaskConical size={14} /> View Research Lab metrics
          </Link>
        </div>

        <p style={{ margin: '0 0 8px', color: muted, fontSize: 10, fontWeight: 800, letterSpacing: '.09em' }}>YOUR REFLECTION</p>
        <blockquote style={{ margin: '0 0 20px', padding: '0 0 0 14px', borderLeft: '3px solid #d8e6d8', color: '#50665a', lineHeight: 1.8, fontSize: 14, whiteSpace: 'pre-wrap' }}>
          {result.reflection}
        </blockquote>

        <div style={{ background: tint, borderRadius: 15, padding: 18, border: `1px solid ${accent}22` }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 9 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, color: accent }}>
              <Activity size={18} />
              <strong style={{ fontSize: 16 }}>{signal.title}</strong>
            </div>
            {explanation?.predicted_class && (
              <span style={{ padding: '4px 10px', borderRadius: 999, background: '#ffffffcc', color: accent, fontSize: 11, fontWeight: 700, border: `1px solid ${accent}33` }}>
                Dataset class: {explanation.predicted_class}
              </span>
            )}
          </div>
          <p style={{ margin: 0, color: '#45594e', fontSize: 13.5, lineHeight: 1.8 }}>{signal.description}</p>
          {signal.model_note && (
            <p style={{ margin: '10px 0 0', paddingTop: 10, borderTop: `1px solid ${accent}1c`, color: '#617469', fontSize: 11.5, lineHeight: 1.65 }}>
              {signal.model_note}
            </p>
          )}
        </div>

        <div style={{ marginTop: 18, display: 'flex', alignItems: 'flex-start', gap: 9, color: muted }}>
          <ShieldCheck size={17} style={{ flexShrink: 0, marginTop: 2 }} />
          <p style={{ margin: 0, fontSize: 11, lineHeight: 1.7 }}>{result.disclaimer}</p>
        </div>
      </div>

      <ExplainabilityCard explanation={explanation} />

      <div style={cardStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <span style={{ width: 38, height: 38, borderRadius: 12, background: paleGreen, color: green, display: 'grid', placeItems: 'center' }}>
              <SlidersHorizontal size={18} />
            </span>
            <div>
              <p className="eyebrow" style={{ margin: 0 }}>Personalized stressor insights</p>
              <h2 style={{ margin: '2px 0 0', fontSize: 19, color: '#273a32' }}>Confirm or adjust what feels relevant right now</h2>
            </div>
          </div>
          <span style={{ padding: '4px 10px', borderRadius: 999, background: '#f2f6f0', color: '#4b6356', fontSize: 11, fontWeight: 700 }}>
            Rule-based phrase matching · Separate from ML weights
          </span>
        </div>

        <p style={{ margin: '0 0 14px', color: muted, fontSize: 12.5, lineHeight: 1.7 }}>
          Highlighted themes matched specific words in your reflection via deterministic rules. These are concern areas for
          personal organization—not causes inferred by AI or clinical diagnoses. Toggle any theme below to tailor your next steps.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
          {allStressorThemes.map((theme) => {
            const selected = confirmedKeys.includes(theme.key)
            return (
              <button
                key={theme.key}
                type="button"
                onClick={() => toggleTheme(theme.key)}
                aria-pressed={selected}
                style={{
                  textAlign: 'left',
                  padding: 14,
                  borderRadius: 13,
                  border: `1.5px solid ${selected ? green : border}`,
                  background: selected ? '#f1f8f2' : '#fff',
                  display: 'grid',
                  gap: 6,
                  alignContent: 'start',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <strong style={{ color: '#273a32', fontSize: 13 }}>{theme.title}</strong>
                  <span style={{
                    width: 20, height: 20, borderRadius: 6,
                    background: selected ? green : '#eef2ee',
                    color: selected ? '#fff' : muted,
                    display: 'grid', placeItems: 'center', flexShrink: 0,
                  }}>
                    {selected && <Check size={13} />}
                  </span>
                </div>
                <span style={{ fontSize: 11.5, color: '#5b6f63', lineHeight: 1.55 }}>{theme.description}</span>
                {theme.matched_phrases?.length > 0 ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 2 }}>
                    {theme.matched_phrases.map((phrase) => (
                      <span key={phrase} style={{ padding: '3px 8px', borderRadius: 999, background: '#e3f0e5', color: green, fontSize: 10.5, fontWeight: 700 }}>
                        Matched: “{phrase}”
                      </span>
                    ))}
                  </div>
                ) : (
                  <span style={{ fontSize: 10.5, color: muted }}>
                    {selected ? 'Manually confirmed by you' : 'Not matched in text · Click to include'}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        <div style={{ marginTop: 16, paddingTop: 14, borderTop: `1px solid ${border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <p style={{ margin: 0, fontSize: 11.5, color: muted, maxWidth: 520, lineHeight: 1.6 }}>
            Optional: save only your <strong>confirmed theme tags &amp; signal summary</strong> locally to your Dashboard (your raw reflection text is not saved).
          </p>
          <button type="button" className="button button-primary" onClick={handleSaveToDashboard} style={{ minHeight: 40 }}>
            {savedNotice ? <><Check size={15} /> Saved to Dashboard</> : <><Sparkles size={15} /> Save insight summary</>}
          </button>
        </div>
        {suggestionError && (
          <p role="alert" style={{ margin: '10px 0 0', color: '#9b3d34', fontSize: 12 }}>{suggestionError}</p>
        )}
      </div>

      <div style={cardStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
          <p className="eyebrow" style={{ margin: 0 }}>Tailored next steps</p>
          {updatingSuggestions && <span style={{ fontSize: 11.5, color: green }}>Updating for your confirmed themes…</span>}
        </div>
        <h2 style={{ margin: '0 0 6px', color: '#273a32', fontSize: 20 }}>Practical ways to support yourself right now</h2>
        <p style={{ margin: '0 0 16px', color: muted, fontSize: 12.5, lineHeight: 1.6 }}>
          Matched to the {confirmedKeys.length} stressor {confirmedKeys.length === 1 ? 'theme' : 'themes'} you currently have confirmed—pick one small step that feels realistic today.
        </p>
        <div style={{ display: 'grid', gap: 12 }}>
          {activeSuggestions.map((suggestion) => {
            const Icon = getSuggestionIcon(suggestion.route)
            return (
              <div key={`${suggestion.title}-${suggestion.route}`} style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: 14, border: `1px solid ${border}`, borderRadius: 14, background: '#fcfdfb', flexWrap: 'wrap' }}>
                <span style={{ width: 40, height: 40, flexShrink: 0, borderRadius: 13, background: paleGreen, color: green, display: 'grid', placeItems: 'center', marginTop: 2 }}><Icon size={19} /></span>
                <div style={{ flex: '1 1 260px' }}>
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
                    concerns: careConcernsForSupport,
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
                    concerns: careConcernsForSupport,
                    associatedConditions: educationalContext.associated_conditions || [],
                  }}
                  className="button button-primary"
                  style={{ minHeight: 38, fontSize: 12.5 }}
                >
                  Find nearby psychiatrists &amp; specialists <ArrowRight size={15} />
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
            <p style={{ margin: '5px 0 0', color: muted, fontSize: 12 }}>Your submitted text is never saved on the backend.</p>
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
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
              <span style={{ width: 42, height: 42, borderRadius: 14, background: paleGreen, color: green, display: 'grid', placeItems: 'center' }}><BrainCircuit size={21} /></span>
              <div>
                <strong style={{ display: 'block', color: '#273a32', fontSize: 15 }}>How have you been feeling lately?</strong>
                <span style={{ color: muted, fontSize: 11 }}>Processed locally in Flask; never sent to external AI APIs.</span>
              </div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
              {SAMPLE_REFLECTIONS.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => { setReflection(sample.text); setError('') }}
                  style={{ border: `1px solid ${border}`, background: '#f8faf6', color: green, borderRadius: 999, padding: '6px 11px', fontSize: 11, fontWeight: 600 }}
                >
                  Try: {sample.label}
                </button>
              ))}
            </div>
          </div>

          <label htmlFor="language-reflection" style={{ color: '#3d5548', fontSize: 12, fontWeight: 700 }}>Your reflection</label>
          <textarea
            id="language-reflection"
            value={reflection}
            onChange={(event) => { setReflection(event.target.value); setError('') }}
            rows={6}
            maxLength={16000}
            placeholder="For example: I have assignments and exams coming up, I am sleeping less than usual, and finding it hard to concentrate."
            required
            style={{ width: '100%', boxSizing: 'border-box', resize: 'vertical', border: `1px solid ${border}`, borderRadius: 13, padding: 15, font: 'inherit', color: '#344b3e', lineHeight: 1.7, outlineColor: green, background: '#fcfdfb' }}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', color: muted, fontSize: 10 }}>
            <span>Only submit text you are comfortable sharing.</span>
            <span>{byteLength.toLocaleString()} / {MAX_TEXT_BYTES.toLocaleString()} bytes</span>
          </div>

          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: 13, borderRadius: 12, background: '#f4f7f1', color: '#53665a', fontSize: 12, lineHeight: 1.7, cursor: 'pointer' }}>
            <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} style={{ marginTop: 3, accentColor: green }} />
            <span>I agree to send this reflection to the local MindCare Flask API for optional, non-diagnostic language analysis and feature-attribution inspection. The text is processed in memory and is not stored by the server.</span>
          </label>

          {error && <p role="alert" style={{ margin: 0, padding: 12, borderRadius: 10, color: '#9b3d34', background: '#fff2f0', fontSize: 12, lineHeight: 1.6 }}>{error}</p>}

          <button type="submit" className="button button-primary" disabled={!consent || !reflection.trim() || byteLength > MAX_TEXT_BYTES || loading} style={{ width: '100%', justifyContent: 'center', opacity: !consent || !reflection.trim() || byteLength > MAX_TEXT_BYTES || loading ? 0.6 : 1 }}>
            {loading ? 'Analysing language & computing feature attributions…' : 'Analyse my reflection'} <ArrowRight size={16} />
          </button>

          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', color: muted }}>
            <LockKeyhole size={15} style={{ flexShrink: 0, marginTop: 2 }} />
            <p style={{ margin: 0, fontSize: 11, lineHeight: 1.7 }}>MindCare does not save raw reflection text in a database or transmit it to third-party AI APIs. Inspect full benchmark metrics and limitations in the <Link to="/research-lab" style={{ color: green, fontWeight: 700 }}>Research Lab</Link>.</p>
          </div>
        </form>
      ) : (
        <ResultPanel result={result} onStartAgain={reset} />
      )}

      <aside style={{ marginTop: 18, border: `1px solid ${border}`, borderRadius: 15, padding: 16, background: '#f8faf6' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: green, marginBottom: 6 }}><ShieldCheck size={17} /><strong style={{ fontSize: 12 }}>Research &amp; safety boundary</strong></div>
        <p style={{ color: muted, fontSize: 11, lineHeight: 1.7, margin: 0 }}>
          This model compares word and character TF-IDF patterns learned from public Reddit posts (Dreaddit corpus).
          Feature contributions explain how the LinearSVC classifier weighed tokens in your text—not clinical causes of stress.
          This academic prototype is not a medical device, screening instrument, diagnosis, or crisis detector. For immediate danger in India, call 112. Tele-MANAS is available at 14416.
        </p>
      </aside>
    </>
  )
}
