import React from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from "react-native";
import { AlertCircle, Sparkles, MessageCircle } from "lucide-react-native";
import { theme, commonStyles } from "../theme/styles";
import { missedMedicines } from "../lib/mock-data";

interface MissedDosesScreenProps {
  onTriggerAiCall: (name: string, medicine: string) => void;
  onTriggerWhatsApp: (name: string, medicine: string) => void;
}

export default function MissedDosesScreen({
  onTriggerAiCall,
  onTriggerWhatsApp,
}: MissedDosesScreenProps) {
  return (
    <ScrollView style={commonStyles.container} contentContainerStyle={commonStyles.scrollViewContent}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={commonStyles.h1}>Missed Doses</Text>
        <Text style={commonStyles.subhead}>Track unconfirmed medicine doses and manual escalations</Text>
      </View>

      {/* Missed Stats Cards */}
      <View style={styles.statsRow}>
        <View style={styles.statBox}>
          <Text style={[styles.statBadge, styles.badgeDanger]}>Missed This Week</Text>
          <Text style={styles.statValue}>3</Text>
        </View>

        <View style={styles.statBox}>
          <Text style={[styles.statBadge, styles.badgeWarning]}>Escalated to Family</Text>
          <Text style={styles.statValue}>2</Text>
        </View>

        <View style={styles.statBox}>
          <Text style={[styles.statBadge, styles.badgeSuccess]}>Avg Response</Text>
          <Text style={styles.statValue}>14 min</Text>
        </View>
      </View>

      {/* Missed Medicines Feed */}
      <View style={styles.list}>
        {missedMedicines.map((m) => (
          <View key={m.id} style={styles.missedCard}>
            <View style={styles.avatarBox}>
              <AlertCircle size={20} color={theme.colors.danger} />
            </View>

            <View style={styles.cardInfo}>
              <View style={commonStyles.row}>
                <Text style={commonStyles.h3}>{m.medicine}</Text>
                <Text style={styles.patientName}> · {m.patient}</Text>
                {m.escalated && (
                  <View style={styles.escalatedBadge}>
                    <Text style={styles.escalatedText}>Escalated</Text>
                  </View>
                )}
              </View>
              <Text style={styles.cardTimeText}>{m.time}</Text>
              <Text style={styles.cardReasonText}>{m.reason}</Text>
            </View>

            {/* Quick action buttons */}
            <View style={styles.actionColumn}>
              <TouchableOpacity 
                style={styles.aiCallBtn} 
                onPress={() => onTriggerAiCall(m.patient, m.medicine)}
              >
                <Sparkles size={12} color="#ffffff" />
                <Text style={styles.aiCallBtnText}>Call</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                style={styles.whatsappBtn} 
                onPress={() => onTriggerWhatsApp(m.patient, m.medicine)}
              >
                <MessageCircle size={14} color={theme.colors.text} />
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  header: {
    marginBottom: 20,
  },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 20,
    gap: 8,
  },
  statBox: {
    flex: 1,
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 12,
  },
  statBadge: {
    fontSize: 8,
    fontWeight: "900",
    textTransform: "uppercase",
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 4,
    alignSelf: "flex-start",
  },
  badgeDanger: {
    backgroundColor: theme.colors.dangerSoft,
    color: theme.colors.danger,
  },
  badgeWarning: {
    backgroundColor: theme.colors.warningSoft,
    color: theme.colors.warning,
  },
  badgeSuccess: {
    backgroundColor: theme.colors.successSoft,
    color: theme.colors.success,
  },
  statValue: {
    fontSize: 22,
    fontWeight: "800",
    color: theme.colors.text,
    marginTop: 8,
  },
  list: {
    gap: 12,
  },
  missedCard: {
    backgroundColor: theme.colors.card,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 16,
    flexDirection: "row",
    alignItems: "flex-start",
  },
  avatarBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.colors.dangerSoft,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  cardInfo: {
    flex: 1,
    marginRight: 8,
  },
  patientName: {
    fontSize: 12,
    color: theme.colors.textMuted,
    fontWeight: "600",
  },
  escalatedBadge: {
    backgroundColor: theme.colors.warningSoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 6,
  },
  escalatedText: {
    color: theme.colors.warning,
    fontSize: 8,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  cardTimeText: {
    fontSize: 11,
    color: theme.colors.textMuted,
    marginTop: 4,
  },
  cardReasonText: {
    fontSize: 11,
    color: theme.colors.textMuted,
    marginTop: 2,
    fontStyle: "italic",
  },
  actionColumn: {
    alignItems: "flex-end",
    gap: 6,
  },
  aiCallBtn: {
    backgroundColor: theme.colors.brand,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  aiCallBtnText: {
    color: "#ffffff",
    fontSize: 10,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  whatsappBtn: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
});
