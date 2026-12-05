import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PageHeading } from '../components/MindCareUI';
import { colors, sharedStyles } from '../theme/mindcareTheme';

const PHASES = ['Breathe in gently', 'Hold softly', 'Breathe out slowly', 'Pause'];

export default function ToolkitScreen() {
  const [breathing, setBreathing] = useState(false);
  const [phase, setPhase] = useState('Ready when you are');
  const [exercise, setExercise] = useState<'breathing' | 'grounding' | 'kindness'>('breathing');
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!breathing || exercise !== 'breathing') {
      setPhase('Ready when you are');
      Animated.timing(scale, { toValue: 1, duration: 350, useNativeDriver: true }).start();
      return undefined;
    }

    let index = 0;
    const applyPhase = (currentPhase: string) => {
      setPhase(currentPhase);
      const targetScale =
        currentPhase === 'Breathe in gently' || currentPhase === 'Hold softly' ? 1.12 : 0.96;
      Animated.timing(scale, {
        toValue: targetScale,
        duration: 1800,
        useNativeDriver: true,
      }).start();
    };

    applyPhase(PHASES[0]);
    const timer = setInterval(() => {
      index = (index + 1) % PHASES.length;
      applyPhase(PHASES[index]);
    }, 4000);

    return () => clearInterval(timer);
  }, [breathing, exercise, scale]);

  function selectExercise(next: 'grounding' | 'kindness') {
    setBreathing(false);
    setExercise(next);
  }

  return (
    <ScrollView
      style={sharedStyles.screenContainer}
      contentContainerStyle={sharedStyles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <PageHeading
        eyebrow="Calm toolkit"
        title="A small pause can help."
        description="Choose a simple activity and move at your own pace. You can stop whenever you need to."
      />

      {/* Gentle Breathing */}
      <View style={sharedStyles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.iconBox}>
            <Ionicons name="leaf-outline" size={20} color={colors.green} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>Gentle breathing</Text>
            <Text style={styles.cardDesc}>
              Try a slow, comfortable breathing rhythm for a minute or two.
            </Text>
          </View>
        </View>

        <Animated.View
          style={[
            styles.breathCircle,
            {
              backgroundColor: breathing ? colors.mint : colors.soft,
              transform: [{ scale }],
            },
          ]}
        >
          <Ionicons name="leaf-outline" size={26} color={colors.green} />
          <Text style={styles.breathPhase}>{phase}</Text>
        </Animated.View>

        <TouchableOpacity
          style={sharedStyles.primaryButton}
          onPress={() => {
            setExercise('breathing');
            setBreathing((b) => !b);
          }}
          activeOpacity={0.85}
        >
          <Ionicons name={breathing ? 'pause' : 'play'} size={16} color="#fff" />
          <Text style={sharedStyles.primaryButtonText}>
            {breathing ? 'Pause exercise' : 'Start breathing'}
          </Text>
        </TouchableOpacity>
        <Text style={styles.helperNote}>
          Keep the breath comfortable. Stop if you feel dizzy or uncomfortable.
        </Text>
      </View>

      {/* Grounding 5-4-3-2-1 */}
      <View style={[sharedStyles.card, { marginTop: 14 }]}>
        <View style={styles.cardHeader}>
          <View style={styles.iconBox}>
            <Ionicons name="sparkles-outline" size={20} color={colors.green} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>Grounding: notice five things</Text>
            <Text style={styles.cardDesc}>
              Bring your attention gently to the space around you.
            </Text>
          </View>
        </View>

        <View style={{ gap: 8, marginBottom: 14 }}>
          {[
            '1. Notice five things you can see.',
            '2. Notice four things you can feel.',
            '3. Notice three things you can hear.',
            '4. Notice two things you can smell.',
            '5. Notice one thing you can taste.',
          ].map((line) => (
            <Text key={line} style={styles.groundingLine}>
              {line}
            </Text>
          ))}
        </View>

        <TouchableOpacity
          style={sharedStyles.primaryButton}
          onPress={() => selectExercise('grounding')}
        >
          <Text style={sharedStyles.primaryButtonText}>Choose grounding</Text>
          <Ionicons name="checkmark" size={16} color="#fff" />
        </TouchableOpacity>

        {exercise === 'grounding' ? (
          <Text style={styles.activeFeedback}>
            Take your time with each step. You can skip anything that does not feel comfortable.
          </Text>
        ) : null}
      </View>

      {/* Kind Note */}
      <View style={[sharedStyles.card, { marginTop: 14 }]}>
        <View style={styles.cardHeader}>
          <View style={styles.iconBox}>
            <Ionicons name="chatbubble-ellipses-outline" size={20} color={colors.green} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>A kind note to yourself</Text>
            <Text style={styles.cardDesc}>
              Try speaking to yourself as you would speak to someone you care about.
            </Text>
          </View>
        </View>

        <View style={styles.quoteBox}>
          <Text style={styles.quoteText}>
            “I am allowed to take this one step at a time. I do not have to have every answer right now.”
          </Text>
        </View>

        <TouchableOpacity
          style={sharedStyles.primaryButton}
          onPress={() => selectExercise('kindness')}
        >
          <Text style={sharedStyles.primaryButtonText}>Take a moment</Text>
          <Ionicons name="heart-outline" size={16} color="#fff" />
        </TouchableOpacity>

        {exercise === 'kindness' ? (
          <Text style={styles.activeFeedback}>
            Pause for a few breaths and choose words that feel genuine to you.
          </Text>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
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
  cardDesc: {
    fontSize: 12,
    lineHeight: 17,
    color: colors.mutedText,
    marginTop: 2,
  },
  breathCircle: {
    width: 156,
    height: 156,
    borderRadius: 78,
    borderWidth: 1,
    borderColor: '#d4e5d5',
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    marginVertical: 18,
  },
  breathPhase: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: '700',
    color: colors.green,
    textAlign: 'center',
  },
  helperNote: {
    fontSize: 11,
    lineHeight: 16,
    color: colors.mutedText,
    marginTop: 10,
  },
  groundingLine: {
    fontSize: 13,
    lineHeight: 20,
    color: '#5e7064',
  },
  quoteBox: {
    backgroundColor: '#f4f7f1',
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
  },
  quoteText: {
    fontSize: 14,
    lineHeight: 22,
    color: '#4e6558',
  },
  activeFeedback: {
    marginTop: 10,
    fontSize: 12,
    lineHeight: 18,
    color: colors.green,
    fontWeight: '600',
  },
});
