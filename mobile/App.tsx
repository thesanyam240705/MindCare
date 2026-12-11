import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { checkApiHealth } from './src/config/api';
import {
  DisclaimerFooter,
  MindCareHeader,
  SafetyModal,
} from './src/components/MindCareUI';
import HomeScreen from './src/screens/HomeScreen';
import LanguageSignalScreen from './src/screens/LanguageSignalScreen';
import ResearchLabScreen from './src/screens/ResearchLabScreen';
import DashboardScreen, { TabName } from './src/screens/DashboardScreen';
import JournalScreen from './src/screens/JournalScreen';
import PlannerScreen from './src/screens/PlannerScreen';
import ToolkitScreen from './src/screens/ToolkitScreen';
import SupportScreen from './src/screens/SupportScreen';
import { colors } from './src/theme/mindcareTheme';

const TABS: Array<{
  key: TabName;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
}> = [
  { key: 'CheckIn', label: 'Check-in', icon: 'pulse-outline', activeIcon: 'pulse' },
  { key: 'XAI', label: 'XAI', icon: 'analytics-outline', activeIcon: 'analytics' },
  { key: 'Dashboard', label: 'Dashboard', icon: 'grid-outline', activeIcon: 'grid' },
  { key: 'Journal', label: 'Journal', icon: 'book-outline', activeIcon: 'book' },
  { key: 'Planner', label: 'Planner', icon: 'calendar-outline', activeIcon: 'calendar' },
  { key: 'Toolkit', label: 'Toolkit', icon: 'leaf-outline', activeIcon: 'leaf' },
];

function MindCareShell() {
  const [activeTab, setActiveTab] = useState<TabName>('CheckIn');
  const [overlayPage, setOverlayPage] = useState<'none' | 'support' | 'research'>('none');
  const [careConcerns, setCareConcerns] = useState<string[]>([]);
  const [showSafetyModal, setShowSafetyModal] = useState(false);
  const [apiConnected, setApiConnected] = useState<boolean | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);

  useEffect(() => {
    checkApiHealth()
      .then(() => setApiConnected(true))
      .catch(() => setApiConnected(false));
  }, []);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <StatusBar style="dark" />
      <MindCareHeader
        apiConnected={apiConnected}
        onOpenResearchLab={() => setOverlayPage('research')}
        onOpenSupport={() => setOverlayPage('support')}
      />

      <View style={styles.content}>
        {overlayPage === 'support' ? (
          <SupportScreen
            onClose={() => setOverlayPage('none')}
            onApiStatusChange={setApiConnected}
            initialConcerns={careConcerns}
          />
        ) : overlayPage === 'research' ? (
          <ResearchLabScreen
            onBack={() => setOverlayPage('none')}
            onOpenXai={() => {
              setOverlayPage('none');
              setActiveTab('XAI');
            }}
          />
        ) : activeTab === 'CheckIn' ? (
          <HomeScreen onOpenSafety={() => setShowSafetyModal(true)} />
        ) : activeTab === 'XAI' ? (
          <LanguageSignalScreen
            onOpenResearchLab={() => setOverlayPage('research')}
            onOpenSupport={() => setOverlayPage('support')}
            onOpenCareFinder={(concerns) => {
              setCareConcerns(concerns);
              setOverlayPage('support');
            }}
            onNavigateTab={(tab) => setActiveTab(tab)}
            onInsightsSaved={() => setRefreshToken((n) => n + 1)}
          />
        ) : activeTab === 'Dashboard' ? (
          <DashboardScreen
            onNavigate={setActiveTab}
            onOpenResearchLab={() => setOverlayPage('research')}
            refreshToken={refreshToken}
          />
        ) : activeTab === 'Journal' ? (
          <JournalScreen
            onEntriesChanged={() => setRefreshToken((n) => n + 1)}
            onOpenCareFinder={(concerns) => {
              setCareConcerns(concerns);
              setOverlayPage('support');
            }}
            onNavigateTab={(tab) => setActiveTab(tab)}
          />
        ) : activeTab === 'Planner' ? (
          <PlannerScreen />
        ) : (
          <ToolkitScreen />
        )}
      </View>

      {overlayPage === 'none' && <DisclaimerFooter />}

      {overlayPage === 'none' && (
        <View style={styles.tabBar}>
          {TABS.map((tab) => {
            const focused = activeTab === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.tabItem, focused && styles.tabItemActive]}
                onPress={() => setActiveTab(tab.key)}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={focused ? tab.activeIcon : tab.icon}
                  size={19}
                  color={focused ? colors.green : colors.mutedText}
                />
                <Text style={[styles.tabLabel, focused && styles.tabLabelActive]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      <SafetyModal visible={showSafetyModal} onClose={() => setShowSafetyModal(false)} />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <MindCareShell />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.paper,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: 4,
    paddingVertical: 6,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    borderRadius: 12,
    gap: 3,
  },
  tabItemActive: {
    backgroundColor: colors.paleGreen,
  },
  tabLabel: {
    fontSize: 9.5,
    fontWeight: '600',
    color: colors.mutedText,
  },
  tabLabelActive: {
    color: colors.green,
    fontWeight: '700',
  },
});
