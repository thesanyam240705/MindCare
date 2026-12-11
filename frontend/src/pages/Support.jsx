import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import {
  Check,
  ClipboardCopy,
  Compass,
  ExternalLink,
  HeartHandshake,
  LockKeyhole,
  MapPin,
  MessageCircleHeart,
  Phone,
  Search,
  ShieldCheck,
  Stethoscope,
  UserCheck,
} from 'lucide-react'
import { findNearbyCare, getCareGuidance } from '../api.js'

const green = '#2e6e56'
const paleGreen = '#e8f1e8'
const muted = '#718075'
const border = '#e1e8df'
const cardStyle = {
  background: '#fff',
  border: `1px solid ${border}`,
  borderRadius: 18,
  padding: 22,
  boxShadow: '0 12px 35px #293e3208',
}

const CONCERN_OPTIONS = [
  { key: 'overwhelm', label: 'Stress & overwhelm' },
  { key: 'focus_workload', label: 'Workload, burnout & focus' },
  { key: 'sleep_rest', label: 'Sleep difficulties & fatigue' },
  { key: 'anxiety', label: 'Persistent worry or panic' },
  { key: 'mood_energy', label: 'Persistent low mood' },
  { key: 'connection', label: 'Feeling disconnected' },
]

const CARE_FILTERS = [
  { key: 'all', label: 'All care' },
  { key: 'psychiatrist', label: 'Psychiatrists' },
  { key: 'psychologist', label: 'Psychologists & counselors' },
]

const DURATIONS = ['A few days', '1–2 weeks', '2+ weeks', '1+ month']

function PageHeading({ eyebrow, title, description }) {
  return (
    <div style={{ marginBottom: 28 }}>
      <p className="eyebrow">{eyebrow}</p>
      <h1 style={{ fontSize: 'clamp(32px, 4vw, 46px)', lineHeight: 1.12, letterSpacing: '-1.8px', margin: '0 0 12px', color: '#253c31' }}>
        {title}
      </h1>
      <p style={{ color: muted, fontSize: 14, lineHeight: 1.8, maxWidth: 700, margin: 0 }}>{description}</p>
    </div>
  )
}

function SupportCard({ icon: Icon, title, description, children, emphasized = false }) {
  return (
    <section style={{ ...cardStyle, ...(emphasized ? { borderColor: '#d9e7d9', background: '#f7faf5' } : {}) }}>
      <div style={{ display: 'flex', gap: 13, alignItems: 'flex-start' }}>
        <span style={{ width: 44, height: 44, flexShrink: 0, borderRadius: 14, background: paleGreen, color: green, display: 'grid', placeItems: 'center' }}>
          <Icon size={22} />
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 style={{ margin: '1px 0 8px', color: '#273a32', fontSize: 18 }}>{title}</h2>
          <p style={{ margin: 0, color: muted, fontSize: 13, lineHeight: 1.8 }}>{description}</p>
          {children}
        </div>
      </div>
    </section>
  )
}

export default function Support() {
  const location = useLocation()
  const initialConcerns = useMemo(() => {
    const incoming = location.state?.concerns
    if (Array.isArray(incoming) && incoming.length > 0) {
      const validKeys = new Set(CONCERN_OPTIONS.map((item) => item.key))
      const filtered = incoming.filter((key) => validKeys.has(key))
      if (filtered.length > 0) return filtered
    }
    return ['overwhelm', 'sleep_rest']
  }, [location.state])

  const [selectedConcerns, setSelectedConcerns] = useState(initialConcerns)
  const [guidance, setGuidance] = useState(null)
  const [guidanceError, setGuidanceError] = useState('')

  const [cityQuery, setCityQuery] = useState('')
  const [careType, setCareType] = useState('all')
  const [nearbyResult, setNearbyResult] = useState(null)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState('')
  const [locating, setLocating] = useState(false)

  const [duration, setDuration] = useState('2+ weeks')
  const [prepNote, setPrepNote] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    setSelectedConcerns(initialConcerns)
  }, [initialConcerns])

  useEffect(() => {
    let active = true
    async function loadGuidance() {
      setGuidanceError('')
      try {
        const data = await getCareGuidance(selectedConcerns)
        if (active) setGuidance(data)
      } catch (err) {
        if (active) setGuidanceError(err.message)
      }
    }
    loadGuidance()
    return () => {
      active = false
    }
  }, [selectedConcerns])

  function toggleConcern(key) {
    setSelectedConcerns((prev) => {
      if (prev.includes(key)) {
        return prev.length > 1 ? prev.filter((item) => item !== key) : prev
      }
      return [...prev, key]
    })
  }

  async function runCareSearch({ queryOverride, lat, lon, nextCareType } = {}) {
    const activeCareType = nextCareType ?? careType
    const activeQuery = (queryOverride ?? cityQuery).trim()
    if (!activeQuery && (lat === undefined || lon === undefined)) {
      setSearchError('Enter a city, area, or pin code—or tap "Use my current location".')
      return
    }
    setSearching(true)
    setSearchError('')
    try {
      const data = await findNearbyCare({
        query: activeQuery || undefined,
        lat,
        lon,
        care_type: activeCareType,
        concerns: selectedConcerns,
      })
      setNearbyResult(data)
    } catch (err) {
      setSearchError(err.message)
    } finally {
      setSearching(false)
    }
  }

  function handleUseCurrentLocation() {
    if (!navigator.geolocation) {
      setSearchError('Location access is not supported in this browser. Enter your city or pin code instead.')
      return
    }
    setLocating(true)
    setSearchError('')
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false)
        runCareSearch({
          queryOverride: '',
          lat: position.coords.latitude,
          lon: position.coords.longitude,
        })
      },
      () => {
        setLocating(false)
        setSearchError('Could not access current location. Enter a city, area, or pin code instead.')
      },
      { enableHighAccuracy: false, timeout: 8000 }
    )
  }

  const visitSummaryText = useMemo(() => {
    const concernLabels = CONCERN_OPTIONS
      .filter((item) => selectedConcerns.includes(item.key))
      .map((item) => item.label)
      .join(', ')
    const questions = (guidance?.visit_questions || []).map((q, idx) => `${idx + 1}. ${q}`).join('\n')
    const notesLine = prepNote.trim() ? `\nPersonal notes:\n${prepNote.trim()}\n` : ''
    return (
      `MindCare First-Visit Prep Summary (Self-reported reflection, not a diagnosis)\n` +
      `Main areas on my mind: ${concernLabels}\n` +
      `How long I have noticed this: ${duration}\n` +
      notesLine +
      (questions ? `\nQuestions for the doctor / counselor:\n${questions}` : '')
    )
  }, [selectedConcerns, duration, prepNote, guidance])

  async function handleCopySummary() {
    try {
      await navigator.clipboard.writeText(visitSummaryText)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      setCopied(false)
    }
  }

  return (
    <>
      <PageHeading
        eyebrow="Care & support"
        title="Connect with the right human support."
        description="Explore which mental-health specialist fits what you have been experiencing, search nearby psychiatrists and clinics without saving your location, or reach free 24/7 support."
      />

      <div style={{ display: 'grid', gap: 18 }}>
        {/* Urgent Support Card */}
        <SupportCard
          icon={ShieldCheck}
          title="Urgent support in India (Available 24/7)"
          description="If you are in immediate danger or may act on thoughts of harming yourself, do not wait for a clinic appointment—seek urgent in-person or helpline support right away."
          emphasized
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, marginTop: 14 }}>
            <a
              href="tel:112"
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 14px', borderRadius: 12, background: '#fff', border: `1px solid ${border}`, textDecoration: 'none', color: '#273a32' }}
            >
              <div>
                <strong style={{ display: 'block', fontSize: 13 }}>Emergency response</strong>
                <span style={{ color: muted, fontSize: 11 }}>Immediate danger</span>
              </div>
              <span style={{ color: green, fontWeight: 800, fontSize: 17 }}>112</span>
            </a>
            <a
              href="tel:14416"
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 14px', borderRadius: 12, background: '#fff', border: `1px solid ${border}`, textDecoration: 'none', color: '#273a32' }}
            >
              <div>
                <strong style={{ display: 'block', fontSize: 13 }}>Tele-MANAS Helpline</strong>
                <span style={{ color: muted, fontSize: 11 }}>Free Govt of India support</span>
              </div>
              <span style={{ color: green, fontWeight: 800, fontSize: 17 }}>14416</span>
            </a>
          </div>
        </SupportCard>

        {/* Theme-to-Specialist Matcher */}
        <SupportCard
          icon={Stethoscope}
          title="Who should I consider seeing?"
          description="Select the experiences closest to what you are dealing with. MindCare suggests which professional roles typically help—this is care navigation, not a diagnosis."
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14, marginBottom: 16 }}>
            {CONCERN_OPTIONS.map((item) => {
              const active = selectedConcerns.includes(item.key)
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => toggleConcern(item.key)}
                  aria-pressed={active}
                  style={{
                    border: `1px solid ${active ? '#68a27a' : border}`,
                    background: active ? '#f0f7ef' : '#fff',
                    color: active ? green : muted,
                    borderRadius: 999,
                    padding: '8px 13px',
                    fontSize: 12,
                    fontWeight: active ? 700 : 500,
                  }}
                >
                  {active ? '✓ ' : ''}{item.label}
                </button>
              )
            })}
          </div>

          {guidanceError && <p role="alert" style={{ color: '#9b3d34', fontSize: 12 }}>{guidanceError}</p>}

          {guidance?.recommended_roles && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 11 }}>
              {guidance.recommended_roles.map((role, index) => (
                <div
                  key={role.key}
                  style={{
                    padding: 15,
                    borderRadius: 14,
                    background: index === 0 ? '#f4f8f3' : '#fcfdfb',
                    border: `1px solid ${index === 0 ? '#cfe2cf' : border}`,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <strong style={{ color: '#273a32', fontSize: 14 }}>{role.title}</strong>
                    {index === 0 && (
                      <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 999, background: paleGreen, color: green }}>
                        Good starting point
                      </span>
                    )}
                  </div>
                  <p style={{ margin: '0 0 6px', fontSize: 11, color: green, fontWeight: 600 }}>{role.credential}</p>
                  <p style={{ margin: '0 0 6px', fontSize: 12, color: '#475c50', lineHeight: 1.6 }}>
                    <strong>Best for:</strong> {role.best_for}
                  </p>
                  <p style={{ margin: 0, fontSize: 11.5, color: muted, lineHeight: 1.6 }}>{role.what_they_do}</p>
                </div>
              ))}
            </div>
          )}
        </SupportCard>

        {/* Privacy-First Nearby Psychiatrist & Clinic Finder */}
        <SupportCard
          icon={MapPin}
          title="Find nearby psychiatrists, psychologists & clinics"
          description="Search by city, neighborhood, or pin code (or opt into browser location) to see nearby mental-health facilities and quick map searches."
        >
          <form
            onSubmit={(event) => {
              event.preventDefault()
              runCareSearch()
            }}
            style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 14 }}
          >
            <input
              type="text"
              value={cityQuery}
              onChange={(event) => {
                setCityQuery(event.target.value)
                setSearchError('')
              }}
              placeholder="Enter city, area, or pin code (e.g., Bengaluru, Delhi 110001)"
              style={{
                flex: '1 1 260px',
                padding: '11px 14px',
                borderRadius: 12,
                border: `1px solid ${border}`,
                fontSize: 13,
                outlineColor: green,
              }}
            />
            <button type="submit" className="button button-primary" disabled={searching || locating} style={{ minHeight: 42 }}>
              <Search size={15} /> {searching ? 'Searching…' : 'Search nearby'}
            </button>
            <button
              type="button"
              className="button button-quiet"
              onClick={handleUseCurrentLocation}
              disabled={searching || locating}
              style={{ minHeight: 42 }}
            >
              <Compass size={15} /> {locating ? 'Locating…' : 'Use my current location'}
            </button>
          </form>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
            {CARE_FILTERS.map((filter) => {
              const active = careType === filter.key
              return (
                <button
                  key={filter.key}
                  type="button"
                  onClick={() => {
                    setCareType(filter.key)
                    if (nearbyResult && (cityQuery.trim() || nearbyResult.location?.lat !== null)) {
                      runCareSearch({
                        queryOverride: cityQuery,
                        lat: cityQuery.trim() ? undefined : nearbyResult.location?.lat ?? undefined,
                        lon: cityQuery.trim() ? undefined : nearbyResult.location?.lon ?? undefined,
                        nextCareType: filter.key,
                      })
                    }
                  }}
                  style={{
                    border: `1px solid ${active ? '#68a27a' : border}`,
                    background: active ? '#f0f7ef' : '#fff',
                    color: active ? green : muted,
                    borderRadius: 999,
                    padding: '6px 11px',
                    fontSize: 11.5,
                    fontWeight: active ? 700 : 500,
                  }}
                >
                  {filter.label}
                </button>
              )
            })}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 10, color: muted, fontSize: 11 }}>
            <LockKeyhole size={13} />
            <span>Your city or coordinates are used only for this lookup and are not stored or logged.</span>
          </div>

          {searchError && (
            <p role="alert" style={{ margin: '12px 0 0', padding: 11, borderRadius: 10, background: '#fff2f0', color: '#9b3d34', fontSize: 12 }}>
              {searchError}
            </p>
          )}

          {nearbyResult && (
            <div style={{ marginTop: 18, display: 'grid', gap: 14 }}>
              <div style={{ padding: 12, borderRadius: 12, background: '#f5f8f4', border: `1px solid ${border}`, fontSize: 12, color: '#395244' }}>
                Showing care options near <strong>{nearbyResult.location?.label}</strong>
                {nearbyResult.places?.length > 0
                  ? ` · Found ${nearbyResult.places.length} listed facilities within ${nearbyResult.location.radius_km} km`
                  : ' · Use the verified Google Maps searches below if local OpenStreetMap clinic tags are limited in this area.'}
              </div>

              {nearbyResult.places?.length > 0 && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 12 }}>
                  {nearbyResult.places.map((place) => (
                    <article key={place.id} style={{ padding: 15, borderRadius: 14, border: `1px solid ${border}`, background: '#fcfdfb', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10 }}>
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 6 }}>
                          <span style={{ fontSize: 10.5, fontWeight: 700, padding: '3px 8px', borderRadius: 999, background: place.is_mental_health_specific ? paleGreen : '#eff3ef', color: place.is_mental_health_specific ? green : '#5b6f63' }}>
                            {place.category}
                          </span>
                          <span style={{ fontSize: 11, fontWeight: 700, color: muted, whiteSpace: 'nowrap' }}>
                            {place.distance_km} km
                          </span>
                        </div>
                        <strong style={{ display: 'block', fontSize: 14, color: '#273a32', marginBottom: 4 }}>{place.name}</strong>
                        {place.address && <p style={{ margin: '0 0 4px', fontSize: 12, color: muted, lineHeight: 1.5 }}>{place.address}</p>}
                        {place.opening_hours && <p style={{ margin: 0, fontSize: 11, color: '#586c60' }}>Hours: {place.opening_hours}</p>}
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 8, borderTop: `1px solid ${border}` }}>
                        {place.phone && (
                          <a
                            href={`tel:${place.phone}`}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '6px 10px', borderRadius: 999, background: paleGreen, color: green, fontSize: 11.5, fontWeight: 700, textDecoration: 'none' }}
                          >
                            <Phone size={12} /> Call
                          </a>
                        )}
                        <a
                          href={place.directions_url}
                          target="_blank"
                          rel="noreferrer"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '6px 10px', borderRadius: 999, background: '#f1f5ef', color: '#385244', fontSize: 11.5, fontWeight: 700, textDecoration: 'none' }}
                        >
                          Directions <ExternalLink size={12} />
                        </a>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              <div>
                <strong style={{ display: 'block', fontSize: 12.5, color: '#273a32', marginBottom: 8 }}>
                  Direct map searches by specialty
                </strong>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {nearbyResult.external_search_links?.map((link) => (
                    <a
                      key={link.title}
                      href={link.url}
                      target="_blank"
                      rel="noreferrer"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 12px', borderRadius: 10, border: `1px solid ${border}`, background: '#fff', color: green, fontSize: 12, fontWeight: 700, textDecoration: 'none' }}
                    >
                      {link.title} <ExternalLink size={13} />
                    </a>
                  ))}
                </div>
              </div>
            </div>
          )}
        </SupportCard>

        {/* Affordable & Public Care Pathways */}
        <SupportCard
          icon={HeartHandshake}
          title="Free & affordable care pathways (India)"
          description="You do not have to pay high private consultation fees to speak with a qualified psychiatrist or counselor."
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 11, marginTop: 14 }}>
            {(guidance?.public_pathways || []).map((pathway) => (
              <div key={pathway.title} style={{ padding: 14, borderRadius: 13, border: `1px solid ${border}`, background: '#fcfdfb', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10 }}>
                <div>
                  <span style={{ display: 'inline-block', fontSize: 10.5, fontWeight: 700, color: green, background: paleGreen, padding: '2px 8px', borderRadius: 999, marginBottom: 6 }}>
                    {pathway.cost}
                  </span>
                  <strong style={{ display: 'block', fontSize: 13.5, color: '#273a32', marginBottom: 4 }}>{pathway.title}</strong>
                  <p style={{ margin: 0, fontSize: 12, color: muted, lineHeight: 1.6 }}>{pathway.description}</p>
                </div>
                <a
                  href={pathway.url}
                  target={pathway.url.startsWith('http') ? '_blank' : undefined}
                  rel={pathway.url.startsWith('http') ? 'noreferrer' : undefined}
                  style={{ color: green, fontSize: 12, fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 5 }}
                >
                  {pathway.action_label} <ExternalLink size={12} />
                </a>
              </div>
            ))}
          </div>
        </SupportCard>

        {/* Client-side First-Visit Prep Sheet */}
        <SupportCard
          icon={UserCheck}
          title="Prepare for your first appointment"
          description="Build a short private summary to bring to a psychiatrist, clinical psychologist, or campus counselor. Everything stays in your browser."
        >
          <div style={{ display: 'grid', gap: 12, marginTop: 14 }}>
            <div>
              <span style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#273a32', marginBottom: 8 }}>
                How long have you noticed these patterns?
              </span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {DURATIONS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setDuration(item)}
                    style={{
                      border: `1px solid ${duration === item ? '#68a27a' : border}`,
                      background: duration === item ? '#f0f7ef' : '#fff',
                      color: duration === item ? green : muted,
                      borderRadius: 999,
                      padding: '6px 12px',
                      fontSize: 12,
                      fontWeight: duration === item ? 700 : 500,
                    }}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="visit-prep-note" style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#273a32', marginBottom: 6 }}>
                Anything specific you want to remember to mention (optional)
              </label>
              <textarea
                id="visit-prep-note"
                rows={3}
                value={prepNote}
                onChange={(event) => setPrepNote(event.target.value)}
                placeholder="For example: Sleeping around 4-5 hours before exams, struggling to start assignments, headaches..."
                style={{ width: '100%', boxSizing: 'border-box', borderRadius: 12, border: `1px solid ${border}`, padding: 12, font: 'inherit', fontSize: 13, lineHeight: 1.6, outlineColor: green }}
              />
            </div>

            {guidance?.visit_questions?.length > 0 && (
              <div style={{ padding: 14, borderRadius: 13, background: '#f6f9f5', border: `1px solid ${border}` }}>
                <strong style={{ display: 'block', fontSize: 12.5, color: '#273a32', marginBottom: 6 }}>
                  Helpful questions you can ask at your visit
                </strong>
                <ul style={{ margin: 0, paddingLeft: 18, color: '#516459', fontSize: 12, lineHeight: 1.7 }}>
                  {guidance.visit_questions.map((question) => (
                    <li key={question}>{question}</li>
                  ))}
                </ul>
              </div>
            )}

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <span style={{ fontSize: 11.5, color: muted }}>
                Includes your selected concerns, duration, notes, and tailored doctor questions.
              </span>
              <button type="button" className="button button-primary" onClick={handleCopySummary}>
                {copied ? <><Check size={15} /> Copied summary</> : <><ClipboardCopy size={15} /> Copy visit summary</>}
              </button>
            </div>
          </div>
        </SupportCard>

        <SupportCard
          icon={MessageCircleHeart}
          title="Start with someone you trust"
          description="If booking a professional appointment feels overwhelming right now, telling a friend, family member, mentor, or university wellbeing coordinator can help you take the first step together."
        />
      </div>
    </>
  )
}
