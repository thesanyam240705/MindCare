import { useEffect, useMemo, useState } from 'react'
import {
  Activity,
  ArrowRight,
  BookOpen,
  BrainCircuit,
  CalendarCheck,
  FlaskConical,
  Heart,
  LockKeyhole,
  SlidersHorizontal,
  Sparkles,
  Wind,
} from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { getDailyAffirmation } from '../api.js'
import {
  buildSevenDayMoodTrend,
  buildWeeklySummary,
  INTENTIONS_STORAGE_KEY,
  loadMoodEntries,
  loadReflectionInsights,
} from '../insightsStorage.js'

const green = '#2e6e56'
const paleGreen = '#e8f1e8'
const muted = '#718075'
const border = '#e1e8df'
const warmAccent = '#9a6220'
const cardStyle = {
  background: '#fff',
  border: `1px solid ${border}`,
  borderRadius: 18,
  padding: 22,
  boxShadow: '0 12px 35px #293e3208',
}

function PageHeading({ eyebrow, title, description }) {
  return (
    <div style={{ marginBottom: 28 }}>
      <p className="eyebrow">{eyebrow}</p>
      <h1 style={{ fontSize: 'clamp(32px, 4vw, 46px)', lineHeight: 1.12, letterSpacing: '-1.8px', margin: '0 0 12px', color: '#253c31' }}>{title}</h1>
      <p style={{ color: muted, fontSize: 14, lineHeight: 1.8, maxWidth: 720, margin: 0 }}>{description}</p>
    </div>
  )
}

function FeatureCard({ icon: Icon, title, description, to, action }) {
  return (
    <section style={cardStyle}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <span style={{ width: 42, height: 42, flexShrink: 0, borderRadius: 14, background: paleGreen, color: green, display: 'grid', placeItems: 'center' }}><Icon size={20} /></span>
        <div>
          <h2 style={{ margin: 0, fontSize: 16, color: '#273a32' }}>{title}</h2>
          <p style={{ margin: '4px 0 0', fontSize: 12, lineHeight: 1.6, color: muted }}>{description}</p>
        </div>
      </div>
      <Link to={to} className="button button-primary" style={{ marginTop: 8 }}>{action} <ArrowRight size={16} /></Link>
    </section>
  )
}

function loadIntentions() {
  try {
    const raw = localStorage.getItem(INTENTIONS_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export default function Dashboard() {
  const location = useLocation()
  const latestCheckIn = location.state?.checkInResult
  const [affirmation, setAffirmation] = useState('Take this one gentle step at a time.')
  const [moodEntries, setMoodEntries] = useState([])
  const [insights, setInsights] = useState([])
  const [intentions, setIntentions] = useState([])

  useEffect(() => {
    if (latestCheckIn) window.scrollTo(0, 0)
  }, [latestCheckIn])

  useEffect(() => {
    async function loadAffirmation() {
      try {
        const message = await getDailyAffirmation()
        if (message) setAffirmation(message)
      } catch {
        // Fall back to the default message above.
      }
    }
    loadAffirmation()
  }, [])

  useEffect(() => {
    function syncAllPersonalData() {
      setMoodEntries(loadMoodEntries())
      setInsights(loadReflectionInsights())
      setIntentions(loadIntentions())
    }

    syncAllPersonalData()
    window.addEventListener('mindcare-data-updated', syncAllPersonalData)
    window.addEventListener('storage', syncAllPersonalData)
    return () => {
      window.removeEventListener('mindcare-data-updated', syncAllPersonalData)
      window.removeEventListener('storage', syncAllPersonalData)
    }
  }, [])

  const moodSummary = useMemo(() => buildSevenDayMoodTrend(moodEntries), [moodEntries])
  const trendMax = useMemo(() => Math.max(1, ...moodSummary.map((item) => item.average || 0)), [moodSummary])
  const hasMoodData = moodSummary.some((item) => item.count > 0)
  const latestInsight = insights[0] || null
  const weeklySummary = useMemo(
    () => buildWeeklySummary({ moodEntries, insights, intentions }),
    [moodEntries, insights, intentions],
  )

  return (
    <>
      <PageHeading
        eyebrow="Your personal wellness space"
        title="A thoughtful check-in with yourself."
        description="Track your personal mood trends, confirmed student stressor themes, and weekly reflection habits—kept strictly separate from MindCare's aggregate Research Lab benchmarks."
      />

      {latestCheckIn && (
        <section style={{ ...cardStyle, marginBottom: 18 }} aria-live="polite">
          <p className="eyebrow" style={{ marginTop: 0 }}>Your completed check-in</p>
          <h2 style={{ margin: '0 0 10px', fontSize: 20, color: '#273a32' }}>Your reflection summary</h2>
          <p style={{ margin: '0 0 16px', color: muted, fontSize: 13, lineHeight: 1.7 }}>
            Your responses added up to <strong>{latestCheckIn.total} out of {latestCheckIn.max_total}</strong> on the five reflection prompts.
          </p>
          {latestCheckIn.focus_areas?.length > 0 && (
            <div style={{ marginBottom: 14 }}>
              <p className="eyebrow" style={{ margin: '0 0 8px' }}>Areas you marked most often</p>
              <p style={{ margin: 0, color: muted, fontSize: 13, lineHeight: 1.7 }}>{latestCheckIn.focus_areas.join(' · ')}</p>
            </div>
          )}
          <div style={{ marginBottom: 14 }}>
            <p className="eyebrow" style={{ margin: '0 0 8px' }}>A small next step</p>
            {latestCheckIn.suggestions.map((suggestion) => (
              <p key={suggestion} style={{ margin: '0 0 6px', color: muted, fontSize: 13, lineHeight: 1.7 }}>{suggestion}</p>
            ))}
          </div>
          <p style={{ margin: 0, color: muted, fontSize: 11, lineHeight: 1.7 }}>{latestCheckIn.notice}</p>
        </section>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 18, marginBottom: 18 }}>
        <section style={cardStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ width: 38, height: 38, borderRadius: 12, background: paleGreen, color: green, display: 'grid', placeItems: 'center' }}>
                <BrainCircuit size={19} />
              </span>
              <div>
                <p className="eyebrow" style={{ margin: 0 }}>Latest reflection insights</p>
                <h2 style={{ margin: '2px 0 0', fontSize: 17, color: '#273a32' }}>Explainable AI summary</h2>
              </div>
            </div>
          </div>

          {!latestInsight ? (
            <div style={{ padding: 14, borderRadius: 13, background: '#f8faf6', border: `1px solid ${border}` }}>
              <p style={{ margin: '0 0 10px', color: muted, fontSize: 12.5, lineHeight: 1.65 }}>
                No saved reflection summary yet. Run an optional Language Check-in and click <strong>Save insight summary</strong> to view your confirmed stressor themes here without storing raw journal text.
              </p>
              <Link to="/language-checkin" className="button button-primary" style={{ minHeight: 38, fontSize: 12 }}>
                Open Language check-in <ArrowRight size={15} />
              </Link>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 12 }}>
              <div style={{ padding: 13, borderRadius: 13, background: latestInsight.signalKey === 'stress_related' ? '#fbf4ea' : '#edf5ee', border: `1px solid ${border}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                  <strong style={{ fontSize: 14, color: latestInsight.signalKey === 'stress_related' ? warmAccent : green }}>
                    {latestInsight.signalTitle}
                  </strong>
                  <span style={{ fontSize: 11, color: muted }}>
                    {new Date(latestInsight.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <p style={{ margin: '6px 0 0', fontSize: 12, color: '#53665a', lineHeight: 1.6 }}>
                  Dataset class: <code>{latestInsight.predictedClass || latestInsight.signalKey}</code>
                  {typeof latestInsight.decisionScore === 'number' && (
                    <> · LinearSVC margin: <code>{latestInsight.decisionScore >= 0 ? `+${latestInsight.decisionScore.toFixed(3)}` : latestInsight.decisionScore.toFixed(3)}</code></>
                  )}
                </p>
              </div>

              {latestInsight.topTerms?.length > 0 && (
                <div>
                  <span style={{ display: 'block', fontSize: 11, fontWeight: 700, color: muted, marginBottom: 6 }}>
                    Top model-attributed terms (from that run):
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {latestInsight.topTerms.map((term) => (
                      <code key={term} style={{ padding: '3px 8px', borderRadius: 999, background: '#f1f5ef', border: `1px solid ${border}`, color: '#45594e', fontSize: 11 }}>
                        {term}
                      </code>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <span style={{ display: 'block', fontSize: 11, fontWeight: 700, color: muted, marginBottom: 6 }}>
                  User-confirmed stressor themes:
                </span>
                {latestInsight.confirmedThemes?.length > 0 ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {latestInsight.confirmedThemes.map((theme) => (
                      <span key={theme.key} style={{ padding: '4px 10px', borderRadius: 999, background: '#e8f1e8', color: green, fontSize: 11.5, fontWeight: 600 }}>
                        {theme.title}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p style={{ margin: 0, fontSize: 12, color: muted }}>No specific stressor themes confirmed for this check-in.</p>
                )}
              </div>
            </div>
          )}
        </section>

        <section style={cardStyle}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
            <span style={{ width: 38, height: 38, borderRadius: 12, background: paleGreen, color: green, display: 'grid', placeItems: 'center' }}>
              <SlidersHorizontal size={18} />
            </span>
            <div>
              <p className="eyebrow" style={{ margin: 0 }}>Weekly self-reflection summary</p>
              <h2 style={{ margin: '2px 0 0', fontSize: 17, color: '#273a32' }}>Last 7 days (on this device)</h2>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 14 }}>
            <div style={{ padding: 11, borderRadius: 12, background: '#f8faf6', border: `1px solid ${border}` }}>
              <span style={{ display: 'block', fontSize: 10.5, color: muted }}>Journal entries</span>
              <strong style={{ display: 'block', marginTop: 4, fontSize: 20, color: '#253c31' }}>{weeklySummary.journalCount}</strong>
            </div>
            <div style={{ padding: 11, borderRadius: 12, background: '#f8faf6', border: `1px solid ${border}` }}>
              <span style={{ display: 'block', fontSize: 10.5, color: muted }}>Avg mood (7d)</span>
              <strong style={{ display: 'block', marginTop: 4, fontSize: 20, color: '#253c31' }}>
                {weeklySummary.averageMood !== null ? `${weeklySummary.averageMood}/5` : '—'}
              </strong>
            </div>
            <div style={{ padding: 11, borderRadius: 12, background: '#f8faf6', border: `1px solid ${border}` }}>
              <span style={{ display: 'block', fontSize: 10.5, color: muted }}>Reflections saved</span>
              <strong style={{ display: 'block', marginTop: 4, fontSize: 20, color: '#253c31' }}>{weeklySummary.reflectionCount}</strong>
            </div>
          </div>

          {weeklySummary.topThemes.length > 0 ? (
            <div style={{ marginBottom: 12 }}>
              <span style={{ display: 'block', fontSize: 11, fontWeight: 700, color: muted, marginBottom: 6 }}>
                Recurring confirmed concerns this week:
              </span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {weeklySummary.topThemes.map((item) => (
                  <span key={item.key} style={{ padding: '4px 9px', borderRadius: 999, background: '#f1f5ef', border: `1px solid ${border}`, color: '#395244', fontSize: 11.5 }}>
                    {item.title} ({item.count})
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <p style={{ margin: '0 0 12px', fontSize: 12, color: muted, lineHeight: 1.6 }}>
              No confirmed stressor themes recorded in the past 7 days yet.
            </p>
          )}

          <p style={{ margin: 0, fontSize: 11.5, color: muted, lineHeight: 1.6 }}>
            Self-care planner intentions completed: <strong>{weeklySummary.completedIntentions}</strong>
            {weeklySummary.totalIntentions > 0 ? ` of ${weeklySummary.totalIntentions}` : ''}.
          </p>
        </section>
      </div>

      {latestInsight?.suggestions?.length > 0 && (
        <section style={{ ...cardStyle, marginBottom: 18 }}>
          <p className="eyebrow" style={{ marginTop: 0 }}>Recommended next steps</p>
          <h2 style={{ margin: '0 0 12px', fontSize: 18, color: '#273a32' }}>Matched to your confirmed stressor themes</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 12 }}>
            {latestInsight.suggestions.map((step) => (
              <div key={`${step.title}-${step.route}`} style={{ padding: 14, borderRadius: 13, background: '#fafcf9', border: `1px solid ${border}`, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10 }}>
                <div>
                  <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 999, background: paleGreen, color: green, fontSize: 10, fontWeight: 700, textTransform: 'uppercase' }}>
                    {step.category || 'Next step'}
                  </span>
                  <strong style={{ display: 'block', marginTop: 6, fontSize: 13.5, color: '#273a32' }}>{step.title}</strong>
                  <p style={{ margin: '4px 0 0', fontSize: 12, color: '#586b60', lineHeight: 1.6 }}>{step.description}</p>
                </div>
                <Link to={step.route || '/planner'} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: green, fontSize: 12, fontWeight: 700 }}>
                  Open step <ArrowRight size={14} />
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
        <FeatureCard icon={Activity} title="Daily reflection" description="Pause and notice how you have been feeling." to="/#check-in" action="Start a check-in" />
        <FeatureCard icon={BrainCircuit} title="Explainable AI check-in" description="Inspect LinearSVC word contributions and confirm student stressor themes." to="/language-checkin" action="Check language signal" />
        <FeatureCard icon={FlaskConical} title="Research lab" description="Review saved Dreaddit metrics, confusion matrix, and model limits." to="/research-lab" action="Open Research Lab" />
        <FeatureCard icon={BookOpen} title="Mood journal" description="Put a few words to what is on your mind." to="/journal" action="Open journal" />
        <FeatureCard icon={CalendarCheck} title="Self-care planner" description="Set gentle intentions and nourish your routine." to="/planner" action="Open planner" />
        <FeatureCard icon={Wind} title="Calm toolkit" description="Try a breathing or grounding exercise." to="/toolkit" action="Explore toolkit" />
      </div>

      <section style={{ ...cardStyle, marginTop: 18, background: '#e7f0e5', display: 'flex', gap: 16, alignItems: 'center' }}>
        <span style={{ width: 48, height: 48, flexShrink: 0, display: 'grid', placeItems: 'center', background: '#d5e7d4', color: green, borderRadius: 15 }}><Heart size={23} /></span>
        <div>
          <p className="eyebrow" style={{ marginBottom: 7 }}>A gentle reminder</p>
          <h2 style={{ margin: 0, fontSize: 18, color: '#273a32' }}>Progress can be small and still matter.</h2>
          <p style={{ margin: '7px 0 0', color: muted, fontSize: 13, lineHeight: 1.7 }}>There is no need to solve everything at once. Choose one manageable next step for today.</p>
        </div>
      </section>

      <section style={{ ...cardStyle, marginTop: 18, display: 'grid', gap: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ width: 42, height: 42, borderRadius: 14, background: paleGreen, color: green, display: 'grid', placeItems: 'center' }}><Sparkles size={20} /></span>
          <div>
            <p className="eyebrow" style={{ marginBottom: 4 }}>Daily affirmation</p>
            <h2 style={{ margin: 0, fontSize: 18, color: '#273a32' }}>“{affirmation}”</h2>
          </div>
        </div>
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <p className="eyebrow" style={{ margin: 0 }}>Personal mood trend</p>
            <span style={{ fontSize: 11, color: muted }}>Last 7 days (from Mood Journal)</span>
          </div>
          {!hasMoodData ? (
            <div style={{ padding: 14, borderRadius: 12, background: '#f8faf6', border: `1px solid ${border}` }}>
              <p style={{ margin: 0, fontSize: 12.5, color: muted, lineHeight: 1.65 }}>
                No mood entries logged in the last 7 days yet. Add an entry in the <Link to="/journal" style={{ color: green, fontWeight: 700 }}>Mood journal</Link> to see your personal trend here.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'end', gap: 10, minHeight: 120, paddingTop: 10 }}>
              {moodSummary.map((item) => (
                <div key={item.key} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                  <div style={{ width: '100%', display: 'flex', justifyContent: 'center', alignItems: 'end', minHeight: 92 }}>
                    <div title={item.average ? `${item.average}/5 mood average (${item.count} entries)` : 'No entries'} style={{ width: '100%', maxWidth: 26, height: `${Math.max(8, (item.average / trendMax) * 80)}px`, background: item.average ? '#7da98a' : '#edf1ee', borderRadius: '8px 8px 0 0' }} />
                  </div>
                  <span style={{ fontSize: 10, color: muted, textTransform: 'uppercase', letterSpacing: '.8px' }}>{item.label}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, paddingTop: 12, borderTop: `1px solid ${border}`, color: muted }}>
          <LockKeyhole size={15} style={{ flexShrink: 0, marginTop: 2 }} />
          <p style={{ margin: 0, fontSize: 11, lineHeight: 1.65 }}>
            Privacy boundary: personal mood entries and confirmed stressor tags remain locally in this browser and are strictly separated from the offline aggregate statistics shown in the <Link to="/research-lab" style={{ color: green, fontWeight: 700 }}>Research Lab</Link>.
          </p>
        </div>
      </section>
    </>
  )
}
