import React from 'react';
import {
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, sharedStyles } from '../theme/mindcareTheme';

interface HeaderProps {
  apiConnected: boolean | null;
  onOpenSupport: () => void;
}

export function MindCareHeader({
  apiConnected,
  onOpenSupport,
  onOpenResearchLab,
}: HeaderProps & { onOpenResearchLab?: () => void }) {
  return (
    <View style={styles.topbar}>
      <View style={styles.brandRow}>
        <View style={styles.brandIcon}>
          <Ionicons name="leaf-outline" size={19} color={colors.green} />
        </View>
        <Text style={styles.brandText}>
          mindcare<Text style={styles.brandDot}>.</Text>
        </Text>
        <View
          style={[
            styles.statusBadge,
            apiConnected === true
              ? styles.statusOk
              : apiConnected === false
                ? styles.statusOffline
                : styles.statusChecking,
          ]}
        >
          <View
            style={[
              styles.statusDot,
              {
                backgroundColor:
                  apiConnected === true
                    ? '#4d8c62'
                    : apiConnected === false
                      ? '#c47b35'
                      : '#9aa89f',
              },
            ]}
          />
          <Text style={styles.statusText}>
            {apiConnected === true ? 'API live' : apiConnected === false ? 'Offline' : 'Checking'}
          </Text>
        </View>
      </View>

      <View style={styles.headerActions}>
        {onOpenResearchLab ? (
          <TouchableOpacity
            style={styles.labPill}
            onPress={onOpenResearchLab}
            activeOpacity={0.8}
            accessibilityLabel="Open Research Lab metrics"
          >
            <Ionicons name="flask-outline" size={14} color={colors.green} />
            <Text style={styles.supportPillText}>Lab</Text>
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity
          style={styles.supportPill}
          onPress={onOpenSupport}
          activeOpacity={0.8}
          accessibilityLabel="Get support and server settings"
        >
          <Ionicons name="heart-outline" size={15} color={colors.green} />
          <Text style={styles.supportPillText}>Support</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export function PageHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <View style={{ marginBottom: 4 }}>
      <Text style={sharedStyles.eyebrow}>{eyebrow}</Text>
      <Text style={sharedStyles.pageTitle}>{title}</Text>
      <Text style={sharedStyles.pageDescription}>{description}</Text>
    </View>
  );
}

export function SafetyModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
          <TouchableOpacity style={styles.modalClose} onPress={onClose} accessibilityLabel="Close support modal">
            <Ionicons name="close" size={20} color={colors.muted} />
          </TouchableOpacity>

          <View style={styles.modalIcon}>
            <Ionicons name="heart-half-outline" size={24} color={colors.green} />
          </View>
          <Text style={sharedStyles.eyebrow}>You deserve support</Text>
          <Text style={styles.modalTitle}>Let’s focus on your safety first.</Text>
          <Text style={styles.modalCopy}>
            MindCare is not an emergency service. If you may act on thoughts of harming yourself or
            someone else, or you are in immediate danger, contact emergency services or go to the
            nearest emergency department.
          </Text>

          <TouchableOpacity
            style={styles.resourceRow}
            onPress={() => Linking.openURL('tel:112')}
            activeOpacity={0.75}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.resourceTitle}>India emergency response</Text>
              <Text style={styles.resourceSub}>For immediate danger or urgent emergency help</Text>
            </View>
            <View style={styles.resourceNumberWrap}>
              <Text style={styles.resourceNumber}>112</Text>
              <Ionicons name="arrow-forward" size={14} color={colors.green} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.resourceRow}
            onPress={() => Linking.openURL('tel:14416')}
            activeOpacity={0.75}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.resourceTitle}>Tele-MANAS mental health support</Text>
              <Text style={styles.resourceSub}>Government of India mental health helpline</Text>
            </View>
            <View style={styles.resourceNumberWrap}>
              <Text style={styles.resourceNumber}>14416</Text>
              <Ionicons name="arrow-forward" size={14} color={colors.green} />
            </View>
          </TouchableOpacity>

          <Text style={styles.tinyNote}>
            If you are outside India, use your local emergency number or crisis service.
          </Text>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function DisclaimerFooter() {
  return (
    <View style={styles.disclaimerBar}>
      <Ionicons name="shield-checkmark-outline" size={14} color={colors.eyebrow} />
      <Text style={styles.disclaimerText}>
        MindCare is an academic prototype, not a medical service, and does not diagnose mental-health conditions.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  topbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(39,58,50,0.08)',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandText: {
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.8,
    color: colors.ink,
  },
  brandDot: {
    color: '#8bb99f',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusOk: {
    backgroundColor: colors.selectedBg,
    borderColor: '#cfe4d3',
  },
  statusOffline: {
    backgroundColor: '#fdf7ee',
    borderColor: '#edd7be',
  },
  statusChecking: {
    backgroundColor: colors.soft,
    borderColor: colors.border,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.mutedText,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  labPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.paleGreen,
    borderWidth: 1,
    borderColor: '#cfe4d3',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  supportPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: '#d9e4db',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  supportPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.green,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(23,37,29,0.72)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: colors.paper,
    borderRadius: 22,
    padding: 24,
  },
  modalClose: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  modalIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: colors.paleGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.heading,
    letterSpacing: -0.6,
    marginBottom: 10,
  },
  modalCopy: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.mutedText,
    marginBottom: 14,
  },
  resourceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
    paddingVertical: 14,
  },
  resourceTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.ink,
  },
  resourceSub: {
    fontSize: 11,
    color: colors.subtle,
    marginTop: 2,
  },
  resourceNumberWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  resourceNumber: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.green,
  },
  tinyNote: {
    fontSize: 11,
    lineHeight: 17,
    color: colors.subtle,
    marginTop: 8,
  },
  disclaimerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.soft,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  disclaimerText: {
    flex: 1,
    fontSize: 10,
    lineHeight: 14,
    color: colors.muted,
  },
});
