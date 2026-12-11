import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getResearchMetrics, ResearchMetricsResult } from '../config/api';
import { PageHeading } from '../components/MindCareUI';
import { colors, sharedStyles } from '../theme/mindcareTheme';

const WARM_ACCENT = '#9a6220';

function formatPct(value?: number): string {
  if (typeof value !== 'number' || Number.isNaN(value)) return '—';
  return `${(value * 100).toFixed(2)}%`;
}

export default function ResearchLabScreen({
  onBack,
  onOpenXai,
}: {
  onBack: () => void;
  onOpenXai: () => void;
}) {
  const [data, setData] = useState<ResearchMetricsResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadMetrics = useCallback(async () => {
    setError('');
    try {
      const payload = await getResearchMetrics();
      setData(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Research Lab metrics.');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMetrics();
  }, [loadMetrics]);

  async function onRefresh() {
    setRefreshing(true);
    await loadMetrics();
    setRefreshing(false);
  }

  const cmLabels = data?.confusion_matrix?.labels || [];
  const cmMatrix = data?.confusion_matrix?.matrix || [];
  const report = data?.performance?.classification_report || {};
  const classes = data?.experiment?.classes || [];
  const topTerms = data?.top_terms_per_class || {};
  const arch = data?.model_architecture;

  const stressTerms = topTerms.stress || [];
  const nonStressTerms = topTerms.non_stress || [];
  const maxTermWeight = Math.max(
    0.001,
    ...stressTerms.map((t) => Math.abs(t.weight)),
    ...nonStressTerms.map((t) => Math.abs(t.weight))
  );

  return (
    <ScrollView
      style={sharedStyles.screenContainer}
      contentContainerStyle={sharedStyles.scrollContent}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.green} />}
      showsVerticalScrollIndicator={false}
    >
      <TouchableOpacity style={styles.backRow} onPress={onBack}>
        <Ionicons name="arrow-back" size={17} color={colors.green} />
        <Text style={styles.backText}>Back to workspace</Text>
      </TouchableOpacity>

      <PageHeading
        eyebrow="MindCare Research Lab"
        title="Model evaluation & boundaries."
        description="Live benchmarks loaded from ml/artifacts/metrics.json and model.joblib. Zero personal user entries appear here."
      />

      {loading ? (
        <View style={[sharedStyles.card, { alignItems: 'center', paddingVertical: 32 }]}>
          <ActivityIndicator size="small" color={colors.green} />
          <Text style={[styles.bodyCopy, { marginTop: 10 }]}>Loading Research Lab metrics…</Text>
        </View>
      ) : error ? (
        <View style={[sharedStyles.card, styles.errorCard]}>
          <Text style={styles.errorTitle}>Research metrics unavailable</Text>
          <Text style={styles.errorCopy}>{error}</Text>
          <TouchableOpacity
            style={[sharedStyles.primaryButton, { marginTop: 12 }]}
            onPress={() => {
              setLoading(true);
              loadMetrics();
            }}
          >
            <Ionicons name="refresh-outline" size={16} color="#fff" />
            <Text style={sharedStyles.primaryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : data ? (
        <View style={{ gap: 14 }}>
          <View style={[sharedStyles.card, { backgroundColor: '#f5faf5' }]}>
            <Text style={sharedStyles.eyebrow}>Research objective</Text>
            <Text style={styles.cardHeading}>{data.experiment.research_focus}</Text>
            <Text style={styles.bodyCopy}>
              {data.experiment.dataset_citation} · Split: {data.experiment.split_mode} (
              {data.experiment.train_file || 'train'} / {data.experiment.test_file || 'test'}).
            </Text>
            <TouchableOpacity style={[sharedStyles.primaryButton, { marginTop: 12 }]} onPress={onOpenXai}>
              <Text style={sharedStyles.primaryButtonText}>Test live XAI inference</Text>
              <Ionicons name="arrow-forward" size={16} color="#fff" />
            </TouchableOpacity>
          </View>

          <View style={styles.kpiGrid}>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>Accuracy</Text>
              <Text style={styles.kpiVal}>{formatPct(data.performance.accuracy)}</Text>
              <Text style={styles.kpiSub}>{data.experiment.test_samples} test samples</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>Macro F1</Text>
              <Text style={styles.kpiVal}>{formatPct(data.performance.macro_f1)}</Text>
              <Text style={styles.kpiSub}>Mean across classes</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>Weighted F1</Text>
              <Text style={styles.kpiVal}>{formatPct(data.performance.weighted_f1)}</Text>
              <Text style={styles.kpiSub}>Support-weighted</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>Train samples</Text>
              <Text style={styles.kpiVal}>{String(data.experiment.train_samples ?? '—')}</Text>
              <Text style={styles.kpiSub}>{classes.join(' vs ')}</Text>
            </View>
          </View>

          {/* Confusion Matrix */}
          <View style={sharedStyles.card}>
            <Text style={sharedStyles.eyebrow}>Held-out confusion matrix</Text>
            <Text style={styles.cardHeading}>Actual vs. predicted dataset labels</Text>
            <View style={styles.cmHeader}>
              <Text style={styles.cmAxis}>Actual \ Pred</Text>
              {cmLabels.map((lbl) => (
                <Text key={lbl} style={styles.cmColTitle}>{lbl}</Text>
              ))}
            </View>
            {cmMatrix.map((row, rIdx) => {
              const rowSum = row.reduce((acc, v) => acc + Number(v || 0), 0);
              return (
                <View key={cmLabels[rIdx] || rIdx} style={styles.cmRow}>
                  <Text style={styles.cmRowLabel}>{cmLabels[rIdx]}</Text>
                  {row.map((count, cIdx) => {
                    const diag = rIdx === cIdx;
                    const pct = rowSum > 0 ? Math.round((Number(count) / rowSum) * 1000) / 10 : 0;
                    return (
                      <View
                        key={`${rIdx}-${cIdx}`}
                        style={[
                          styles.cmCell,
                          {
                            backgroundColor: diag ? '#edf6ee' : '#fcf4ea',
                            borderColor: diag ? '#bfd8c3' : '#ebd9c8',
                          },
                        ]}
                      >
                        <Text style={[styles.cmCount, { color: diag ? colors.green : WARM_ACCENT }]}>
                          {count}
                        </Text>
                        <Text style={styles.cmPct}>{pct}%</Text>
                      </View>
                    );
                  })}
                </View>
              );
            })}
          </View>

          {/* Per-Class Metrics */}
          <View style={sharedStyles.card}>
            <Text style={sharedStyles.eyebrow}>Per-class performance</Text>
            <View style={{ gap: 10 }}>
              {classes.map((cls) => {
                const row = report[cls] || {};
                return (
                  <View key={cls} style={styles.classBox}>
                    <View style={styles.classTop}>
                      <Text style={styles.classTitle}>{cls}</Text>
                      <Text style={styles.classSupport}>Support: {row.support ?? '—'}</Text>
                    </View>
                    <View style={styles.classCols}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.kpiLabel}>Precision</Text>
                        <Text style={styles.classMetric}>{formatPct(row.precision)}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.kpiLabel}>Recall</Text>
                        <Text style={styles.classMetric}>{formatPct(row.recall)}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.kpiLabel}>F1-score</Text>
                        <Text style={[styles.classMetric, { color: colors.green }]}>
                          {formatPct(row['f1-score'])}
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Live Model Architecture */}
          {arch ? (
            <View style={sharedStyles.card}>
              <Text style={sharedStyles.eyebrow}>Serialized pipeline inspection</Text>
              <Text style={styles.cardHeading}>TF-IDF + LinearSVC configuration</Text>
              <View style={{ gap: 8 }}>
                {arch.vectorizers.map((vec) => (
                  <View key={vec.name} style={styles.classBox}>
                    <Text style={styles.classTitle}>TF-IDF branch: {vec.name}</Text>
                    <Text style={styles.bodyCopy}>
                      Analyzer: {vec.analyzer} · N-grams: {JSON.stringify(vec.ngram_range)} · Vocab:{' '}
                      {vec.fitted_vocabulary_size.toLocaleString()}
                    </Text>
                  </View>
                ))}
                {arch.classifier ? (
                  <View style={styles.classBox}>
                    <Text style={styles.classTitle}>Classifier: {arch.classifier.type}</Text>
                    <Text style={styles.bodyCopy}>
                      Features: {arch.classifier.total_features?.toLocaleString()} · C={arch.classifier.C} ·
                      Intercept: {arch.classifier.intercept} · Probabilities:{' '}
                      {arch.classifier.supports_probabilities ? 'Supported' : 'Unsupported (margin only)'}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>
          ) : null}

          {/* Global Top Terms */}
          <View style={sharedStyles.card}>
            <Text style={sharedStyles.eyebrow}>Global linear weights</Text>
            <Text style={styles.cardHeading}>Top weighted word n-grams in metrics.json</Text>
            <Text style={[styles.bodyCopy, { marginBottom: 10 }]}>
              Top global “stress” terms:
            </Text>
            <View style={{ gap: 7, marginBottom: 14 }}>
              {stressTerms.slice(0, 6).map((item) => (
                <View key={`s-${item.term}`} style={styles.termRow}>
                  <Text style={styles.termName}>{item.term}</Text>
                  <View style={styles.termBarTrack}>
                    <View
                      style={[
                        styles.termBarFill,
                        {
                          width: `${Math.max(10, Math.round((Math.abs(item.weight) / maxTermWeight) * 100))}%`,
                          backgroundColor: '#c9853b',
                        },
                      ]}
                    />
                  </View>
                  <Text style={styles.termVal}>{item.weight.toFixed(3)}</Text>
                </View>
              ))}
            </View>

            <Text style={[styles.bodyCopy, { marginBottom: 10 }]}>
              Top global “non_stress” terms (magnitude):
            </Text>
            <View style={{ gap: 7 }}>
              {nonStressTerms.slice(0, 6).map((item) => (
                <View key={`n-${item.term}`} style={styles.termRow}>
                  <Text style={styles.termName}>{item.term}</Text>
                  <View style={styles.termBarTrack}>
                    <View
                      style={[
                        styles.termBarFill,
                        {
                          width: `${Math.max(10, Math.round((Math.abs(item.weight) / maxTermWeight) * 100))}%`,
                          backgroundColor: '#4e8a6b',
                        },
                      ]}
                    />
                  </View>
                  <Text style={styles.termVal}>{item.weight.toFixed(3)}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Limitations */}
          <View style={[sharedStyles.card, { backgroundColor: colors.surfaceMuted }]}>
            <Text style={sharedStyles.eyebrow}>Limitations &amp; ethical scope</Text>
            <View style={{ gap: 6 }}>
              {data.limitations.map((lim) => (
                <Text key={lim} style={styles.limItem}>• {lim}</Text>
              ))}
            </View>
            <Text style={[styles.kpiSub, { marginTop: 10 }]}>{data.disclaimer}</Text>
          </View>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  backRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
  backText: { fontSize: 13, fontWeight: '700', color: colors.green },
  cardHeading: { fontSize: 17, fontWeight: '700', color: colors.heading, marginBottom: 6 },
  bodyCopy: { fontSize: 12.5, lineHeight: 19, color: colors.ink },
  errorCard: { backgroundColor: colors.dangerBg, borderColor: colors.dangerBorder },
  errorTitle: { fontSize: 15, fontWeight: '700', color: colors.danger, marginBottom: 4 },
  errorCopy: { fontSize: 12.5, lineHeight: 18, color: colors.danger },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: {
    width: '48%',
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 14,
  },
  kpiLabel: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase', color: colors.mutedText },
  kpiVal: { fontSize: 22, fontWeight: '800', color: colors.heading, marginTop: 4 },
  kpiSub: { fontSize: 11, color: colors.mutedText, marginTop: 3 },
  cmHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6, marginBottom: 6 },
  cmAxis: { width: 78, fontSize: 11, fontWeight: '700', color: colors.mutedText },
  cmColTitle: { flex: 1, textAlign: 'center', fontSize: 11.5, fontWeight: '700', color: colors.ink },
  cmRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  cmRowLabel: { width: 78, fontSize: 11.5, fontWeight: '700', color: colors.ink },
  cmCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  cmCount: { fontSize: 18, fontWeight: '800' },
  cmPct: { fontSize: 10.5, color: colors.mutedText, marginTop: 2 },
  classBox: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  classTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  classTitle: { fontSize: 13, fontWeight: '700', color: colors.ink, marginBottom: 3 },
  classSupport: { fontSize: 11, color: colors.mutedText },
  classCols: { flexDirection: 'row', gap: 8 },
  classMetric: { fontSize: 14, fontWeight: '700', color: colors.ink, marginTop: 2 },
  termRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  termName: { width: 78, fontSize: 11.5, fontWeight: '700', color: colors.ink },
  termBarTrack: { flex: 1, height: 7, borderRadius: 999, backgroundColor: '#eaf0ea', overflow: 'hidden' },
  termBarFill: { height: '100%', borderRadius: 999 },
  termVal: { width: 44, textAlign: 'right', fontSize: 11, color: colors.mutedText },
  limItem: { fontSize: 12, lineHeight: 18, color: colors.ink },
});
