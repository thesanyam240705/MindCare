import React, { useEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  DEFAULT_NOURISHMENT,
  IntentionCategory,
  IntentionItem,
  NourishmentState,
  loadIntentions,
  loadNourishment,
  saveIntentions,
  saveNourishment,
} from '../storage/mindcareStorage';
import { PageHeading } from '../components/MindCareUI';
import { colors, sharedStyles } from '../theme/mindcareTheme';

const CATEGORIES: Array<'All' | IntentionCategory> = ['All', 'Body', 'Mind', 'Rest', 'Connection'];
const ITEM_CATEGORIES: IntentionCategory[] = ['Body', 'Mind', 'Rest', 'Connection'];

const SUGGESTIONS: Array<{ id: string; text: string; category: IntentionCategory }> = [
  { id: 'sug-1', text: 'Step outside for 5 minutes of fresh air', category: 'Mind' },
  { id: 'sug-2', text: 'Gentle neck and shoulder stretch', category: 'Body' },
  { id: 'sug-3', text: 'Drink a soothing glass of warm water or tea', category: 'Body' },
  { id: 'sug-4', text: 'Send a quick caring thought or message to someone', category: 'Connection' },
  { id: 'sug-5', text: 'Put your phone away 20 minutes before bedtime', category: 'Rest' },
  { id: 'sug-6', text: 'Notice three pleasant things around you right now', category: 'Mind' },
];

export default function PlannerScreen() {
  const [intentions, setIntentions] = useState<IntentionItem[]>([]);
  const [nourishment, setNourishment] = useState<NourishmentState>(DEFAULT_NOURISHMENT);
  const [activeCategory, setActiveCategory] = useState<'All' | IntentionCategory>('All');
  const [customText, setCustomText] = useState('');
  const [customCategory, setCustomCategory] = useState<IntentionCategory>('Mind');

  useEffect(() => {
    loadIntentions().then(setIntentions);
    loadNourishment().then(setNourishment);
  }, []);

  async function updateIntentions(next: IntentionItem[]) {
    setIntentions(next);
    await saveIntentions(next);
  }

  async function updateNourishment(next: NourishmentState) {
    setNourishment(next);
    await saveNourishment(next);
  }

  function toggleIntention(id: number) {
    updateIntentions(
      intentions.map((item) => (item.id === id ? { ...item, done: !item.done } : item))
    );
  }

  function deleteIntention(id: number) {
    updateIntentions(intentions.filter((item) => item.id !== id));
  }

  function addCustomIntention() {
    const trimmed = customText.trim();
    if (!trimmed) return;
    updateIntentions([
      ...intentions,
      { id: Date.now(), text: trimmed, category: customCategory, done: false },
    ]);
    setCustomText('');
  }

  function addSuggestion(sug: { text: string; category: IntentionCategory }) {
    if (intentions.some((i) => i.text === sug.text)) return;
    updateIntentions([
      ...intentions,
      { id: Date.now() + Math.random(), text: sug.text, category: sug.category, done: false },
    ]);
  }

  function resetDay() {
    updateIntentions([]);
    updateNourishment({ water: 0, walk: false, quietTime: false, windDown: false });
  }

  const filtered =
    activeCategory === 'All'
      ? intentions
      : intentions.filter((i) => i.category === activeCategory);

  const completedCount = intentions.filter((i) => i.done).length;

  return (
    <ScrollView
      style={sharedStyles.screenContainer}
      contentContainerStyle={sharedStyles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <PageHeading
        eyebrow="Daily wellbeing"
        title="Gentle Self-Care Planner"
        description="A compassionate space to set small, manageable intentions for your day without guilt or pressure."
      />

      {/* Daily Nourishment Foundations */}
      <View style={sharedStyles.card}>
        <View style={styles.cardTopRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
            <View style={styles.iconBox}>
              <Ionicons name="heart-outline" size={20} color={colors.green} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Daily Nourishment</Text>
              <Text style={styles.cardSub}>Tiny check-ins for body and mind</Text>
            </View>
          </View>
          <TouchableOpacity style={styles.resetPill} onPress={resetDay}>
            <Ionicons name="refresh-outline" size={13} color={colors.mutedText} />
            <Text style={styles.resetText}>Reset day</Text>
          </TouchableOpacity>
        </View>

        {/* Hydration */}
        <View style={styles.habitCard}>
          <View style={styles.habitHeader}>
            <Ionicons name="water-outline" size={18} color="#458a69" />
            <View>
              <Text style={styles.habitTitle}>Hydration</Text>
              <Text style={styles.habitSub}>{nourishment.water} of 4 glasses</Text>
            </View>
          </View>
          <View style={styles.waterRow}>
            {[1, 2, 3, 4].map((step) => {
              const filled = nourishment.water >= step;
              return (
                <TouchableOpacity
                  key={step}
                  style={[styles.waterBtn, filled && styles.waterBtnFilled]}
                  onPress={() =>
                    updateNourishment({
                      ...nourishment,
                      water: nourishment.water >= step ? step - 1 : step,
                    })
                  }
                >
                  <Text style={[styles.waterBtnText, filled && { color: colors.green }]}>
                    {filled ? '✓' : step}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Toggles */}
        {[
          {
            key: 'walk' as const,
            icon: 'walk-outline' as const,
            title: 'Gentle Movement',
            doneText: 'Completed today',
            todoText: 'Stretch, stroll or walk',
          },
          {
            key: 'quietTime' as const,
            icon: 'sunny-outline' as const,
            title: 'Mindful Pause',
            doneText: 'Taken today',
            todoText: '5 quiet minutes without screens',
          },
          {
            key: 'windDown' as const,
            icon: 'moon-outline' as const,
            title: 'Bedtime Wind-down',
            doneText: 'Ready for rest',
            todoText: 'Dim lights & relax before sleep',
          },
        ].map((item) => {
          const active = nourishment[item.key];
          return (
            <TouchableOpacity
              key={item.key}
              style={[styles.toggleHabit, active && styles.toggleHabitActive]}
              onPress={() => updateNourishment({ ...nourishment, [item.key]: !active })}
              activeOpacity={0.8}
            >
              <View style={[styles.habitIconWrap, active && { backgroundColor: colors.mint }]}>
                <Ionicons
                  name={item.icon}
                  size={17}
                  color={active ? colors.green : colors.mutedText}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.habitTitle, active && { color: colors.green }]}>
                  {item.title}
                </Text>
                <Text style={styles.habitSub}>{active ? item.doneText : item.todoText}</Text>
              </View>
              <View style={[styles.circleCheck, active && styles.circleCheckActive]}>
                {active ? <Ionicons name="checkmark" size={12} color="#fff" /> : null}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Daily Intentions */}
      <View style={[sharedStyles.card, { marginTop: 14 }]}>
        <View style={styles.cardTopRow}>
          <View>
            <Text style={styles.cardTitle}>Today’s Intentions</Text>
            <Text style={styles.cardSub}>
              {completedCount} of {intentions.length} completed
            </Text>
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {CATEGORIES.map((cat) => {
            const active = activeCategory === cat;
            return (
              <TouchableOpacity
                key={cat}
                style={[styles.filterPill, active && styles.filterPillActive]}
                onPress={() => setActiveCategory(cat)}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>{cat}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Add custom intention */}
        <View style={styles.addBox}>
          <TextInput
            value={customText}
            onChangeText={setCustomText}
            placeholder="Add a gentle intention..."
            placeholderTextColor={colors.subtle}
            style={styles.input}
          />
          <View style={styles.catPickRow}>
            {ITEM_CATEGORIES.map((cat) => (
              <TouchableOpacity
                key={cat}
                style={[styles.miniCat, customCategory === cat && styles.miniCatActive]}
                onPress={() => setCustomCategory(cat)}
              >
                <Text
                  style={[
                    styles.miniCatText,
                    customCategory === cat && { color: colors.green, fontWeight: '700' },
                  ]}
                >
                  {cat}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity
            style={[sharedStyles.primaryButton, !customText.trim() && sharedStyles.primaryButtonDisabled]}
            disabled={!customText.trim()}
            onPress={addCustomIntention}
          >
            <Ionicons name="add" size={18} color="#fff" />
            <Text style={sharedStyles.primaryButtonText}>Add intention</Text>
          </TouchableOpacity>
        </View>

        {/* Intention items */}
        <View style={{ marginTop: 14, gap: 8 }}>
          {filtered.length === 0 ? (
            <Text style={styles.emptyText}>No intentions in this view yet. Add one above or pick a gentle suggestion below.</Text>
          ) : (
            filtered.map((item) => (
              <View key={item.id} style={[styles.intentionRow, item.done && styles.intentionRowDone]}>
                <TouchableOpacity
                  style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}
                  onPress={() => toggleIntention(item.id)}
                >
                  <View style={[styles.circleCheck, item.done && styles.circleCheckActive]}>
                    {item.done ? <Ionicons name="checkmark" size={12} color="#fff" /> : null}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.intentionText, item.done && styles.intentionTextDone]}>
                      {item.text}
                    </Text>
                    <Text style={styles.intentionCat}>{item.category}</Text>
                  </View>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => deleteIntention(item.id)} hitSlop={8}>
                  <Ionicons name="trash-outline" size={17} color={colors.subtle} />
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>
      </View>

      {/* Quick Suggestions */}
      <View style={[sharedStyles.card, { marginTop: 14 }]}>
        <Text style={sharedStyles.eyebrow}>Gentle ideas</Text>
        <Text style={styles.cardTitle}>Tap to add for today</Text>
        <View style={{ gap: 8, marginTop: 12 }}>
          {SUGGESTIONS.map((sug) => {
            const added = intentions.some((i) => i.text === sug.text);
            return (
              <TouchableOpacity
                key={sug.id}
                style={[styles.sugRow, added && { opacity: 0.55 }]}
                disabled={added}
                onPress={() => addSuggestion(sug)}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.sugText}>{sug.text}</Text>
                  <Text style={styles.intentionCat}>{sug.category}</Text>
                </View>
                <Ionicons
                  name={added ? 'checkmark-circle' : 'add-circle-outline'}
                  size={20}
                  color={colors.green}
                />
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.paleGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.ink,
  },
  cardSub: {
    fontSize: 12,
    color: colors.mutedText,
    marginTop: 2,
  },
  resetPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  resetText: {
    fontSize: 11,
    color: colors.mutedText,
    fontWeight: '600',
  },
  habitCard: {
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
  },
  habitHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginBottom: 10,
  },
  habitTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.ink,
  },
  habitSub: {
    fontSize: 11,
    color: colors.mutedText,
  },
  waterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  waterBtn: {
    flex: 1,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  waterBtnFilled: {
    borderColor: colors.green,
    backgroundColor: colors.mint,
  },
  waterBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#9cb0a2',
  },
  toggleHabit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 13,
    marginTop: 8,
  },
  toggleHabitActive: {
    backgroundColor: colors.selectedBg,
    borderColor: colors.selectedBorder,
  },
  habitIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.soft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleCheck: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleCheckActive: {
    borderColor: colors.green,
    backgroundColor: colors.green,
  },
  filterRow: {
    gap: 8,
    paddingBottom: 12,
  },
  filterPill: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: colors.paper,
  },
  filterPillActive: {
    borderColor: colors.selectedBorder,
    backgroundColor: colors.paleGreen,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.mutedText,
  },
  filterTextActive: {
    color: colors.green,
    fontWeight: '700',
  },
  addBox: {
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
    paddingTop: 12,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontSize: 14,
    color: colors.ink,
    backgroundColor: colors.paper,
  },
  catPickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  miniCat: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
  miniCatActive: {
    borderColor: colors.selectedBorder,
    backgroundColor: colors.selectedBg,
  },
  miniCatText: {
    fontSize: 11,
    color: colors.mutedText,
  },
  emptyText: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.mutedText,
  },
  intentionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.paper,
  },
  intentionRowDone: {
    backgroundColor: colors.surfaceMuted,
  },
  intentionText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.ink,
  },
  intentionTextDone: {
    textDecorationLine: 'line-through',
    color: colors.subtle,
  },
  intentionCat: {
    fontSize: 11,
    color: colors.subtle,
    marginTop: 2,
  },
  sugRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sugText: {
    fontSize: 13,
    color: colors.ink,
    fontWeight: '500',
  },
});
