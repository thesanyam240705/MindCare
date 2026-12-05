import React, { ComponentRef, useRef, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CheckInAnswers, CheckInResult, submitCheckIn } from '../config/api';
import { colors, sharedStyles } from '../theme/mindcareTheme';

const QUESTIONS: Array<{ key: keyof CheckInAnswers; title: string; area: string }> = [
  { key: 'mood', title: 'I have felt low or down.', area: 'Mood' },
  { key: 'stress', title: 'I have felt overwhelmed by daily stress.', area: 'Stress' },
  { key: 'sleep', title: 'I have had difficulties with sleep.', area: 'Sleep' },
  { key: 'energy', title: 'I have struggled to find energy for daily activities.', area: 'Energy' },
  { key: 'connection', title: 'I have felt disconnected from people around me.', area: 'Connection' },
];

const CHOICES = [
  { value: 0, label: 'Not at all' },
  { value: 1, label: 'On a few days' },
  { value: 2, label: 'On many days' },
  { value: 3, label: 'Nearly every day' },
];

export default function HomeScreen({ onOpenSafety }: { onOpenSafety: () => void }) {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [checkInY, setCheckInY] = useState(0);
  const [answers, setAnswers] = useState<Partial<CheckInAnswers>>({});
  const [step, setStep] = useState(0);
  const [result, setResult] = useState<CheckInResult | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const current = QUESTIONS[step];
  const complete = QUESTIONS.every((q) => answers[q.key] !== undefined);

  function choose(value: number) {
    setAnswers((prev) => ({ ...prev, [current.key]: value }));
    setError('');
  }

  function reset() {
    setAnswers({});
    setStep(0);
    setResult(null);
    setError('');
  }

  async function handleSubmit() {
    if (!complete) return;
    setLoading(true);
    setError('');
    try {
      const response = await submitCheckIn(answers as CheckInAnswers);
      setResult(response);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach MindCare API.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView
      ref={scrollRef}
      style={sharedStyles.screenContainer}
      contentContainerStyle={sharedStyles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      {/* Hero section matching frontend Home.jsx */}
      <View style={styles.heroCard}>
        <View style={styles.kickerRow}>
          <View style={styles.kickerDot} />
          <Text style={sharedStyles.eyebrow}>A little space for you</Text>
        </View>
        <Text style={styles.heroTitle}>
          Your wellbeing{'\n'}deserves <Text style={styles.heroAccent}>attention.</Text>
        </Text>
        <Text style={styles.heroDescription}>
          A calm place to pause, check in with yourself, and find one small step towards feeling more supported.
        </Text>

        {/* Calm Sunrise Illustration Strip */}
        <View style={styles.artStrip}>
          <View style={styles.sunOrb} />
          <View style={styles.artContent}>
            <View style={styles.artIconWrap}>
              <Ionicons name="leaf-outline" size={18} color={colors.green} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.artTitle}>Pause for a moment</Text>
              <Text style={styles.artSub}>There is no perfect way to feel.</Text>
            </View>
          </View>
        </View>

        <View style={styles.heroActions}>
          <TouchableOpacity
            style={[sharedStyles.primaryButton, { flex: 1 }]}
            onPress={() => scrollRef.current?.scrollTo({ y: Math.max(0, checkInY - 10), animated: true })}
            activeOpacity={0.85}
          >
            <Text style={sharedStyles.primaryButtonText}>Begin a check-in</Text>
            <Ionicons name="arrow-forward" size={16} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity
            style={sharedStyles.quietButton}
            onPress={onOpenSafety}
            activeOpacity={0.85}
          >
            <Text style={sharedStyles.quietButtonText}>I need support</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.privacyRow}>
          <Ionicons name="lock-closed-outline" size={13} color={colors.subtle} />
          <Text style={styles.privacyText}>Your check-in answers are not saved by this prototype.</Text>
        </View>
      </View>

      {/* Value strip */}
      <View style={styles.valueRow}>
        {[
          { icon: 'pulse-outline' as const, title: 'Notice patterns', sub: 'Reflect calmly' },
          { icon: 'chatbubble-ellipses-outline' as const, title: 'Find a next step', sub: 'At your pace' },
          { icon: 'shield-checkmark-outline' as const, title: 'Built with care', sub: 'No diagnosis' },
        ].map((item) => (
          <View key={item.title} style={styles.valueCard}>
            <View style={styles.valueIcon}>
              <Ionicons name={item.icon} size={17} color={colors.eyebrow} />
            </View>
            <Text style={styles.valueTitle}>{item.title}</Text>
            <Text style={styles.valueSub}>{item.sub}</Text>
          </View>
        ))}
      </View>

      {/* Check-in Section */}
      <View
        onLayout={(e) => setCheckInY(e.nativeEvent.layout.y)}
        style={{ marginTop: 18 }}
      >
        <Text style={[sharedStyles.eyebrow, { textAlign: 'center' }]}>Your personal check-in</Text>
        <Text style={styles.sectionTitle}>How have things been lately?</Text>
        <Text style={styles.sectionSub}>
          Think about the last couple of weeks. Choose what feels closest to your experience.
        </Text>

        {!result ? (
          <View style={sharedStyles.card}>
            <View style={styles.cardTop}>
              <Text style={styles.cardTopLabel}>WELLNESS REFLECTION</Text>
              <Text style={styles.cardTopStep}>
                {step + 1} / {QUESTIONS.length}
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${((step + 1) / QUESTIONS.length) * 100}%` },
                ]}
              />
            </View>

            <View style={styles.questionBox}>
              <View style={styles.qBadge}>
                <Text style={styles.qBadgeText}>0{step + 1}</Text>
              </View>
              <Text style={styles.qTitle}>{current.title}</Text>
              <Text style={styles.qSub}>Select the frequency that fits best.</Text>

              <View style={{ gap: 9 }}>
                {CHOICES.map((choice) => {
                  const selected = answers[current.key] === choice.value;
                  return (
                    <TouchableOpacity
                      key={choice.value}
                      style={[styles.choiceRow, selected && styles.choiceSelected]}
                      onPress={() => choose(choice.value)}
                      activeOpacity={0.8}
                    >
                      <View style={[styles.radio, selected && styles.radioSelected]}>
                        {selected && <View style={styles.radioDot} />}
                      </View>
                      <Text style={[styles.choiceText, selected && styles.choiceTextSelected]}>
                        {choice.label}
                      </Text>
                      {selected && (
                        <Ionicons
                          name="checkmark"
                          size={16}
                          color={colors.green}
                          style={{ marginLeft: 'auto' }}
                        />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <View style={styles.cardFooter}>
              <TouchableOpacity
                style={[styles.backBtn, step === 0 && { opacity: 0.4 }]}
                disabled={step === 0}
                onPress={() => setStep((s) => Math.max(0, s - 1))}
              >
                <Ionicons name="chevron-back" size={16} color={colors.mutedText} />
                <Text style={styles.backBtnText}>Back</Text>
              </TouchableOpacity>

              {step < QUESTIONS.length - 1 ? (
                <TouchableOpacity
                  style={[
                    sharedStyles.primaryButton,
                    answers[current.key] === undefined && sharedStyles.primaryButtonDisabled,
                  ]}
                  disabled={answers[current.key] === undefined}
                  onPress={() => setStep((s) => s + 1)}
                >
                  <Text style={sharedStyles.primaryButtonText}>Next question</Text>
                  <Ionicons name="arrow-forward" size={16} color="#fff" />
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={[
                    sharedStyles.primaryButton,
                    (!complete || loading) && sharedStyles.primaryButtonDisabled,
                  ]}
                  disabled={!complete || loading}
                  onPress={handleSubmit}
                >
                  {loading ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <>
                      <Text style={sharedStyles.primaryButtonText}>See reflection</Text>
                      <Ionicons name="arrow-forward" size={16} color="#fff" />
                    </>
                  )}
                </TouchableOpacity>
              )}
            </View>
          </View>
        ) : (
          <View style={sharedStyles.card}>
            <View style={styles.resultMark}>
              <Ionicons name="checkmark" size={22} color={colors.green} />
            </View>
            <Text style={sharedStyles.eyebrow}>Your reflection</Text>
            <Text style={styles.resultTitle}>Thank you for checking in.</Text>
            <Text style={styles.resultLead}>
              You selected responses adding up to{' '}
              <Text style={{ fontWeight: '700', color: colors.green }}>
                {result.total} out of {result.max_total}
              </Text>{' '}
              on these five custom reflection prompts.
            </Text>

            <View style={styles.resultBlock}>
              <Text style={styles.miniLabel}>
                {result.focus_areas.length > 0 ? 'Areas you marked most often' : 'A gentle reminder'}
              </Text>
              {result.focus_areas.length > 0 ? (
                <View style={styles.chipWrap}>
                  {result.focus_areas.map((area) => (
                    <View key={area} style={styles.chip}>
                      <Text style={styles.chipText}>{area}</Text>
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={styles.resultCopy}>
                  Notice what is supporting your wellbeing today, even if it is something small.
                </Text>
              )}
            </View>

            <View style={styles.resultBlock}>
              <Text style={styles.miniLabel}>A small next step</Text>
              {result.suggestions.map((suggestion, idx) => (
                <View key={idx} style={styles.suggestionRow}>
                  <View style={styles.suggestionDot}>
                    <Ionicons name="leaf-outline" size={13} color={colors.green} />
                  </View>
                  <Text style={styles.suggestionText}>{suggestion}</Text>
                </View>
              ))}
            </View>

            <View style={sharedStyles.noticeBox}>
              <Ionicons name="shield-checkmark-outline" size={15} color={colors.muted} />
              <Text style={sharedStyles.noticeText}>{result.notice}</Text>
            </View>

            <TouchableOpacity
              style={[sharedStyles.primaryButton, { marginTop: 14 }]}
              onPress={reset}
            >
              <Text style={sharedStyles.primaryButtonText}>Finish check-in</Text>
              <Ionicons name="arrow-forward" size={16} color="#fff" />
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Gentle Banner */}
      <TouchableOpacity style={styles.gentleBanner} onPress={onOpenSafety} activeOpacity={0.85}>
        <View style={styles.bannerLeaf}>
          <Ionicons name="leaf-outline" size={22} color={colors.green} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={sharedStyles.eyebrow}>A note to remember</Text>
          <Text style={styles.bannerTitle}>You do not have to figure everything out today.</Text>
          <Text style={styles.bannerCopy}>
            Taking a pause is a meaningful start. Tap here for support resources anytime.
          </Text>
        </View>
        <Ionicons name="arrow-forward" size={18} color={colors.green} />
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 22,
    padding: 20,
  },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  kickerDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#80b995',
  },
  heroTitle: {
    fontSize: 32,
    lineHeight: 36,
    fontWeight: '700',
    letterSpacing: -1.1,
    color: colors.heading,
  },
  heroAccent: {
    color: colors.greenAccent,
  },
  heroDescription: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.mutedText,
    marginTop: 10,
    marginBottom: 16,
  },
  artStrip: {
    backgroundColor: colors.bannerBg,
    borderRadius: 16,
    padding: 14,
    marginBottom: 16,
    overflow: 'hidden',
    position: 'relative',
  },
  sunOrb: {
    position: 'absolute',
    right: -12,
    top: -14,
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: colors.sunOrb,
    opacity: 0.75,
  },
  artContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  artIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  artTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.ink,
  },
  artSub: {
    fontSize: 11,
    color: colors.mutedText,
    marginTop: 2,
  },
  heroActions: {
    flexDirection: 'row',
    gap: 10,
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 14,
  },
  privacyText: {
    fontSize: 11,
    color: colors.subtle,
  },
  valueRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
  },
  valueCard: {
    flex: 1,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 12,
  },
  valueIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.paleGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  valueTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.ink,
  },
  valueSub: {
    fontSize: 10,
    color: colors.subtle,
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.headingAlt,
    textAlign: 'center',
    letterSpacing: -0.6,
  },
  sectionSub: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.mutedText,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 14,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTopLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    color: colors.subtle,
  },
  cardTopStep: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.green,
  },
  progressTrack: {
    height: 5,
    borderRadius: 99,
    backgroundColor: colors.progressTrack,
    marginTop: 10,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.progressFill,
    borderRadius: 99,
  },
  questionBox: {
    paddingVertical: 18,
  },
  qBadge: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: colors.paleGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  qBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.green,
  },
  qTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: colors.ink,
    letterSpacing: -0.4,
    marginBottom: 4,
  },
  qSub: {
    fontSize: 12,
    color: colors.subtle,
    marginBottom: 14,
  },
  choiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    backgroundColor: colors.paper,
  },
  choiceSelected: {
    borderColor: colors.selectedBorder,
    backgroundColor: colors.selectedBg,
  },
  radio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: '#cbd6cc',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: {
    borderColor: colors.green,
  },
  radioDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: colors.green,
  },
  choiceText: {
    fontSize: 14,
    color: '#5a6c60',
  },
  choiceTextSelected: {
    color: colors.green,
    fontWeight: '700',
  },
  errorText: {
    fontSize: 12,
    color: colors.danger,
    marginBottom: 10,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
    paddingTop: 14,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 8,
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.mutedText,
  },
  resultMark: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.paleGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  resultTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.headingAlt,
    marginBottom: 8,
  },
  resultLead: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.mutedText,
    marginBottom: 14,
  },
  resultBlock: {
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
    paddingVertical: 14,
  },
  miniLabel: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1.1,
    color: colors.subtle,
    marginBottom: 8,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    backgroundColor: colors.paleGreen,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.green,
  },
  resultCopy: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.mutedText,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    marginTop: 8,
  },
  suggestionDot: {
    width: 24,
    height: 24,
    borderRadius: 8,
    backgroundColor: colors.paleGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  suggestionText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    color: colors.ink,
  },
  gentleBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.bannerBg,
    borderRadius: 18,
    padding: 16,
    marginTop: 18,
  },
  bannerLeaf: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.bannerIconBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.headingAlt,
  },
  bannerCopy: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.mutedText,
    marginTop: 3,
  },
});
