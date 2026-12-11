import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  CareGuidanceResult,
  NearbyCareResult,
  checkApiHealth,
  findNearbyCare,
  getCareGuidance,
  getDefaultApiBaseUrl,
  resolveApiBaseUrl,
} from '../config/api';
import { saveApiUrl } from '../storage/mindcareStorage';
import { PageHeading } from '../components/MindCareUI';
import { colors, sharedStyles } from '../theme/mindcareTheme';

const CONCERN_OPTIONS = [
  { key: 'overwhelm', label: 'Stress & overwhelm' },
  { key: 'focus_workload', label: 'Workload & focus' },
  { key: 'sleep_rest', label: 'Sleep & fatigue' },
  { key: 'anxiety', label: 'Worry or panic' },
  { key: 'mood_energy', label: 'Low mood' },
  { key: 'connection', label: 'Disconnected' },
];

const CARE_FILTERS = [
  { key: 'all', label: 'All care' },
  { key: 'psychiatrist', label: 'Psychiatrists' },
  { key: 'psychologist', label: 'Psychologists' },
];

const DURATIONS = ['A few days', '1–2 weeks', '2+ weeks', '1+ month'];

export default function SupportScreen({
  onClose,
  onApiStatusChange,
  initialConcerns,
}: {
  onClose: () => void;
  onApiStatusChange: (connected: boolean) => void;
  initialConcerns?: string[];
}) {
  const defaultConcerns = useMemo(() => {
    const valid = new Set(CONCERN_OPTIONS.map((item) => item.key));
    const filtered = (initialConcerns || []).filter((key) => valid.has(key));
    return filtered.length > 0 ? filtered : ['overwhelm', 'sleep_rest'];
  }, [initialConcerns]);

  const [selectedConcerns, setSelectedConcerns] = useState<string[]>(defaultConcerns);
  const [guidance, setGuidance] = useState<CareGuidanceResult | null>(null);
  const [guidanceError, setGuidanceError] = useState('');

  const [cityQuery, setCityQuery] = useState('');
  const [careType, setCareType] = useState('all');
  const [nearbyResult, setNearbyResult] = useState<NearbyCareResult | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  const [duration, setDuration] = useState('2+ weeks');
  const [prepNote, setPrepNote] = useState('');

  const [apiInput, setApiInput] = useState('');
  const [testResult, setTestResult] = useState<string>('');

  useEffect(() => {
    resolveApiBaseUrl().then(setApiInput);
  }, []);

  useEffect(() => {
    setSelectedConcerns(defaultConcerns);
  }, [defaultConcerns]);

  useEffect(() => {
    let active = true;
    setGuidanceError('');
    getCareGuidance(selectedConcerns)
      .then((res) => {
        if (active) setGuidance(res);
      })
      .catch((err) => {
        if (active) {
          setGuidanceError(err instanceof Error ? err.message : 'Could not load specialist guidance.');
        }
      });
    return () => {
      active = false;
    };
  }, [selectedConcerns]);

  function toggleConcern(key: string) {
    setSelectedConcerns((prev) => {
      if (prev.includes(key)) {
        return prev.length > 1 ? prev.filter((item) => item !== key) : prev;
      }
      return [...prev, key];
    });
  }

  async function runNearbySearch(nextCareType?: string) {
    const trimmed = cityQuery.trim();
    if (!trimmed) {
      setSearchError('Enter a city, neighborhood, or pin code first.');
      return;
    }
    setSearching(true);
    setSearchError('');
    try {
      const res = await findNearbyCare({
        query: trimmed,
        care_type: nextCareType ?? careType,
        concerns: selectedConcerns,
      });
      setNearbyResult(res);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Could not search nearby clinics.');
    } finally {
      setSearching(false);
    }
  }

  async function handleSharePrepSheet() {
    const concernLabels = CONCERN_OPTIONS
      .filter((item) => selectedConcerns.includes(item.key))
      .map((item) => item.label)
      .join(', ');
    const questions = (guidance?.visit_questions || [])
      .map((q, idx) => `${idx + 1}. ${q}`)
      .join('\n');
    const notesBlock = prepNote.trim() ? `\nPersonal notes:\n${prepNote.trim()}\n` : '';
    const message =
      `MindCare First-Visit Prep Summary (Self-reported reflection, not a diagnosis)\n` +
      `Main areas: ${concernLabels}\n` +
      `Duration: ${duration}\n` +
      notesBlock +
      (questions ? `\nQuestions for the specialist:\n${questions}` : '');

    await Share.share({ message });
  }

  async function handleSaveAndTest() {
    setTestResult('Checking connection...');
    await saveApiUrl(apiInput);
    try {
      const health = await checkApiHealth();
      onApiStatusChange(true);
      setTestResult(
        `Connected (${health.service}). NLP model ready: ${health.model_ready ? 'Yes' : 'Not trained yet'}`
      );
    } catch {
      onApiStatusChange(false);
      setTestResult(
        `Could not reach ${apiInput || getDefaultApiBaseUrl()}. Make sure Flask is running on the same Wi-Fi/hotspot.`
      );
    }
  }

  return (
    <ScrollView
      style={sharedStyles.screenContainer}
      contentContainerStyle={sharedStyles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <TouchableOpacity style={styles.backRow} onPress={onClose}>
        <Ionicons name="chevron-back" size={18} color={colors.green} />
        <Text style={styles.backText}>Back to app</Text>
      </TouchableOpacity>

      <PageHeading
        eyebrow="Care & support"
        title="Connect with human support."
        description="See which specialist fits what you are experiencing, find nearby psychiatrists and clinics, or reach free 24/7 support."
      />

      {/* Urgent India Support */}
      <View style={[sharedStyles.card, styles.emphasizedCard]}>
        <View style={styles.rowHeader}>
          <View style={styles.iconBox}>
            <Ionicons name="shield-checkmark-outline" size={20} color={colors.green} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>Urgent support in India (24/7)</Text>
            <Text style={styles.cardDesc}>
              For immediate danger or crisis, call directly rather than waiting for an appointment.
            </Text>
          </View>
        </View>

        <TouchableOpacity style={styles.helplineRow} onPress={() => Linking.openURL('tel:112')}>
          <View>
            <Text style={styles.helplineTitle}>Emergency response</Text>
            <Text style={styles.helplineSub}>For immediate danger or an emergency</Text>
          </View>
          <Text style={styles.helplineNum}>112</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.helplineRow} onPress={() => Linking.openURL('tel:14416')}>
          <View>
            <Text style={styles.helplineTitle}>Tele-MANAS</Text>
            <Text style={styles.helplineSub}>Free Government of India mental-health helpline</Text>
          </View>
          <Text style={styles.helplineNum}>14416</Text>
        </TouchableOpacity>
      </View>

      {/* Who Should I See? Specialist Matcher */}
      <View style={[sharedStyles.card, { marginTop: 14 }]}>
        <Text style={sharedStyles.eyebrow}>Care navigation · Not a diagnosis</Text>
        <Text style={styles.cardTitle}>Who should I consider seeing?</Text>
        <Text style={styles.cardDesc}>
          Select what you have been experiencing to see matching specialist roles.
        </Text>

        <View style={styles.pillWrap}>
          {CONCERN_OPTIONS.map((item) => {
            const active = selectedConcerns.includes(item.key);
            return (
              <TouchableOpacity
                key={item.key}
                style={[styles.filterPill, active && styles.filterPillActive]}
                onPress={() => toggleConcern(item.key)}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {active ? '✓ ' : ''}{item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {guidanceError ? <Text style={styles.errorText}>{guidanceError}</Text> : null}

        {guidance?.recommended_roles ? (
          <View style={{ gap: 10, marginTop: 12 }}>
            {guidance.recommended_roles.map((role, idx) => (
              <View
                key={role.key}
                style={[styles.roleCard, idx === 0 && styles.roleCardPrimary]}
              >
                <View style={styles.roleHeader}>
                  <Text style={styles.roleTitle}>{role.title}</Text>
                  {idx === 0 ? <Text style={styles.roleBadge}>Good starting point</Text> : null}
                </View>
                <Text style={styles.roleCred}>{role.credential}</Text>
                <Text style={styles.roleBody}>
                  <Text style={{ fontWeight: '700', color: colors.ink }}>Best for: </Text>
                  {role.best_for}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>

      {/* Nearby Psychiatrists & Clinics Finder */}
      <View style={[sharedStyles.card, { marginTop: 14 }]}>
        <Text style={sharedStyles.eyebrow}>Privacy-first lookup</Text>
        <Text style={styles.cardTitle}>Find nearby psychiatrists & clinics</Text>
        <Text style={styles.cardDesc}>
          Enter your city, neighborhood, or pin code. MindCare does not store or log your location.
        </Text>

        <TextInput
          value={cityQuery}
          onChangeText={(text) => {
            setCityQuery(text);
            setSearchError('');
          }}
          placeholder="e.g., Bengaluru, Delhi 110001, Mumbai"
          placeholderTextColor={colors.subtle}
          style={styles.urlInput}
        />

        <View style={styles.pillWrap}>
          {CARE_FILTERS.map((filter) => {
            const active = careType === filter.key;
            return (
              <TouchableOpacity
                key={filter.key}
                style={[styles.filterPill, active && styles.filterPillActive]}
                onPress={() => {
                  setCareType(filter.key);
                  if (nearbyResult && cityQuery.trim()) {
                    runNearbySearch(filter.key);
                  }
                }}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {filter.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <TouchableOpacity
          style={[sharedStyles.primaryButton, { marginTop: 12 }, searching && sharedStyles.primaryButtonDisabled]}
          disabled={searching}
          onPress={() => runNearbySearch()}
        >
          {searching ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <>
              <Ionicons name="search-outline" size={16} color="#fff" />
              <Text style={sharedStyles.primaryButtonText}>Search nearby care</Text>
            </>
          )}
        </TouchableOpacity>

        {searchError ? <Text style={styles.errorText}>{searchError}</Text> : null}

        {nearbyResult ? (
          <View style={{ marginTop: 14, gap: 10 }}>
            <Text style={styles.locationSummary}>
              Area: {nearbyResult.location.label}
              {nearbyResult.places.length > 0
                ? ` · ${nearbyResult.places.length} facilities within ${nearbyResult.location.radius_km} km`
                : ' · Use the Google Maps links below for full local listings'}
            </Text>

            {nearbyResult.places.map((place) => (
              <View key={place.id} style={styles.placeCard}>
                <View style={styles.placeTop}>
                  <Text style={styles.placeCategory}>{place.category}</Text>
                  <Text style={styles.placeDistance}>{place.distance_km} km</Text>
                </View>
                <Text style={styles.placeName}>{place.name}</Text>
                {place.address ? <Text style={styles.placeAddress}>{place.address}</Text> : null}
                <View style={styles.placeActions}>
                  {place.phone ? (
                    <TouchableOpacity
                      style={styles.actionChip}
                      onPress={() => Linking.openURL(`tel:${place.phone}`)}
                    >
                      <Ionicons name="call-outline" size={13} color={colors.green} />
                      <Text style={styles.actionChipText}>Call</Text>
                    </TouchableOpacity>
                  ) : null}
                  <TouchableOpacity
                    style={styles.actionChip}
                    onPress={() => Linking.openURL(place.directions_url)}
                  >
                    <Ionicons name="navigate-outline" size={13} color={colors.green} />
                    <Text style={styles.actionChipText}>Directions</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}

            <Text style={styles.subLabel}>Quick map searches</Text>
            <View style={styles.pillWrap}>
              {nearbyResult.external_search_links.map((link) => (
                <TouchableOpacity
                  key={link.title}
                  style={styles.mapLinkBtn}
                  onPress={() => Linking.openURL(link.url)}
                >
                  <Text style={styles.mapLinkText}>{link.title}</Text>
                  <Ionicons name="open-outline" size={13} color={colors.green} />
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ) : null}
      </View>

      {/* Free Public Care Pathways */}
      {guidance?.public_pathways ? (
        <View style={[sharedStyles.card, { marginTop: 14 }]}>
          <Text style={sharedStyles.eyebrow}>Affordable options</Text>
          <Text style={styles.cardTitle}>Free & public care (India)</Text>
          <View style={{ gap: 10, marginTop: 10 }}>
            {guidance.public_pathways.map((pathway) => (
              <TouchableOpacity
                key={pathway.title}
                style={styles.pathwayCard}
                onPress={() => Linking.openURL(pathway.url)}
              >
                <Text style={styles.pathwayCost}>{pathway.cost}</Text>
                <Text style={styles.pathwayTitle}>{pathway.title}</Text>
                <Text style={styles.pathwayDesc}>{pathway.description}</Text>
                <Text style={styles.pathwayAction}>{pathway.action_label} →</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      ) : null}

      {/* Client-side First-Visit Prep Sheet */}
      <View style={[sharedStyles.card, { marginTop: 14 }]}>
        <Text style={sharedStyles.eyebrow}>Session prep · On-device only</Text>
        <Text style={styles.cardTitle}>Prepare for your first appointment</Text>
        <Text style={styles.cardDesc}>
          Create a quick summary with tailored doctor questions to save or share before your visit.
        </Text>

        <Text style={[styles.subLabel, { marginTop: 10 }]}>How long have you noticed these patterns?</Text>
        <View style={styles.pillWrap}>
          {DURATIONS.map((item) => (
            <TouchableOpacity
              key={item}
              style={[styles.filterPill, duration === item && styles.filterPillActive]}
              onPress={() => setDuration(item)}
            >
              <Text style={[styles.filterText, duration === item && styles.filterTextActive]}>
                {item}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <TextInput
          value={prepNote}
          onChangeText={setPrepNote}
          placeholder="Optional notes (e.g., sleeping 4-5 hrs before exams, feeling drained)"
          placeholderTextColor={colors.subtle}
          multiline
          textAlignVertical="top"
          style={[styles.urlInput, { minHeight: 74 }]}
        />

        {guidance?.visit_questions?.length ? (
          <View style={styles.questionsBox}>
            <Text style={styles.questionsTitle}>Questions you can ask at your visit</Text>
            {guidance.visit_questions.map((q) => (
              <Text key={q} style={styles.questionItem}>• {q}</Text>
            ))}
          </View>
        ) : null}

        <TouchableOpacity style={[sharedStyles.primaryButton, { marginTop: 12 }]} onPress={handleSharePrepSheet}>
          <Ionicons name="share-outline" size={16} color="#fff" />
          <Text style={sharedStyles.primaryButtonText}>Share / Save Visit Summary</Text>
        </TouchableOpacity>
      </View>

      {/* Flask Server Connection Config for LAN/Demo */}
      <View style={[sharedStyles.card, { marginTop: 14 }]}>
        <Text style={sharedStyles.eyebrow}>Developer & Demo Connection</Text>
        <Text style={styles.cardTitle}>Flask Backend URL</Text>
        <Text style={styles.cardDesc}>
          For testing on a physical phone via Expo Go, enter your laptop’s LAN IP (for example{' '}
          http://192.168.1.5:5001) or your deployed HTTPS backend URL.
        </Text>
        <TextInput
          value={apiInput}
          onChangeText={setApiInput}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="http://192.168.x.x:5001"
          placeholderTextColor={colors.subtle}
          style={styles.urlInput}
        />
        <TouchableOpacity style={sharedStyles.quietButton} onPress={handleSaveAndTest}>
          <Ionicons name="cloud-done-outline" size={16} color={colors.green} />
          <Text style={sharedStyles.quietButtonText}>Save & Test Connection</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[sharedStyles.quietButton, { marginTop: 8 }]}
          onPress={async () => {
            const autoUrl = getDefaultApiBaseUrl();
            setApiInput(autoUrl);
            await saveApiUrl('');
            setTestResult(`Detected default URL: ${autoUrl}. Testing...`);
            try {
              const health = await checkApiHealth();
              onApiStatusChange(true);
              setTestResult(
                `Connected (${health.service}). NLP model ready: ${health.model_ready ? 'Yes' : 'Not trained yet'}`
              );
            } catch (err) {
              onApiStatusChange(false);
              setTestResult(
                err instanceof Error
                  ? err.message
                  : `Could not reach ${autoUrl}. Verify Flask is running on port 5001.`
              );
            }
          }}
        >
          <Ionicons name="refresh-outline" size={16} color={colors.green} />
          <Text style={sharedStyles.quietButtonText}>Reset to Auto-Detected URL</Text>
        </TouchableOpacity>
        {testResult ? <Text style={styles.testStatus}>{testResult}</Text> : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 14,
  },
  backText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.green,
  },
  emphasizedCard: {
    backgroundColor: '#f7faf5',
    borderColor: '#d9e7d9',
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: colors.paleGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: 4,
  },
  cardDesc: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.mutedText,
  },
  helplineRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 12,
    marginTop: 12,
  },
  helplineTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.ink,
  },
  helplineSub: {
    fontSize: 11,
    color: colors.mutedText,
    marginTop: 2,
  },
  helplineNum: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.green,
  },
  pillWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  filterPill: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
    backgroundColor: colors.paper,
  },
  filterPillActive: {
    borderColor: colors.selectedBorder,
    backgroundColor: colors.selectedBg,
  },
  filterText: {
    fontSize: 12,
    color: colors.mutedText,
    fontWeight: '600',
  },
  filterTextActive: {
    color: colors.green,
    fontWeight: '700',
  },
  roleCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 13,
    padding: 13,
    backgroundColor: colors.surfaceMuted,
  },
  roleCardPrimary: {
    backgroundColor: colors.selectedBg,
    borderColor: '#cfe2cf',
  },
  roleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  roleTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.ink,
    flex: 1,
  },
  roleBadge: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.green,
    backgroundColor: colors.paleGreen,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  roleCred: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.green,
    marginTop: 3,
  },
  roleBody: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.mutedText,
    marginTop: 5,
  },
  urlInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 13,
    color: colors.ink,
    backgroundColor: colors.surfaceMuted,
    marginTop: 10,
    marginBottom: 10,
  },
  errorText: {
    marginTop: 10,
    fontSize: 12,
    color: colors.danger,
  },
  locationSummary: {
    fontSize: 12,
    lineHeight: 18,
    color: colors.ink,
    backgroundColor: colors.selectedBg,
    padding: 10,
    borderRadius: 10,
  },
  placeCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 13,
    padding: 13,
    backgroundColor: colors.surfaceMuted,
  },
  placeTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 5,
  },
  placeCategory: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.green,
    backgroundColor: colors.paleGreen,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  placeDistance: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.mutedText,
  },
  placeName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.ink,
  },
  placeAddress: {
    fontSize: 12,
    color: colors.mutedText,
    marginTop: 3,
    lineHeight: 17,
  },
  placeActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.paleGreen,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  actionChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.green,
  },
  subLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.ink,
    marginTop: 4,
  },
  mapLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: colors.paper,
  },
  mapLinkText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.green,
  },
  pathwayCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 12,
    backgroundColor: colors.surfaceMuted,
  },
  pathwayCost: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.green,
    marginBottom: 3,
  },
  pathwayTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.ink,
  },
  pathwayDesc: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.mutedText,
    marginTop: 3,
  },
  pathwayAction: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.green,
    marginTop: 6,
  },
  questionsBox: {
    backgroundColor: colors.selectedBg,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#d9e7d9',
    gap: 4,
  },
  questionsTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.ink,
    marginBottom: 2,
  },
  questionItem: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.ink,
  },
  testStatus: {
    marginTop: 10,
    fontSize: 12,
    lineHeight: 18,
    color: colors.green,
    fontWeight: '600',
  },
});
