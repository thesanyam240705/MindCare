import React, { useEffect, useState } from 'react';
import {
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { checkApiHealth, getDefaultApiBaseUrl, resolveApiBaseUrl } from '../config/api';
import { saveApiUrl } from '../storage/mindcareStorage';
import { PageHeading } from '../components/MindCareUI';
import { colors, sharedStyles } from '../theme/mindcareTheme';

export default function SupportScreen({
  onClose,
  onApiStatusChange,
}: {
  onClose: () => void;
  onApiStatusChange: (connected: boolean) => void;
}) {
  const [apiInput, setApiInput] = useState('');
  const [testResult, setTestResult] = useState<string>('');

  useEffect(() => {
    resolveApiBaseUrl().then(setApiInput);
  }, []);

  async function handleSaveAndTest() {
    setTestResult('Checking connection...');
    await saveApiUrl(apiInput);
    try {
      const health = await checkApiHealth();
      onApiStatusChange(true);
      setTestResult(
        `Connected (${health.service}). NLP model ready: ${health.model_ready ? 'Yes' : 'Not trained yet'}`
      );
    } catch (err) {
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
        eyebrow="Support and resources"
        title="You do not have to handle everything alone."
        description="Reaching out can be a meaningful next step. Consider contacting someone you trust or a qualified mental-health professional."
      />

      <View style={[sharedStyles.card, styles.emphasizedCard]}>
        <View style={styles.rowHeader}>
          <View style={styles.iconBox}>
            <Ionicons name="people-outline" size={20} color={colors.green} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>Start with a trusted person</Text>
            <Text style={styles.cardDesc}>
              You could tell a friend, family member, mentor, or someone else you trust how you
              have been feeling and what kind of support would help.
            </Text>
          </View>
        </View>
      </View>

      <View style={[sharedStyles.card, { marginTop: 12 }]}>
        <View style={styles.rowHeader}>
          <View style={styles.iconBox}>
            <Ionicons name="chatbubbles-outline" size={20} color={colors.green} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>Professional mental-health support</Text>
            <Text style={styles.cardDesc}>
              A qualified mental-health professional can help you understand what you are
              experiencing. If you are at a university, you can also contact its counselling or
              student-wellbeing office.
            </Text>
          </View>
        </View>
      </View>

      <View style={[sharedStyles.card, { marginTop: 12 }]}>
        <View style={styles.rowHeader}>
          <View style={styles.iconBox}>
            <Ionicons name="shield-checkmark-outline" size={20} color={colors.green} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>Urgent support in India</Text>
            <Text style={styles.cardDesc}>
              Starting points for urgent help, not a replacement for in-person care.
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
            <Text style={styles.helplineSub}>Government of India mental-health support</Text>
          </View>
          <Text style={styles.helplineNum}>14416</Text>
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
        <TouchableOpacity style={sharedStyles.primaryButton} onPress={handleSaveAndTest}>
          <Ionicons name="cloud-done-outline" size={16} color="#fff" />
          <Text style={sharedStyles.primaryButtonText}>Save & Test Connection</Text>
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
    marginBottom: 12,
  },
  testStatus: {
    marginTop: 10,
    fontSize: 12,
    lineHeight: 18,
    color: colors.green,
    fontWeight: '600',
  },
});
