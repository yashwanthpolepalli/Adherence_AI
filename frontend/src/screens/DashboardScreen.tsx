import React from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from "react-native";
import { Check, TrendingUp, Flame, Clock, Upload, Camera, MessageCircle, Phone, Sparkles, Pill, AlertTriangle } from "lucide-react-native";
import { theme, commonStyles } from "../theme/styles";
import { ScheduleItem, Patient, Medicine, weeklyAdherence } from "../lib/mock-data";

interface DashboardProps {
  schedule: ScheduleItem[];
  patients: Patient[];
  medicines: Medicine[];
  onMarkTaken: (id: string) => void;
  onNavigate: (screen: string) => void;
  onTriggerCamera: () => void;
  onTriggerUpload: () => void;
  onTriggerAiCall: (name: string) => void;
}

export default function DashboardScreen({
  schedule,
  patients,
  medicines,
  onMarkTaken,
  onNavigate,
  onTriggerCamera,
  onTriggerUpload,
  onTriggerAiCall,
}: DashboardProps) {
  const taken = schedule.filter((s) => s.status === "taken").length;
  const total = schedule.length;
  const pct = total > 0 ? Math.round((taken / total) * 100) : 0;
  
  // Weekly adherence values
  const maxAdherence = Math.max(...weeklyAdherence.map((d) => d.value));

  return (
    <ScrollView style={commonStyles.container} contentContainerStyle={commonStyles.scrollViewContent}>
      {/* Welcome Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.dateText}>Wednesday, October 24</Text>
          <Text style={commonStyles.h1}>Good morning, Anita 👋</Text>
          <Text style={commonStyles.subhead}>
            4 members in your care · {taken}/{total} doses confirmed today
          </Text>
        </View>
      </View>

      {/* Grid Stats Row */}
      <View style={styles.statsGrid}>
        <View style={styles.statCard}>
          <View style={[styles.statIconContainer, { backgroundColor: theme.colors.successSoft }]}>
            <Check size={18} color={theme.colors.success} />
          </View>
          <Text style={styles.statLabel}>Taken Today</Text>
          <Text style={styles.statValue}>{taken}/{total}</Text>
        </View>

        <View style={styles.statCard}>
          <View style={[styles.statIconContainer, { backgroundColor: theme.colors.brandSoft }]}>
            <TrendingUp size={18} color={theme.colors.brand} />
          </View>
          <Text style={styles.statLabel}>Adherence</Text>
          <Text style={styles.statValue}>{pct}%</Text>
        </View>

        <View style={styles.statCard}>
          <View style={[styles.statIconContainer, { backgroundColor: theme.colors.warningSoft }]}>
            <Flame size={18} color={theme.colors.warning} />
          </View>
          <Text style={styles.statLabel}>Streak</Text>
          <Text style={styles.statValue}>12 days</Text>
        </View>

        <View style={styles.statCard}>
          <View style={[styles.statIconContainer, { backgroundColor: theme.colors.surface }]}>
            <Clock size={18} color={theme.colors.textMuted} />
          </View>
          <Text style={styles.statLabel}>Next Dose</Text>
          <Text style={styles.statValue}>01:00 PM</Text>
        </View>
      </View>

      {/* Smart OCR Scan Banner */}
      <View style={styles.ocrBanner}>
        <View style={styles.ocrInfo}>
          <Text style={styles.ocrTag}>AI Prescription OCR</Text>
          <Text style={styles.ocrTitle}>Smart Scan</Text>
          <Text style={styles.ocrDesc}>
            Snap your prescription. We extract every medicine, dosage, and schedule automatically.
          </Text>
          <View style={styles.ocrActions}>
            <TouchableOpacity style={styles.ocrBtnLight} onPress={onTriggerUpload}>
              <Upload size={14} color={theme.colors.brand} />
              <Text style={styles.ocrBtnLightText}>Upload File</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.ocrBtnDark} onPress={onTriggerCamera}>
              <Camera size={14} color="#ffffff" />
              <Text style={styles.ocrBtnDarkText}>Camera</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Today's Schedule Section */}
      <View style={styles.sectionHeader}>
        <Text style={commonStyles.h2}>Today's Schedule</Text>
        <TouchableOpacity onPress={() => onNavigate("missed-doses")}>
          <Text style={styles.manageText}>View Missed</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.scheduleList}>
        {schedule.map((item) => {
          const toneStyle =
            item.status === "taken" ? styles.statusTaken :
            item.status === "pending" ? styles.statusPending :
            item.status === "missed" ? styles.statusMissed :
            styles.statusUpcoming;

          const toneText =
            item.status === "taken" ? theme.colors.success :
            item.status === "pending" ? theme.colors.brand :
            item.status === "missed" ? theme.colors.danger :
            theme.colors.textMuted;

          return (
            <View key={item.id} style={[styles.scheduleRow, item.isNext && styles.nextRow]}>
              {/* Hour & Meridiem container */}
              <View style={[styles.timeBadge, toneStyle]}>
                <Text style={[styles.timeHour, { color: toneText }]}>{item.hour}</Text>
                <Text style={[styles.timeMeridiem, { color: toneText }]}>{item.meridiem}</Text>
              </View>

              {/* Info column */}
              <View style={styles.scheduleInfo}>
                <View style={styles.titleRow}>
                  <Text style={[styles.medName, item.status === "upcoming" && styles.textMuted]}>
                    {item.name}
                  </Text>
                  {item.isNext && (
                    <View style={styles.nextBadge}>
                      <Text style={styles.nextBadgeText}>Next</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.medDesc}>{item.description}</Text>
              </View>

              {/* Action column */}
              <View>
                {item.status === "taken" ? (
                  <View style={styles.takenLabel}>
                    <Text style={styles.takenLabelText}>Taken</Text>
                  </View>
                ) : item.status === "pending" ? (
                  <TouchableOpacity style={styles.markBtn} onPress={() => onMarkTaken(item.id)}>
                    <Text style={styles.markBtnText}>Mark</Text>
                  </TouchableOpacity>
                ) : (
                  <View style={styles.upcomingDot} />
                )}
              </View>
            </View>
          );
        })}
      </View>

      {/* Weekly Adherence */}
      <View style={commonStyles.card}>
        <Text style={commonStyles.h3}>Weekly Adherence</Text>
        <Text style={[commonStyles.subhead, { marginBottom: 16 }]}>
          Daily dose confirmation rate across this week
        </Text>
        <View style={styles.chartContainer}>
          {weeklyAdherence.map((day) => (
            <View key={day.day} style={styles.chartCol}>
              <View style={styles.barBackground}>
                <View 
                  style={[
                    styles.barFill, 
                    { height: `${(day.value / maxAdherence) * 100}%` }
                  ]} 
                />
              </View>
              <Text style={styles.chartDayText}>{day.day}</Text>
              <Text style={styles.chartValText}>{day.value}%</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Recent Activity */}
      <View style={commonStyles.card}>
        <Text style={commonStyles.h3}>Reminder Activity</Text>
        <Text style={[commonStyles.subhead, { marginBottom: 16 }]}>
          Our AI agent reaches out to members automatically
        </Text>

        <View style={styles.activityList}>
          {/* Row 1 */}
          <View style={styles.activityRow}>
            <View style={[styles.activityIconBox, { backgroundColor: theme.colors.successSoft }]}>
              <Sparkles size={16} color={theme.colors.success} />
            </View>
            <View style={styles.activityDetails}>
              <Text style={styles.activityTitle}>AI agent confirmed</Text>
              <Text style={styles.activityDesc}>Mr. Rao confirmed Amlodipine via voice</Text>
            </View>
            <View style={styles.activityTimeCol}>
              <Text style={styles.activityTimeText}>08:04 AM</Text>
              <TouchableOpacity onPress={() => onTriggerAiCall("Mr. Rao")}>
                <Text style={styles.callLinkText}>CALL</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Row 2 */}
          <View style={styles.activityRow}>
            <View style={[styles.activityIconBox, { backgroundColor: theme.colors.surface }]}>
              <MessageCircle size={16} color={theme.colors.textMuted} />
            </View>
            <View style={styles.activityDetails}>
              <Text style={styles.activityTitle}>WhatsApp delivered</Text>
              <Text style={styles.activityDesc}>Morning schedule sent to Mrs. Lakshmi</Text>
            </View>
            <View style={styles.activityTimeCol}>
              <Text style={styles.activityTimeText}>08:00 AM</Text>
            </View>
          </View>

          {/* Row 3 */}
          <View style={styles.activityRow}>
            <View style={[styles.activityIconBox, { backgroundColor: theme.colors.dangerSoft }]}>
              <Phone size={16} color={theme.colors.danger} />
            </View>
            <View style={styles.activityDetails}>
              <Text style={styles.activityTitle}>Escalation triggered</Text>
              <Text style={styles.activityDesc}>Grandmother missed evening dose · alerted family</Text>
            </View>
            <View style={styles.activityTimeCol}>
              <Text style={styles.activityTimeText}>Yesterday</Text>
            </View>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  header: {
    marginBottom: 20,
  },
  dateText: {
    fontSize: 12,
    fontWeight: "700",
    color: theme.colors.brand,
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 4,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  statCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 12,
    width: "48%",
    marginBottom: 12,
  },
  statIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: "800",
    textTransform: "uppercase",
    color: theme.colors.textMuted,
    letterSpacing: 0.5,
  },
  statValue: {
    fontSize: 16,
    fontWeight: "800",
    color: theme.colors.text,
    marginTop: 2,
  },
  ocrBanner: {
    backgroundColor: theme.colors.brand,
    borderRadius: theme.radius.lg,
    padding: 20,
    marginBottom: 24,
    position: "relative",
    overflow: "hidden",
  },
  ocrInfo: {
    zIndex: 2,
  },
  ocrTag: {
    fontSize: 9,
    fontWeight: "800",
    textTransform: "uppercase",
    color: "#e0e7ff",
    letterSpacing: 1.5,
  },
  ocrTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#ffffff",
    marginTop: 2,
    marginBottom: 4,
  },
  ocrDesc: {
    fontSize: 12,
    color: "#e0e7ff",
    marginBottom: 16,
    lineHeight: 16,
  },
  ocrActions: {
    flexDirection: "row",
  },
  ocrBtnLight: {
    backgroundColor: "#ffffff",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: theme.radius.sm,
    flexDirection: "row",
    alignItems: "center",
    marginRight: 8,
    gap: 6,
  },
  ocrBtnLightText: {
    fontSize: 11,
    fontWeight: "700",
    color: theme.colors.brand,
  },
  ocrBtnDark: {
    backgroundColor: "rgba(255, 255, 255, 0.15)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.25)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: theme.radius.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  ocrBtnDarkText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#ffffff",
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  manageText: {
    color: theme.colors.brand,
    fontWeight: "700",
    fontSize: 13,
  },
  scheduleList: {
    marginBottom: 24,
  },
  scheduleRow: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.md,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  nextRow: {
    borderColor: "rgba(79, 70, 229, 0.3)",
    borderWidth: 2,
  },
  timeBadge: {
    width: 48,
    height: 48,
    borderRadius: theme.radius.sm,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  timeHour: {
    fontSize: 16,
    fontWeight: "800",
  },
  timeMeridiem: {
    fontSize: 9,
    fontWeight: "800",
    marginTop: -2,
  },
  statusTaken: {
    backgroundColor: theme.colors.successSoft,
  },
  statusPending: {
    backgroundColor: theme.colors.brandSoft,
  },
  statusMissed: {
    backgroundColor: theme.colors.dangerSoft,
  },
  statusUpcoming: {
    backgroundColor: theme.colors.surface,
  },
  scheduleInfo: {
    flex: 1,
    marginRight: 8,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  medName: {
    fontSize: 14,
    fontWeight: "700",
    color: theme.colors.text,
  },
  medDesc: {
    fontSize: 11,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  textMuted: {
    color: theme.colors.textMuted,
  },
  nextBadge: {
    backgroundColor: theme.colors.brand,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  nextBadgeText: {
    color: "#ffffff",
    fontSize: 8,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  takenLabel: {
    backgroundColor: theme.colors.successSoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  takenLabelText: {
    color: theme.colors.success,
    fontSize: 10,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  markBtn: {
    backgroundColor: theme.colors.brand,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  markBtnText: {
    color: "#ffffff",
    fontSize: 10,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  upcomingDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.colors.border,
    marginRight: 6,
  },
  chartContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    height: 120,
    marginTop: 8,
  },
  chartCol: {
    alignItems: "center",
    flex: 1,
  },
  barBackground: {
    width: 14,
    height: 80,
    backgroundColor: theme.colors.surface,
    borderRadius: 7,
    justifyContent: "flex-end",
    overflow: "hidden",
  },
  barFill: {
    width: "100%",
    backgroundColor: theme.colors.brand,
    borderRadius: 7,
  },
  chartDayText: {
    fontSize: 9,
    fontWeight: "700",
    color: theme.colors.textMuted,
    marginTop: 6,
    textTransform: "uppercase",
  },
  chartValText: {
    fontSize: 8,
    fontWeight: "700",
    color: theme.colors.text,
    marginTop: 1,
  },
  activityList: {
    gap: 16,
  },
  activityRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  activityIconBox: {
    width: 32,
    height: 32,
    borderRadius: theme.radius.sm,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  activityDetails: {
    flex: 1,
  },
  activityTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: theme.colors.text,
  },
  activityDesc: {
    fontSize: 11,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  activityTimeCol: {
    alignItems: "flex-end",
    gap: 4,
  },
  activityTimeText: {
    fontSize: 10,
    color: theme.colors.textMuted,
  },
  callLinkText: {
    fontSize: 9,
    fontWeight: "900",
    color: theme.colors.brand,
    textTransform: "uppercase",
  },
});
