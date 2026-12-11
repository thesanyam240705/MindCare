import React, { useEffect, useState } from 'react';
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
import { analyzeLanguageSignal, LanguageSignalResult } from '../config/api';
import {
  JournalEntry,
  loadJournalEntries,
  saveJournalEntries,
} from '../storage/mindcareStorage';
import { PageHeading } from '../components/MindCareUI';
import { colors, sharedStyles } from '../theme/mindcareTheme';

const MOODS: JournalEntry['mood'][] = ['Very low', 'Low', 'Okay', 'Good', 'Great'];

export default function JournalScreen({
  onEntriesChanged,
  onOpenCareFinder,
  onNavigateTab,
}: {
  onEntriesChanged: () => void;
  onOpenCareFinder: (concerns: string[]) => void;
  onNavigateTab: (tab: 'XAI' | 'Planner' | 'Toolkit') => void;
}) {
  const [mood, setMood] = useState<JournalEntry['mood']>('Okay');
  const [note, setNote] = useState('');
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [analyzeWithMl, setAnalyzeWithMl] = useState(false);
  const [signalResult, setSignalResult] = useState<LanguageSignalResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [mlError, setMlError] = useState('');

  useEffect(() => {
    loadJournalEntries().then(setEntries);
  }, []);

  async function addEntry() {
    const trimmed = note.trim();
    if (!trimmed) return;

    let indicator: JournalEntry['indicator'] | undefined;
    setMlError('');
    setSignalResult(null);

    if (analyzeWithMl) {
      setAnalyzing(true);
      try {
        const res = await analyzeLanguageSignal(trimmed, true);
        setSignalResult(res);
        if (res.model_ready && res.signal) {
          indicator = {
            signal_key: res.signal.key,
            signal_title: res.signal.title,
            themes: (res.themes || []).map((item) => item.key),
          };
        }
      } catch (err) {
        setMlError(err instanceof Error ? err.message : 'Unable to reach NLP endpoint.');
      } finally {
        setAnalyzing(false);
      }
    }

    const nextEntry: JournalEntry = {
      id: Date.now(),
      mood,
      note: trimmed,
      date: new Date().toISOString().slice(0, 10),
      ...(indicator ? { indicator } : {}),
    };

    const next = [nextEntry, ...entries];
    setEntries(next);
    await saveJournalEntries(next);
    setNote('');
    onEntriesChanged();
  }

  function handleSuggestionPress(route: string, themeKeys: string[]) {
    if (route === '/support') {
      onOpenCareFinder(themeKeys);
    } else if (route === '/planner') {
      onNavigateTab('Planner');
    } else if (route === '/toolkit') {
      onNavigateTab('Toolkit');
    }
  }

  const detectedThemeKeys = (signalResult?.themes || []).map((item) => item.key);
  const isFollowUp = signalResult?.signal?.key === 'supportive_follow_up';

  return (
    <ScrollView
      style={sharedStyles.screenContainer}
      contentContainerStyle={sharedStyles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <PageHeading
        eyebrow="Mood journal"
        title="Make room for your feelings."
        description="A private space saved on this device to name your mood and write down what is on your mind."
      />

      <View style={sharedStyles.card}>
        <Text style={styles.label}>How are you feeling today?</Text>
        <View style={styles.moodWrap}>
          {MOODS.map((item) => {
            const active = mood === item;
            return (
              <TouchableOpacity
                key={item}
                style={[styles.moodPill, active && styles.moodPillActive]}
                onPress={() => setMood(item)}
                activeOpacity={0.8}
              >
                <Text style={[styles.moodText, active && styles.moodTextActive]}>{item}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.label}>Anything you would like to note?</Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="What stood out today? What might you need right now?"
          placeholderTextColor={colors.subtle}
          multiline
          textAlignVertical="top"
          style={styles.textarea}
        />

        {/* Opt-in Language Check-in Consent Toggle */}
        <View style={styles.mlOptInBox}>
          <View style={{ flex: 1 }}>
            <Text style={styles.mlOptInTitle}>Opt-in language reflection signal</Text>
            <Text style={styles.mlOptInSub}>
              Consent to send this reflection in memory to your Flask `/api/language-signal` model for
              non-diagnostic themes, tailored suggestions, and care options.
            </Text>
          </View>
          <Switch
            value={analyzeWithMl}
            onValueChange={setAnalyzeWithMl}
            trackColor={{ false: colors.border, true: colors.selectedBorder }}
            thumbColor={analyzeWithMl ? colors.green : '#fff'}
          />
        </View>

        <TouchableOpacity
          style={[
            sharedStyles.primaryButton,
            (!note.trim() || analyzing) && sharedStyles.primaryButtonDisabled,
            { marginTop: 14 },
          ]}
          disabled={!note.trim() || analyzing}
          onPress={addEntry}
          activeOpacity={0.85}
        >
          {analyzing ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <>
              <Text style={sharedStyles.primaryButtonText}>Add journal entry</Text>
              <Ionicons name="arrow-forward" size={16} color="#fff" />
            </>
          )}
        </TouchableOpacity>

        <Text style={styles.helperNote}>
          Entries are stored locally on your device via AsyncStorage for your 7-day dashboard trend.
        </Text>
      </View>

      {/* Error Card */}
      {mlError ? (
        <View style={[sharedStyles.card, styles.warnCard]}>
          <Text style={styles.warnTitle}>Could not reach NLP server</Text>
          <Text style={styles.warnCopy}>
            Your journal entry was still saved locally. Error: {mlError}
          </Text>
        </View>
      ) : null}

      {/* Rich Language Signal Response */}
      {signalResult ? (
        <View style={{ gap: 14, marginTop: 14 }}>
          <View
            style={[
              sharedStyles.card,
              styles.signalCard,
              isFollowUp && styles.safetySignalCard,
            ]}
          >
            <Text style={sharedStyles.eyebrow}>
              {signalResult.model_ready ? 'Language Reflection Signal' : 'Model Status'}
            </Text>

            {signalResult.model_ready && signalResult.signal ? (
              <>
                <Text style={styles.signalHeadline}>{signalResult.signal.title}</Text>
                <Text style={styles.signalDescription}>{signalResult.signal.description}</Text>
                {signalResult.signal.model_note ? (
                  <Text style={styles.modelNote}>{signalResult.signal.model_note}</Text>
                ) : null}

                {signalResult.model_explanation?.supported ? (
                  <View style={styles.sectionBlock}>
                    <Text style={styles.subHeading}>Model attribution (LinearSVC)</Text>
                    <Text style={styles.themeSummary}>
                      Dataset class: {signalResult.model_explanation.predicted_class} · Margin:{' '}
                      {typeof signalResult.model_explanation.decision_score === 'number'
                        ? (signalResult.model_explanation.decision_score >= 0
                            ? `+${signalResult.model_explanation.decision_score.toFixed(3)}`
                            : signalResult.model_explanation.decision_score.toFixed(3))
                        : '—'}
                    </Text>
                    {signalResult.model_explanation.positive_word_contributions.length > 0 ? (
                      <View style={[styles.phraseRow, { marginTop: 6 }]}>
                        {signalResult.model_explanation.positive_word_contributions
                          .slice(0, 4)
                          .map((item) => (
                            <View key={`pos-${item.term}`} style={styles.phrasePill}>
                              <Text style={styles.phraseText}>
                                +{item.contribution.toFixed(2)} “{item.term}”
                              </Text>
                            </View>
                          ))}
                      </View>
                    ) : null}
                    <TouchableOpacity
                      style={{ marginTop: 8 }}
                      onPress={() => onNavigateTab('XAI')}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: colors.green }}>
                        Open full XAI breakdown &amp; stressor confirmation →
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : null}

                {signalResult.themes && signalResult.themes.length > 0 ? (
                  <View style={styles.sectionBlock}>
                    <Text style={styles.subHeading}>Key themes noticed in your words</Text>
                    <View style={{ gap: 8 }}>
                      {signalResult.themes.map((theme) => (
                        <View key={theme.key} style={styles.themeCard}>
                          <Text style={styles.themeTitle}>{theme.title}</Text>
                          <Text style={styles.themeSummary}>{theme.summary}</Text>
                          <View style={styles.phraseRow}>
                            {theme.matched_phrases.map((phrase) => (
                              <View key={phrase} style={styles.phrasePill}>
                                <Text style={styles.phraseText}>“{phrase}”</Text>
                              </View>
                            ))}
                          </View>
                        </View>
                      ))}
                    </View>
                  </View>
                ) : null}

                {isFollowUp ? (
                  <View style={styles.crisisAlert}>
                    <Text style={styles.crisisTitle}>Human support is available</Text>
                    <Text style={styles.crisisText}>
                      If you are feeling overwhelmed or unsafe, reach out to someone you trust or call now.
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
                      <TouchableOpacity
                        style={styles.crisisBtn}
                        onPress={() => Linking.openURL('tel:112')}
                      >
                        <Text style={styles.crisisBtnText}>Call 112</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.crisisBtn}
                        onPress={() => Linking.openURL('tel:14416')}
                      >
                        <Text style={styles.crisisBtnText}>Tele-MANAS 14416</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : null}
              </>
            ) : (
              <Text style={styles.warnCopy}>
                {signalResult.error ||
                  'Your entry was saved locally. The research NLP model is not trained yet.'}
              </Text>
            )}

            {signalResult.disclaimer ? (
              <View style={sharedStyles.noticeBox}>
                <Ionicons name="shield-checkmark-outline" size={14} color={colors.muted} />
                <Text style={sharedStyles.noticeText}>{signalResult.disclaimer}</Text>
              </View>
            ) : null}
          </View>

          {signalResult.model_ready && signalResult.suggestions && signalResult.suggestions.length > 0 ? (
            <View style={sharedStyles.card}>
              <Text style={sharedStyles.eyebrow}>Tailored next steps</Text>
              <Text style={styles.blockTitle}>Practical ways to support yourself</Text>
              <View style={{ gap: 10, marginTop: 10 }}>
                {signalResult.suggestions.map((sug) => (
                  <TouchableOpacity
                    key={`${sug.title}-${sug.route}`}
                    style={styles.sugCard}
                    onPress={() => handleSuggestionPress(sug.route, detectedThemeKeys)}
                    activeOpacity={0.8}
                  >
                    <View style={{ flex: 1 }}>
                      {sug.category ? (
                        <Text style={styles.sugCategory}>{sug.category}</Text>
                      ) : null}
                      <Text style={styles.sugTitle}>{sug.title}</Text>
                      <Text style={styles.sugDesc}>{sug.description}</Text>
                    </View>
                    <Ionicons name="arrow-forward" size={17} color={colors.green} />
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ) : null}

          {signalResult.model_ready && signalResult.educational_context ? (
            <View style={sharedStyles.card}>
              <View style={styles.eduHeader}>
                <Text style={styles.eduBadge}>Educational info · Not a diagnosis</Text>
              </View>
              <Text style={styles.blockTitle}>Understanding related experiences</Text>
              <Text style={styles.eduIntro}>{signalResult.educational_context.intro}</Text>

              <View style={{ gap: 9, marginTop: 12 }}>
                {signalResult.educational_context.associated_conditions.map((cond) => (
                  <View key={cond.name} style={styles.condCard}>
                    <Text style={styles.condName}>{cond.name}</Text>
                    <Text style={styles.condOverlap}>
                      <Text style={{ fontWeight: '700', color: colors.ink }}>Shared experiences: </Text>
                      {cond.overlap}
                    </Text>
                    <Text style={styles.condNote}>{cond.note}</Text>
                  </View>
                ))}
              </View>

              {signalResult.educational_context.when_to_seek_help?.length > 0 ? (
                <View style={styles.seekBox}>
                  <Text style={styles.seekTitle}>When to speak with a professional</Text>
                  {signalResult.educational_context.when_to_seek_help.map((point) => (
                    <Text key={point} style={styles.seekPoint}>• {point}</Text>
                  ))}
                </View>
              ) : null}

              <TouchableOpacity
                style={[sharedStyles.primaryButton, { marginTop: 14 }]}
                onPress={() => onOpenCareFinder(detectedThemeKeys)}
                activeOpacity={0.85}
              >
                <Ionicons name="medkit-outline" size={16} color="#fff" />
                <Text style={sharedStyles.primaryButtonText}>Find nearby psychiatrists & specialists</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Saved Entries */}
      <View style={[sharedStyles.card, { marginTop: 16 }]}>
        <View style={styles.entriesHeader}>
          <View style={styles.iconBox}>
            <Ionicons name="calendar-outline" size={20} color={colors.green} />
          </View>
          <View>
            <Text style={styles.entriesTitle}>Your entries</Text>
            <Text style={styles.entriesCount}>
              {entries.length} {entries.length === 1 ? 'entry' : 'entries'} saved on device
            </Text>
          </View>
        </View>

        {entries.length === 0 ? (
          <Text style={styles.emptyCopy}>
            Your entries will appear here. There is no pressure to write every day.
          </Text>
        ) : (
          entries.map((entry) => (
            <View key={entry.id} style={styles.entryItem}>
              <View style={styles.entryMeta}>
                <Text style={styles.entryMood}>{entry.mood}</Text>
                <Text style={styles.entryDate}>{entry.date}</Text>
              </View>
              <Text style={styles.entryNote}>{entry.note}</Text>
              {entry.indicator?.signal_title ? (
                <View style={styles.entryBadge}>
                  <Text style={styles.entryBadgeText}>{entry.indicator.signal_title}</Text>
                </View>
              ) : null}
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: 10,
  },
  moodWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 18,
  },
  moodPill: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.paper,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  moodPillActive: {
    borderColor: colors.selectedBorder,
    backgroundColor: colors.selectedBg,
  },
  moodText: {
    fontSize: 12,
    color: colors.mutedText,
    fontWeight: '600',
  },
  moodTextActive: {
    color: colors.green,
    fontWeight: '700',
  },
  textarea: {
    minHeight: 112,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 13,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
    backgroundColor: colors.paper,
  },
  mlOptInBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 14,
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  mlOptInTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.ink,
  },
  mlOptInSub: {
    fontSize: 11,
    lineHeight: 16,
    color: colors.mutedText,
    marginTop: 2,
  },
  helperNote: {
    fontSize: 11,
    lineHeight: 16,
    color: colors.mutedText,
    marginTop: 10,
  },
  warnCard: {
    marginTop: 14,
    backgroundColor: '#fdf8ee',
    borderColor: '#ecdcb8',
  },
  warnTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: 4,
  },
  warnCopy: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.mutedText,
  },
  signalCard: {
    backgroundColor: colors.surfaceMuted,
  },
  safetySignalCard: {
    borderColor: colors.dangerBorder,
    backgroundColor: colors.dangerBg,
  },
  signalHeadline: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.heading,
  },
  signalDescription: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.ink,
    marginTop: 6,
  },
  modelNote: {
    fontSize: 11,
    lineHeight: 16,
    color: colors.mutedText,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
  },
  sectionBlock: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
  },
  subHeading: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: 8,
  },
  themeCard: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 12,
  },
  themeTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.ink,
  },
  themeSummary: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.mutedText,
    marginTop: 3,
  },
  phraseRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  phrasePill: {
    backgroundColor: colors.paleGreen,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  phraseText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.green,
  },
  blockTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.heading,
  },
  sugCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  sugCategory: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    color: colors.green,
    marginBottom: 2,
  },
  sugTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.ink,
  },
  sugDesc: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.mutedText,
    marginTop: 2,
  },
  eduHeader: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  eduBadge: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.green,
    backgroundColor: colors.paleGreen,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  eduIntro: {
    fontSize: 12,
    lineHeight: 18,
    color: colors.mutedText,
    marginTop: 4,
  },
  condCard: {
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 12,
  },
  condName: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: 4,
  },
  condOverlap: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.mutedText,
  },
  condNote: {
    fontSize: 11,
    lineHeight: 16,
    color: colors.subtle,
    marginTop: 4,
  },
  seekBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.selectedBg,
    borderWidth: 1,
    borderColor: '#d9e7d9',
    gap: 4,
  },
  seekTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: 2,
  },
  seekPoint: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.ink,
  },
  crisisAlert: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.dangerBorder,
  },
  crisisTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.danger,
  },
  crisisText: {
    fontSize: 12,
    color: colors.ink,
    marginTop: 2,
  },
  crisisBtn: {
    backgroundColor: colors.danger,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  crisisBtnText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  entriesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.paleGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  entriesTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.ink,
  },
  entriesCount: {
    fontSize: 12,
    color: colors.mutedText,
  },
  emptyCopy: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.mutedText,
  },
  entryItem: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 12,
    marginTop: 12,
  },
  entryMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  entryMood: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.green,
  },
  entryDate: {
    fontSize: 12,
    color: colors.subtle,
  },
  entryNote: {
    fontSize: 13,
    lineHeight: 20,
    color: '#5e7064',
  },
  entryBadge: {
    alignSelf: 'flex-start',
    marginTop: 6,
    backgroundColor: colors.paleGreen,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  entryBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.green,
  },
});
