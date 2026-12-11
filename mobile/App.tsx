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
  { key: 'Dashboard', label: 'Dashboard', icon: 'grid-outline', activeIcon: 'grid' },
  { key: 'Journal', label: 'Journal', icon: 'book-outline', activeIcon: 'book' },
  { key: 'Planner', label: 'Planner', icon: 'calendar-outline', activeIcon: 'calendar' },
  { key: 'Toolkit', label: 'Toolkit', icon: 'leaf-outline', activeIcon: 'leaf' },
];

function MindCareShell() {
  const [activeTab, setActiveTab] = useState<TabName>('CheckIn');
  const [showSupportPage, setShowSupportPage] = useState(false);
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
        onOpenSupport={() => setShowSupportPage(true)}
      />

      <View style={styles.content}>
        {showSupportPage ? (
          <SupportScreen
            onClose={() => setShowSupportPage(false)}
            onApiStatusChange={setApiConnected}
            initialConcerns={careConcerns}
          />
        ) : activeTab === 'CheckIn' ? (
          <HomeScreen onOpenSafety={() => setShowSafetyModal(true)} />
        ) : activeTab === 'Dashboard' ? (
          <DashboardScreen onNavigate={setActiveTab} refreshToken={refreshToken} />
        ) : activeTab === 'Journal' ? (
          <JournalScreen
            onEntriesChanged={() => setRefreshToken((n) => n + 1)}
            onOpenCareFinder={(concerns) => {
              setCareConcerns(concerns);
              setShowSupportPage(true);
            }}
            onNavigateTab={(tab) => setActiveTab(tab)}
          />
        ) : activeTab === 'Planner' ? (
          <PlannerScreen />
        ) : (
          <ToolkitScreen />
        )}
      </View>

      {!showSupportPage && <DisclaimerFooter />}

      {!showSupportPage && (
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
                  size={20}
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
    paddingHorizontal: 6,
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
    fontSize: 10,
    fontWeight: '600',
    color: colors.mutedText,
  },
  tabLabelActive: {
    color: colors.green,
    fontWeight: '700',
  },
});
