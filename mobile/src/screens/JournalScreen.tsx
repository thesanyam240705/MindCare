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
}: {
  onEntriesChanged: () => void;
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
        const res = await analyzeLanguageSignal(trimmed);
        setSignalResult(res);
        if (res.model_ready && res.top_indicator) {
          indicator = {
            top_indicator: res.top_indicator,
            confidence: res.confidence ?? null,
            safety_flag: res.safety_flag,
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

        {/* Opt-in Multi-Class NLP Research Panel */}
        <View style={styles.mlOptInBox}>
          <View style={{ flex: 1 }}>
            <Text style={styles.mlOptInTitle}>Research NLP language indicator (opt-in)</Text>
            <Text style={styles.mlOptInSub}>
              Sends this entry to your local Flask `/api/language-signal` model when trained.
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

      {/* NLP Signal Response Card */}
      {mlError ? (
        <View style={[sharedStyles.card, styles.warnCard]}>
          <Text style={styles.warnTitle}>Could not reach NLP server</Text>
          <Text style={styles.warnCopy}>
            Your journal entry was still saved locally. Error: {mlError}
          </Text>
        </View>
      ) : null}

      {signalResult ? (
        <View
          style={[
            sharedStyles.card,
            styles.signalCard,
            signalResult.safety_flag && styles.safetySignalCard,
          ]}
        >
          <Text style={sharedStyles.eyebrow}>
            {signalResult.model_ready ? 'NLP Research Indicator' : 'Model Status'}
          </Text>
          {signalResult.model_ready ? (
            <>
              <Text style={styles.signalHeadline}>
                Top pattern: {signalResult.top_indicator}
                {signalResult.confidence !== null && signalResult.confidence !== undefined
                  ? ` (${Math.round(signalResult.confidence * 100)}%)`
                  : ''}
              </Text>
              {signalResult.probabilities && (
                <View style={{ marginTop: 10, gap: 6 }}>
                  {Object.entries(signalResult.probabilities)
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 4)
                    .map(([label, prob]) => (
                      <View key={label} style={styles.probRow}>
                        <Text style={styles.probLabel}>{label}</Text>
                        <View style={styles.probTrack}>
                          <View
                            style={[
                              styles.probFill,
                              { width: `${Math.max(4, Math.round(prob * 100))}%` },
                            ]}
                          />
                        </View>
                        <Text style={styles.probPct}>{Math.round(prob * 100)}%</Text>
                      </View>
                    ))}
                </View>
              )}
              {signalResult.safety_flag && (
                <View style={styles.crisisAlert}>
                  <Text style={styles.crisisTitle}>Urgent support is available</Text>
                  <Text style={styles.crisisText}>
                    If you are feeling overwhelmed or unsafe, please reach out right now.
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
              )}
            </>
          ) : (
            <Text style={styles.warnCopy}>
              {signalResult.message ||
                'Your entry was saved locally. The multi-class NLP model is not trained yet.'}
            </Text>
          )}
          <View style={sharedStyles.noticeBox}>
            <Ionicons name="shield-checkmark-outline" size={14} color={colors.muted} />
            <Text style={sharedStyles.noticeText}>{signalResult.notice}</Text>
          </View>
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
              {entry.indicator?.top_indicator ? (
                <View style={styles.entryBadge}>
                  <Text style={styles.entryBadgeText}>
                    Indicator: {entry.indicator.top_indicator}
                  </Text>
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
    marginTop: 14,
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
  probRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  probLabel: {
    width: 96,
    fontSize: 11,
    fontWeight: '600',
    color: colors.ink,
  },
  probTrack: {
    flex: 1,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.progressTrack,
    overflow: 'hidden',
  },
  probFill: {
    height: '100%',
    backgroundColor: colors.green,
    borderRadius: 4,
  },
  probPct: {
    width: 36,
    textAlign: 'right',
    fontSize: 11,
    fontWeight: '700',
    color: colors.green,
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
