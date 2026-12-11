import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BrainCircuit,
  Cpu,
  Database,
  FlaskConical,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import { getResearchMetrics } from '../api.js'
import { buildConfusionMatrixCells, formatPct } from '../researchHelpers.js'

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

function KpiCard({ label, value, detail }) {
  return (
    <div style={{ ...cardStyle, padding: 18 }}>
      <span style={{ display: 'block', fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em', color: muted }}>
        {label}
      </span>
      <strong style={{ display: 'block', marginTop: 6, fontSize: 28, letterSpacing: '-0.8px', color: '#253c31', fontVariantNumeric: 'tabular-nums' }}>
        {value}
      </strong>
      <span style={{ display: 'block', marginTop: 5, fontSize: 11.5, color: muted, lineHeight: 1.5 }}>{detail}</span>
    </div>
  )
}

function TermWeightColumn({ title, subtitle, terms, barColor, badgeBg, badgeColor }) {
  const maxWeight = Math.max(0.001, ...terms.map((item) => Math.abs(Number(item.weight || 0))))
  return (
    <div style={{ padding: 15, borderRadius: 14, background: '#fafcf9', border: `1px solid ${border}` }}>
      <strong style={{ display: 'block', color: '#273a32', fontSize: 13.5 }}>{title}</strong>
      <p style={{ margin: '3px 0 12px', color: muted, fontSize: 11.5, lineHeight: 1.55 }}>{subtitle}</p>
      {terms.length === 0 ? (
        <p style={{ margin: 0, color: muted, fontSize: 12 }}>No global terms recorded.</p>
      ) : (
        <div style={{ display: 'grid', gap: 9 }}>
          {terms.map((item) => {
            const widthPct = Math.max(10, Math.round((Math.abs(item.weight) / maxWeight) * 100))
            return (
              <div key={`${item.term}-${item.weight}`} style={{ display: 'grid', gap: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12 }}>
                  <code style={{ padding: '2px 7px', borderRadius: 6, background: badgeBg, color: badgeColor, fontWeight: 700, fontSize: 11.5 }}>
                    {item.term}
                  </code>
                  <span style={{ color: '#475c50', fontSize: 11, fontVariantNumeric: 'tabular-nums' }}>
                    {Number(item.weight).toFixed(4)}
                  </span>
                </div>
                <div style={{ height: 7, borderRadius: 999, background: '#eaf0ea', overflow: 'hidden' }}>
                  <div style={{ width: `${widthPct}%`, height: '100%', borderRadius: 999, background: barColor }} />
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default function ResearchLab() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadMetrics = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const payload = await getResearchMetrics()
      setData(payload)
    } catch (err) {
      setError(err.message || 'Unable to load Research Lab metrics.')
      setData(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadMetrics()
  }, [loadMetrics])

  const cmRows = buildConfusionMatrixCells(data?.confusion_matrix)
  const classes = data?.experiment?.classes || []
  const report = data?.performance?.classification_report || {}
  const topTerms = data?.top_terms_per_class || {}
  const arch = data?.model_architecture

  return (
    <>
      <div style={{ marginBottom: 28 }}>
        <p className="eyebrow">MindCare Research Lab</p>
        <h1 style={{ fontSize: 'clamp(32px, 4vw, 46px)', lineHeight: 1.12, letterSpacing: '-1.8px', margin: '0 0 12px', color: '#253c31' }}>
          Model evaluation, feature weights &amp; boundaries.
        </h1>
        <p style={{ color: muted, fontSize: 14, lineHeight: 1.8, maxWidth: 780, margin: 0 }}>
          Live experimental benchmarks loaded directly from MindCare&apos;s saved training artifacts (<code>ml/artifacts/metrics.json</code> and <code>model.joblib</code>).
          No personal user reflections or journal entries are exposed here.
        </p>
      </div>

      {loading && (
        <div style={{ ...cardStyle, textAlign: 'center', padding: 40 }} role="status">
          <FlaskConical size={26} color={green} />
          <p style={{ margin: '10px 0 0', color: muted, fontSize: 13.5 }}>Loading saved ML evaluation metrics and pipeline metadata…</p>
        </div>
      )}

      {!loading && error && (
        <div style={{ ...cardStyle, borderColor: '#ecd4cf', background: '#fff8f6' }} role="alert">
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
            <AlertTriangle size={22} color="#9b3d34" style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ flex: 1 }}>
              <h2 style={{ margin: '0 0 6px', fontSize: 18, color: '#6b2a24' }}>Research metrics unavailable</h2>
              <p style={{ margin: '0 0 14px', color: '#7d443e', fontSize: 13, lineHeight: 1.7 }}>{error}</p>
              <button type="button" className="button button-primary" onClick={loadMetrics}>
                <RefreshCw size={15} /> Retry loading metrics
              </button>
            </div>
          </div>
        </div>
      )}

      {!loading && !error && data && (
        <div style={{ display: 'grid', gap: 18 }}>
          <section style={{ ...cardStyle, background: '#f5faf5', borderColor: '#d7e6d8' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <p className="eyebrow" style={{ margin: '0 0 6px' }}>Research objective</p>
                <h2 style={{ margin: '0 0 8px', fontSize: 20, color: '#253c31' }}>
                  {data.experiment.research_focus}
                </h2>
                <p style={{ margin: 0, color: '#4f6458', fontSize: 13, lineHeight: 1.7, maxWidth: 720 }}>
                  Dataset: <strong>{data.experiment.dataset_citation}</strong> · Split: <code>{data.experiment.split_mode}</code> ({data.experiment.train_file || 'train'} / {data.experiment.test_file || 'test'}).
                </p>
              </div>
              <Link to="/language-checkin" className="button button-primary">
                Test live XAI inference <ArrowRight size={16} />
              </Link>
            </div>
          </section>

          <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 14 }}>
            <KpiCard
              label="Held-out accuracy"
              value={formatPct(data.performance.accuracy)}
              detail={`Evaluated on ${data.experiment.test_samples} held-out test samples`}
            />
            <KpiCard
              label="Macro F1 score"
              value={formatPct(data.performance.macro_f1)}
              detail="Unweighted mean across both dataset classes"
            />
            <KpiCard
              label="Weighted F1 score"
              value={formatPct(data.performance.weighted_f1)}
              detail="Support-weighted F1 on test split"
            />
            <KpiCard
              label="Training corpus size"
              value={String(data.experiment.train_samples ?? '—')}
              detail={`Classes: ${(classes || []).join(' vs ')}`}
            />
          </section>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: 18 }}>
            <section style={cardStyle}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 10 }}>
                <span style={{ width: 38, height: 38, borderRadius: 12, background: paleGreen, color: green, display: 'grid', placeItems: 'center' }}>
                  <BarChart3 size={18} />
                </span>
                <div>
                  <p className="eyebrow" style={{ margin: 0 }}>Held-out confusion matrix</p>
                  <h2 style={{ margin: '2px 0 0', fontSize: 18, color: '#273a32' }}>Actual vs. predicted dataset labels</h2>
                </div>
              </div>
              <p style={{ margin: '0 0 14px', color: muted, fontSize: 12, lineHeight: 1.65 }}>
                Rows show actual dataset labels; columns show LinearSVC predictions on the {data.experiment.test_samples}-sample test split.
              </p>

              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: 8 }} aria-label="Confusion matrix">
                  <thead>
                    <tr>
                      <th style={{ textAlign: 'left', fontSize: 11, color: muted, fontWeight: 700, padding: 6 }}>Actual \ Predicted</th>
                      {(data.confusion_matrix.labels || []).map((label) => (
                        <th key={label} style={{ textAlign: 'center', fontSize: 12, color: '#273a32', fontWeight: 700, padding: 6 }}>
                          <code>{label}</code>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {cmRows.map((row) => (
                      <tr key={row.actualLabel}>
                        <th scope="row" style={{ textAlign: 'left', fontSize: 12, color: '#273a32', fontWeight: 700, padding: 6 }}>
                          <code>{row.actualLabel}</code>
                        </th>
                        {row.cells.map((cell) => (
                          <td
                            key={`${row.actualLabel}-${cell.predictedLabel}`}
                            style={{
                              textAlign: 'center',
                              padding: '14px 10px',
                              borderRadius: 12,
                              border: `1px solid ${cell.isDiagonal ? '#bfd8c3' : '#ebd9c8'}`,
                              background: cell.isDiagonal ? '#edf6ee' : '#fcf4ea',
                            }}
                          >
                            <strong style={{ display: 'block', fontSize: 20, color: cell.isDiagonal ? green : warmAccent, fontVariantNumeric: 'tabular-nums' }}>
                              {cell.count}
                            </strong>
                            <span style={{ fontSize: 11, color: muted }}>
                              {cell.rowPct}% of actual
                            </span>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section style={cardStyle}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 10 }}>
                <span style={{ width: 38, height: 38, borderRadius: 12, background: paleGreen, color: green, display: 'grid', placeItems: 'center' }}>
                  <Database size={18} />
                </span>
                <div>
                  <p className="eyebrow" style={{ margin: 0 }}>Per-class metrics</p>
                  <h2 style={{ margin: '2px 0 0', fontSize: 18, color: '#273a32' }}>Precision, recall &amp; split balance</h2>
                </div>
              </div>

              <div style={{ display: 'grid', gap: 10, marginBottom: 14 }}>
                {classes.map((cls) => {
                  const row = report[cls] || {}
                  return (
                    <div key={cls} style={{ padding: 13, borderRadius: 13, background: '#fafcf9', border: `1px solid ${border}` }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <code style={{ fontWeight: 700, fontSize: 12.5, color: '#253c31' }}>{cls}</code>
                        <span style={{ fontSize: 11, color: muted }}>Support: {row.support ?? '—'} test samples</span>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, fontSize: 12 }}>
                        <div>
                          <span style={{ display: 'block', color: muted, fontSize: 10.5 }}>Precision</span>
                          <strong style={{ color: '#273a32' }}>{formatPct(row.precision)}</strong>
                        </div>
                        <div>
                          <span style={{ display: 'block', color: muted, fontSize: 10.5 }}>Recall</span>
                          <strong style={{ color: '#273a32' }}>{formatPct(row.recall)}</strong>
                        </div>
                        <div>
                          <span style={{ display: 'block', color: muted, fontSize: 10.5 }}>F1-score</span>
                          <strong style={{ color: green }}>{formatPct(row['f1-score'])}</strong>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>

              <div style={{ padding: 12, borderRadius: 12, background: '#f4f7f1', fontSize: 11.5, color: '#53665a', lineHeight: 1.65 }}>
                <strong>Train split:</strong>{' '}
                {Object.entries(data.experiment.class_distribution_train || {}).map(([k, v]) => `${k}: ${v}`).join(' · ')}
                <br />
                <strong>Test split:</strong>{' '}
                {Object.entries(data.experiment.class_distribution_test || {}).map(([k, v]) => `${k}: ${v}`).join(' · ')}
              </div>
            </section>
          </div>

          {arch && (
            <section style={cardStyle}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 12 }}>
                <span style={{ width: 38, height: 38, borderRadius: 12, background: paleGreen, color: green, display: 'grid', placeItems: 'center' }}>
                  <Cpu size={18} />
                </span>
                <div>
                  <p className="eyebrow" style={{ margin: 0 }}>Live serialized pipeline inspection</p>
                  <h2 style={{ margin: '2px 0 0', fontSize: 18, color: '#273a32' }}>Feature engineering &amp; classifier specification</h2>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 12 }}>
                {(arch.vectorizers || []).map((vec) => (
                  <div key={vec.name} style={{ padding: 14, borderRadius: 13, background: '#fafcf9', border: `1px solid ${border}` }}>
                    <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 999, background: paleGreen, color: green, fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase' }}>
                      TF-IDF branch: {vec.name}
                    </span>
                    <ul style={{ margin: '10px 0 0', paddingLeft: 16, fontSize: 12, color: '#4b5f54', lineHeight: 1.7 }}>
                      <li>Analyzer: <code>{vec.analyzer}</code></li>
                      <li>N-gram range: <code>{JSON.stringify(vec.ngram_range)}</code></li>
                      <li>Fitted vocabulary: <strong>{vec.fitted_vocabulary_size?.toLocaleString()}</strong> features</li>
                      <li>Sublinear TF: <code>{String(vec.sublinear_tf)}</code> · min_df: <code>{vec.min_df}</code></li>
                    </ul>
                  </div>
                ))}

                {arch.classifier && (
                  <div style={{ padding: 14, borderRadius: 13, background: '#fafcf9', border: `1px solid ${border}` }}>
                    <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 999, background: '#fbf2e6', color: warmAccent, fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase' }}>
                      Classifier: {arch.classifier.type}
                    </span>
                    <ul style={{ margin: '10px 0 0', paddingLeft: 16, fontSize: 12, color: '#4b5f54', lineHeight: 1.7 }}>
                      <li>Total combined features: <strong>{arch.classifier.total_features?.toLocaleString()}</strong></li>
                      <li>Regularization <code>C={arch.classifier.C}</code> · class_weight: <code>{arch.classifier.class_weight}</code></li>
                      <li>Learned intercept: <code>{arch.classifier.intercept}</code></li>
                      <li>Calibrated probabilities: <strong>{arch.classifier.supports_probabilities ? 'Supported' : 'Not supported (margin score only)'}</strong></li>
                    </ul>
                  </div>
                )}
              </div>
            </section>
          )}

          <section style={cardStyle}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 10 }}>
              <span style={{ width: 38, height: 38, borderRadius: 12, background: paleGreen, color: green, display: 'grid', placeItems: 'center' }}>
                <BrainCircuit size={18} />
              </span>
              <div>
                <p className="eyebrow" style={{ margin: 0 }}>Global linear weights</p>
                <h2 style={{ margin: '2px 0 0', fontSize: 18, color: '#273a32' }}>Highest-magnitude word n-grams in the trained LinearSVC</h2>
              </div>
            </div>
            <p style={{ margin: '0 0 14px', color: muted, fontSize: 12.5, lineHeight: 1.65 }}>
              Extracted directly from the fitted word TF-IDF coefficients in <code>metrics.json</code>. Notice how dataset-specific pronouns and social-media phrasing carry strong weights—highlighting why domain shift must be documented honestly.
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
              <TermWeightColumn
                title='Top global weights for "stress"'
                subtitle="Positive hyperplane weights learned from Dreaddit"
                terms={topTerms.stress || []}
                barColor="#c9853b"
                badgeBg="#fbf2e6"
                badgeColor={warmAccent}
              />
              <TermWeightColumn
                title='Top global weights for "non_stress"'
                subtitle="Negative hyperplane weights (shown by magnitude)"
                terms={topTerms.non_stress || []}
                barColor="#4e8a6b"
                badgeBg="#edf5ee"
                badgeColor={green}
              />
            </div>
          </section>

          <section style={{ ...cardStyle, background: '#f8faf6' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: green, marginBottom: 8 }}>
              <ShieldCheck size={18} />
              <h2 style={{ margin: 0, fontSize: 16 }}>Documented limitations &amp; ethical scope</h2>
            </div>
            <ul style={{ margin: '0 0 12px', paddingLeft: 18, color: '#53665a', fontSize: 12.5, lineHeight: 1.75 }}>
              {(data.limitations || []).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <p style={{ margin: 0, fontSize: 11.5, color: muted }}>
              {data.disclaimer} · Artifact timestamp: <code>{data.experiment.trained_at_utc || 'unknown'}</code>
            </p>
          </section>
        </div>
      )}
    </>
  )
}
