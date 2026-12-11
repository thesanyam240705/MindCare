import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  analyzeLanguageSignal,
  fetchStressorSuggestions,
  LanguageSignalResult,
  LanguageSuggestion,
  ModelExplanation,
  WordContribution,
} from '../config/api';
import { saveReflectionInsight } from '../storage/mindcareStorage';
import { PageHeading } from '../components/MindCareUI';
import { colors, sharedStyles } from '../theme/mindcareTheme';

const SAMPLE_REFLECTIONS = [
  {
    label: 'Academic & sleep strain',
    text: 'I feel completely overwhelmed by my assignment deadlines and final exams, I am sleeping less than usual, and I am struggling to concentrate because I am so stressed.',
  },
  {
    label: 'Steady routine example',
    text: 'Finished my lab report earlier today, met a classmate for coffee after lecture, and planned a quiet evening to read before bed.',
  },
];

const MAX_TEXT_BYTES = 16 * 1024;
const WARM_ACCENT = '#9a6220';
const WARM_BG = '#fbf4ea';

function utf8ByteLength(value: string): number {
  let bytes = 0;
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff) {
      bytes += 4;
      i += 1;
    } else bytes += 3;
  }
  return bytes;
}

function ContributionGroup({
  title,
  subtitle,
  items,
  maxAbs,
  barColor,
  badgeBg,
  badgeColor,
  emptyText,
}: {
  title: string;
  subtitle: string;
  items: WordContribution[];
  maxAbs: number;
  barColor: string;
  badgeBg: string;
  badgeColor: string;
  emptyText: string;
}) {
  return (
    <View style={styles.contribBox}>
      <Text style={styles.contribTitle}>{title}</Text>
      <Text style={styles.contribSub}>{subtitle}</Text>
      {items.length === 0 ? (
        <Text style={styles.emptyItalic}>{emptyText}</Text>
      ) : (
        <View style={{ gap: 10 }}>
          {items.map((item) => {
            const widthPct = Math.max(8, Math.round((Math.abs(item.contribution) / maxAbs) * 100));
            return (
              <View key={`${item.term}-${item.contribution}`} style={{ gap: 4 }}>
                <View style={styles.contribHeaderRow}>
                  <View style={[styles.termBadge, { backgroundColor: badgeBg }]}>
                    <Text style={[styles.termBadgeText, { color: badgeColor }]}>{item.term}</Text>
                  </View>
                  <Text style={styles.contribValue}>
                    {item.contribution >= 0
                      ? `+${item.contribution.toFixed(4)}`
                      : item.contribution.toFixed(4)}
                  </Text>
                </View>
                <View style={styles.barTrack}>
                  <View style={[styles.barFill, { width: `${widthPct}%`, backgroundColor: barColor }]} />
                </View>
                <Text style={styles.contribMeta}>
                  TF-IDF {item.tfidf.toFixed(3)} × weight{' '}
                  {item.weight >= 0 ? `+${item.weight.toFixed(3)}` : item.weight.toFixed(3)}
                </Text>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

function ExplainabilityCard({ explanation }: { explanation?: ModelExplanation }) {
  if (!explanation) return null;

  if (!explanation.supported) {
    return (
      <View style={sharedStyles.card}>
        <Text style={sharedStyles.eyebrow}>Model explainability</Text>
        <Text style={styles.cardHeading}>Attribution unavailable</Text>
        <Text style={styles.bodyCopy}>{explanation.summary}</Text>
      </View>
    );
  }

  const posItems = explanation.positive_word_contributions || [];
  const negItems = explanation.negative_word_contributions || [];
  const maxAbs = Math.max(
    0.0001,
    ...posItems.map((i) => Math.abs(i.contribution)),
    ...negItems.map((i) => Math.abs(i.contribution))
  );
  const posClass = explanation.class_orientation?.positive_class || 'stress';
  const negClass = explanation.class_orientation?.negative_class || 'non_stress';
  const decisionScore = explanation.decision_score ?? 0;
  const wordSub = explanation.word_subtotal ?? 0;
  const charSub = explanation.char_subtotal ?? 0;
  const intercept = explanation.intercept ?? 0;
  const charPlusBias = charSub + intercept;

  return (
    <View style={sharedStyles.card}>
      <View style={styles.badgeRow}>
        <Text style={[sharedStyles.eyebrow, { marginBottom: 0 }]}>Model-derived attribution</Text>
        <View style={styles.infoPill}>
          <Text style={styles.infoPillText}>ML attribution · Not clinical</Text>
        </View>
      </View>
      <Text style={styles.cardHeading}>How the trained LinearSVC scored this text</Text>
      <Text style={[styles.bodyCopy, { marginBottom: 12 }]}>{explanation.summary}</Text>

      <View style={styles.metricGrid}>
        <View style={styles.metricTile}>
          <Text style={styles.metricLabel}>Dataset class</Text>
          <Text style={styles.metricVal}>{explanation.predicted_class || '—'}</Text>
        </View>
        <View style={styles.metricTile}>
          <Text style={styles.metricLabel}>Decision score</Text>
          <Text style={[styles.metricVal, { color: decisionScore >= 0 ? WARM_ACCENT : colors.green }]}>
            {decisionScore >= 0 ? `+${decisionScore.toFixed(4)}` : decisionScore.toFixed(4)}
          </Text>
        </View>
        <View style={styles.metricTile}>
          <Text style={styles.metricLabel}>Word n-gram sum</Text>
          <Text style={styles.metricVal}>
            {wordSub >= 0 ? `+${wordSub.toFixed(4)}` : wordSub.toFixed(4)}
          </Text>
          <Text style={styles.metricHint}>{explanation.active_word_features ?? 0} matched terms</Text>
        </View>
        <View style={styles.metricTile}>
          <Text style={styles.metricLabel}>Char + bias</Text>
          <Text style={styles.metricVal}>
            {charPlusBias >= 0 ? `+${charPlusBias.toFixed(4)}` : charPlusBias.toFixed(4)}
          </Text>
          <Text style={styles.metricHint}>
            char {charSub >= 0 ? `+${charSub.toFixed(3)}` : charSub.toFixed(3)} · bias {intercept.toFixed(3)}
          </Text>
        </View>
      </View>

      <View style={{ gap: 12, marginTop: 12 }}>
        <ContributionGroup
          title={`Pushing toward "${posClass}" (+)`}
          subtitle="Active word/bigram TF-IDF features with positive classifier weights"
          items={posItems}
          maxAbs={maxAbs}
          barColor="#c9853b"
          badgeBg={WARM_BG}
          badgeColor={WARM_ACCENT}
          emptyText={`No active word n-grams pushed toward "${posClass}".`}
        />
        <ContributionGroup
          title={`Pushing toward "${negClass}" (-)`}
          subtitle="Active word/bigram TF-IDF features with negative classifier weights"
          items={negItems}
          maxAbs={maxAbs}
          barColor="#4e8a6b"
          badgeBg={colors.paleGreen}
          badgeColor={colors.green}
          emptyText={`No active word n-grams pushed toward "${negClass}".`}
        />
      </View>

      <View style={sharedStyles.noticeBox}>
        <Ionicons name="information-circle-outline" size={16} color={colors.green} />
        <Text style={sharedStyles.noticeText}>
          {explanation.probability_note ||
            'Exact additive math: Word sum + Character subword sum + Intercept = LinearSVC decision score.'}{' '}
          Character subwords ({explanation.active_char_features ?? 0} active) contributed{' '}
          {charSub >= 0 ? `+${charSub.toFixed(4)}` : charSub.toFixed(4)}.
        </Text>
      </View>
    </View>
  );
}

export default function LanguageSignalScreen({
  onOpenResearchLab,
  onOpenSupport,
  onOpenCareFinder,
  onNavigateTab,
  onInsightsSaved,
}: {
  onOpenResearchLab: () => void;
  onOpenSupport: () => void;
  onOpenCareFinder: (concerns: string[]) => void;
  onNavigateTab: (tab: 'Journal' | 'Planner' | 'Toolkit') => void;
  onInsightsSaved: () => void;
}) {
  const [reflection, setReflection] = useState('');
  const [consent, setConsent] = useState(false);
  const [result, setResult] = useState<LanguageSignalResult | null>(null);
  const [confirmedKeys, setConfirmedKeys] = useState<string[]>([]);
  const [activeSuggestions, setActiveSuggestions] = useState<LanguageSuggestion[]>([]);
  const [updatingSuggestions, setUpdatingSuggestions] = useState(false);
  const [suggestionError, setSuggestionError] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const byteLength = useMemo(() => utf8ByteLength(reflection), [reflection]);

  async function handleAnalyze() {
    const trimmed = reflection.trim();
    if (!consent || !trimmed || byteLength > MAX_TEXT_BYTES || loading) return;
    setLoading(true);
    setError('');
    setSavedNotice(false);
    setSuggestionError('');
    try {
      const res = await analyzeLanguageSignal(trimmed, true);
      if (!res.model_ready) {
        setError(
          res.error ||
            'The trained model artifact (ml/artifacts/model.joblib) is not installed on the backend.'
        );
        return;
      }
      setResult(res);
      const detected = (res.stressor_themes || []).filter((t) => t.detected).map((t) => t.key);
      setConfirmedKeys(detected);
      setActiveSuggestions(res.suggestions || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete language analysis.');
    } finally {
      setLoading(false);
    }
  }

  function reset() {
    setReflection('');
    setConsent(false);
    setResult(null);
    setConfirmedKeys([]);
    setActiveSuggestions([]);
    setError('');
    setSuggestionError('');
    setSavedNotice(false);
  }

  async function toggleTheme(themeKey: string) {
    if (!result) return;
    const nextKeys = confirmedKeys.includes(themeKey)
      ? confirmedKeys.filter((k) => k !== themeKey)
      : [...confirmedKeys, themeKey];
    setConfirmedKeys(nextKeys);
    setSavedNotice(false);
    setSuggestionError('');
    setUpdatingSuggestions(true);
    try {
      const updated = await fetchStressorSuggestions(nextKeys, result.signal?.key);
      setActiveSuggestions(updated.suggestions);
    } catch (err) {
      setSuggestionError(err instanceof Error ? err.message : 'Could not update suggestions.');
    } finally {
      setUpdatingSuggestions(false);
    }
  }

  const stressorThemes = result?.stressor_themes || [];
  const confirmedThemeObjects = stressorThemes.filter((t) => confirmedKeys.includes(t.key));
  const careConcerns = useMemo(() => {
    const mapped = confirmedThemeObjects.map((t) => t.care_concern_key).filter(Boolean);
    if (mapped.length > 0) return Array.from(new Set(mapped));
    return (result?.themes || []).map((t) => t.key);
  }, [confirmedThemeObjects, result?.themes]);

  async function handleSaveSummary() {
    if (!result?.signal) return;
    await saveReflectionInsight({
      signalKey: result.signal.key,
      signalTitle: result.signal.title,
      predictedClass: result.model_explanation?.predicted_class || result.signal.key,
      decisionScore: result.model_explanation?.decision_score ?? null,
      confirmedThemes: confirmedThemeObjects.map((t) => ({
        key: t.key,
        title: t.title,
        detected: t.detected,
      })),
      topTerms: (result.model_explanation?.positive_word_contributions || [])
        .slice(0, 4)
        .map((i) => i.term),
      suggestions: activeSuggestions.slice(0, 3),
    });
    setSavedNotice(true);
    onInsightsSaved();
  }

  function handleRoute(route: string) {
    if (route === '/support') onOpenCareFinder(careConcerns);
    else if (route === '/planner') onNavigateTab('Planner');
    else if (route === '/toolkit') onNavigateTab('Toolkit');
    else if (route === '/journal') onNavigateTab('Journal');
  }

  const isStress = result?.signal?.key === 'stress_related';
  const isFollowUp = result?.signal?.key === 'supportive_follow_up';

  return (
    <ScrollView
      style={sharedStyles.screenContainer}
      contentContainerStyle={sharedStyles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <PageHeading
        eyebrow="Explainable AI check-in"
        title="Understand what the model sees in your words."
        description="Inspect how MindCare's offline TF-IDF + LinearSVC model scores text patterns, which terms contributed, and confirm student stressor themes."
      />

      {!result ? (
        <View style={sharedStyles.card}>
          <View style={styles.sampleWrap}>
            {SAMPLE_REFLECTIONS.map((sample) => (
              <TouchableOpacity
                key={sample.label}
                style={styles.sampleChip}
                onPress={() => {
                  setReflection(sample.text);
                  setError('');
                }}
              >
                <Text style={styles.sampleChipText}>Try: {sample.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>Your reflection</Text>
          <TextInput
            value={reflection}
            onChangeText={(val) => {
              setReflection(val);
              setError('');
            }}
            placeholder="For example: I feel overwhelmed by assignment deadlines and final exams..."
            placeholderTextColor={colors.subtle}
            multiline
            textAlignVertical="top"
            style={styles.textarea}
          />
          <View style={styles.byteRow}>
            <Text style={styles.helperText}>Processed locally in Flask; never sent externally.</Text>
            <Text style={styles.helperText}>
              {byteLength.toLocaleString()} / {MAX_TEXT_BYTES.toLocaleString()} B
            </Text>
          </View>

          <View style={styles.consentBox}>
            <Switch
              value={consent}
              onValueChange={setConsent}
              trackColor={{ false: colors.border, true: colors.selectedBorder }}
              thumbColor={consent ? colors.green : '#fff'}
            />
            <Text style={styles.consentText}>
              I agree to send this reflection to the local MindCare Flask API for optional,
              non-diagnostic language analysis and feature attribution. Text is not saved by the server.
            </Text>
          </View>

          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
              <TouchableOpacity style={{ marginTop: 8 }} onPress={onOpenSupport}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.green }}>
                  Check or update Flask Server URL in Support →
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}

          <TouchableOpacity
            style={[
              sharedStyles.primaryButton,
              (!consent || !reflection.trim() || byteLength > MAX_TEXT_BYTES || loading) &&
                sharedStyles.primaryButtonDisabled,
              { marginTop: 14 },
            ]}
            disabled={!consent || !reflection.trim() || byteLength > MAX_TEXT_BYTES || loading}
            onPress={handleAnalyze}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Text style={sharedStyles.primaryButtonText}>Analyse my reflection</Text>
                <Ionicons name="arrow-forward" size={16} color="#fff" />
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.labLinkRow} onPress={onOpenResearchLab}>
            <Ionicons name="flask-outline" size={15} color={colors.green} />
            <Text style={styles.labLinkText}>Inspect Dreaddit model metrics in Research Lab</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={{ gap: 14 }}>
          <View style={sharedStyles.card}>
            <View style={styles.badgeRow}>
              <Text style={[sharedStyles.eyebrow, { marginBottom: 0 }]}>Language signal</Text>
              <TouchableOpacity style={styles.infoPill} onPress={onOpenResearchLab}>
                <Text style={styles.infoPillText}>Research Lab</Text>
              </TouchableOpacity>
            </View>

            <View
              style={[
                styles.signalBanner,
                {
                  backgroundColor: isFollowUp
                    ? '#fbf1e9'
                    : isStress
                      ? WARM_BG
                      : colors.selectedBg,
                },
              ]}
            >
              <Text
                style={[
                  styles.signalHeadline,
                  { color: isFollowUp ? '#8a5b38' : isStress ? WARM_ACCENT : colors.green },
                ]}
              >
                {result.signal?.title}
              </Text>
              {result.model_explanation?.predicted_class ? (
                <Text style={styles.datasetBadge}>
                  Dataset class: {result.model_explanation.predicted_class}
                </Text>
              ) : null}
              <Text style={styles.bodyCopy}>{result.signal?.description}</Text>
              {result.signal?.model_note ? (
                <Text style={styles.modelNote}>{result.signal.model_note}</Text>
              ) : null}
            </View>

            {result.disclaimer ? (
              <View style={sharedStyles.noticeBox}>
                <Ionicons name="shield-checkmark-outline" size={16} color={colors.green} />
                <Text style={sharedStyles.noticeText}>{result.disclaimer}</Text>
              </View>
            ) : null}
          </View>

          <ExplainabilityCard explanation={result.model_explanation} />

          {/* Personalized Stressor Insights (7 Themes) */}
          <View style={sharedStyles.card}>
            <View style={styles.badgeRow}>
              <Text style={[sharedStyles.eyebrow, { marginBottom: 0 }]}>
                Personalized stressor insights
              </Text>
              <View style={styles.infoPill}>
                <Text style={styles.infoPillText}>Rule-based · Tap to confirm</Text>
              </View>
            </View>
            <Text style={styles.cardHeading}>Confirm or adjust relevant themes</Text>
            <Text style={[styles.bodyCopy, { marginBottom: 12 }]}>
              Matched phrases are extracted deterministically (separate from ML weights). These help
              organize practical support—never clinical causes.
            </Text>

            <View style={{ gap: 9 }}>
              {stressorThemes.map((theme) => {
                const selected = confirmedKeys.includes(theme.key);
                return (
                  <TouchableOpacity
                    key={theme.key}
                    style={[styles.themeCard, selected && styles.themeCardSelected]}
                    onPress={() => toggleTheme(theme.key)}
                    activeOpacity={0.8}
                  >
                    <View style={styles.themeTopRow}>
                      <Text style={styles.themeTitle}>{theme.title}</Text>
                      <View style={[styles.checkSquare, selected && styles.checkSquareSelected]}>
                        {selected ? <Ionicons name="checkmark" size={13} color="#fff" /> : null}
                      </View>
                    </View>
                    <Text style={styles.themeDesc}>{theme.description}</Text>
                    {theme.matched_phrases.length > 0 ? (
                      <View style={styles.phraseRow}>
                        {theme.matched_phrases.map((phrase) => (
                          <View key={phrase} style={styles.phrasePill}>
                            <Text style={styles.phraseText}>Matched: “{phrase}”</Text>
                          </View>
                        ))}
                      </View>
                    ) : (
                      <Text style={styles.themeHint}>
                        {selected ? 'Confirmed by you' : 'Tap to include'}
                      </Text>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              style={[sharedStyles.primaryButton, { marginTop: 14 }]}
              onPress={handleSaveSummary}
            >
              <Ionicons
                name={savedNotice ? 'checkmark-circle-outline' : 'sparkles-outline'}
                size={16}
                color="#fff"
              />
              <Text style={sharedStyles.primaryButtonText}>
                {savedNotice ? 'Summary saved to Dashboard' : 'Save insight summary to Dashboard'}
              </Text>
            </TouchableOpacity>
            <Text style={[styles.helperText, { marginTop: 8 }]}>
              Saves only confirmed theme tags &amp; signal label on this device—raw reflection text is not stored.
            </Text>
            {suggestionError ? <Text style={styles.errorText}>{suggestionError}</Text> : null}
          </View>

          {/* Tailored Next Steps */}
          <View style={sharedStyles.card}>
            <View style={styles.badgeRow}>
              <Text style={[sharedStyles.eyebrow, { marginBottom: 0 }]}>Tailored next steps</Text>
              {updatingSuggestions ? <ActivityIndicator size="small" color={colors.green} /> : null}
            </View>
            <Text style={styles.cardHeading}>Practical support for your confirmed themes</Text>
            <View style={{ gap: 10, marginTop: 8 }}>
              {activeSuggestions.map((sug) => (
                <TouchableOpacity
                  key={`${sug.title}-${sug.route}`}
                  style={styles.suggestionRow}
                  onPress={() => handleRoute(sug.route)}
                  activeOpacity={0.8}
                >
                  <View style={{ flex: 1 }}>
                    {sug.category ? <Text style={styles.sugCat}>{sug.category}</Text> : null}
                    <Text style={styles.sugTitle}>{sug.title}</Text>
                    <Text style={styles.sugDesc}>{sug.description}</Text>
                  </View>
                  <Ionicons name="arrow-forward" size={16} color={colors.green} />
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {result.educational_context ? (
            <View style={sharedStyles.card}>
              <Text style={sharedStyles.eyebrow}>Educational info · Not a diagnosis</Text>
              <Text style={styles.cardHeading}>{result.educational_context.heading}</Text>
              <Text style={[styles.bodyCopy, { marginBottom: 10 }]}>
                {result.educational_context.intro}
              </Text>
              <View style={{ gap: 8 }}>
                {result.educational_context.associated_conditions.map((cond) => (
                  <View key={cond.name} style={styles.condCard}>
                    <Text style={styles.condName}>{cond.name}</Text>
                    <Text style={styles.condText}>{cond.overlap}</Text>
                  </View>
                ))}
              </View>
              <View style={styles.helplineRow}>
                <TouchableOpacity style={styles.helplineBtn} onPress={() => Linking.openURL('tel:14416')}>
                  <Text style={styles.helplineText}>Tele-MANAS: 14416</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.helplineBtn} onPress={() => Linking.openURL('tel:112')}>
                  <Text style={styles.helplineText}>Emergency: 112</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}

          <TouchableOpacity style={sharedStyles.quietButton} onPress={reset}>
            <Text style={sharedStyles.quietButtonText}>Start a new language check-in</Text>
            <Ionicons name="refresh-outline" size={16} color={colors.green} />
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  sampleWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  sampleChip: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  sampleChipText: { fontSize: 11, fontWeight: '700', color: colors.green },
  label: { fontSize: 13, fontWeight: '700', color: colors.ink, marginBottom: 8 },
  textarea: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 13,
    padding: 13,
    minHeight: 115,
    fontSize: 14,
    lineHeight: 21,
    color: colors.ink,
    backgroundColor: '#fcfdfb',
  },
  byteRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6, gap: 8 },
  helperText: { fontSize: 11, color: colors.mutedText, lineHeight: 16 },
  consentBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.noticeBg,
  },
  consentText: { flex: 1, fontSize: 12, lineHeight: 18, color: colors.ink },
  errorBox: {
    marginTop: 12,
    padding: 11,
    borderRadius: 10,
    backgroundColor: colors.dangerBg,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
  },
  errorText: { fontSize: 12, color: colors.danger, lineHeight: 18 },
  labLinkRow: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  labLinkText: { fontSize: 12, fontWeight: '700', color: colors.green },
  badgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  infoPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.paleGreen,
  },
  infoPillText: { fontSize: 10.5, fontWeight: '700', color: colors.green },
  signalBanner: { borderRadius: 14, padding: 14, borderWidth: 1, borderColor: colors.border },
  signalHeadline: { fontSize: 17, fontWeight: '800', marginBottom: 4 },
  datasetBadge: { fontSize: 11.5, fontWeight: '700', color: colors.ink, marginBottom: 6 },
  cardHeading: { fontSize: 17, fontWeight: '700', color: colors.heading, marginBottom: 6 },
  bodyCopy: { fontSize: 13, lineHeight: 20, color: colors.ink },
  modelNote: { fontSize: 11.5, lineHeight: 17, color: colors.mutedText, marginTop: 8 },
  metricGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metricTile: {
    width: '48%',
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 10,
  },
  metricLabel: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase', color: colors.mutedText },
  metricVal: { fontSize: 15, fontWeight: '800', color: colors.heading, marginTop: 3 },
  metricHint: { fontSize: 10.5, color: colors.mutedText, marginTop: 2 },
  contribBox: {
    padding: 12,
    borderRadius: 13,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  contribTitle: { fontSize: 13, fontWeight: '700', color: colors.ink },
  contribSub: { fontSize: 11, color: colors.mutedText, marginTop: 2, marginBottom: 10 },
  emptyItalic: { fontSize: 12, color: colors.mutedText, fontStyle: 'italic' },
  contribHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  termBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  termBadgeText: { fontSize: 11.5, fontWeight: '700' },
  contribValue: { fontSize: 11.5, fontWeight: '700', color: colors.ink },
  barTrack: { height: 7, borderRadius: 999, backgroundColor: '#eaf0ea', overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 999 },
  contribMeta: { fontSize: 10.5, color: colors.mutedText },
  themeCard: {
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 13,
    padding: 12,
    backgroundColor: colors.paper,
    gap: 5,
  },
  themeCardSelected: { borderColor: colors.green, backgroundColor: '#f1f8f2' },
  themeTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  themeTitle: { fontSize: 13.5, fontWeight: '700', color: colors.ink },
  checkSquare: {
    width: 20,
    height: 20,
    borderRadius: 6,
    backgroundColor: colors.soft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkSquareSelected: { backgroundColor: colors.green },
  themeDesc: { fontSize: 12, lineHeight: 17, color: colors.mutedText },
  phraseRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  phrasePill: {
    backgroundColor: '#e3f0e5',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  phraseText: { fontSize: 10.5, fontWeight: '700', color: colors.green },
  themeHint: { fontSize: 10.5, color: colors.mutedText },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  sugCat: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.green,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  sugTitle: { fontSize: 13.5, fontWeight: '700', color: colors.ink },
  sugDesc: { fontSize: 12, lineHeight: 17, color: colors.mutedText, marginTop: 2 },
  condCard: {
    padding: 11,
    borderRadius: 12,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  condName: { fontSize: 13, fontWeight: '700', color: colors.ink, marginBottom: 3 },
  condText: { fontSize: 12, lineHeight: 17, color: colors.mutedText },
  helplineRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  helplineBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: colors.paleGreen,
    alignItems: 'center',
  },
  helplineText: { fontSize: 12, fontWeight: '700', color: colors.green },
});
