import React, { useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, TextInput, Platform } from "react-native";
import { Download, ChevronRight, Calendar, AlertCircle } from "lucide-react-native";
import { theme, commonStyles } from "../theme/styles";
import { weeklyAdherence } from "../lib/mock-data";

interface ReportsScreenProps {
  onExportPdf: (startDate: string, endDate: string) => void;
}

export default function ReportsScreen({ onExportPdf }: ReportsScreenProps) {
  const [period, setPeriod] = useState<"Week" | "Month" | "Year" | "Custom">("Week");
  
  // Custom date state (defaults to June 2026 range)
  const today = new Date().toISOString().split("T")[0];
  const monthStart = today.slice(0, 8) + "01";
  const [startDate, setStartDate] = useState(monthStart);
  const [endDate, setEndDate] = useState(today);

  const maxVal = Math.max(...weeklyAdherence.map((d) => d.value));

  const handleExport = () => {
    // Pass the currently selected date range to parent for PDF generation
    onExportPdf(startDate, endDate);
  };

  return (
    <ScrollView style={commonStyles.container} contentContainerStyle={commonStyles.scrollViewContent}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={commonStyles.h1}>Reports</Text>
          <Text style={commonStyles.subhead}>Adherence trends across days, weeks and months</Text>
        </View>
      </View>

      {/* Toggles and Export Row */}
      <View style={styles.actionRow}>
        <View style={styles.tabsContainer}>
          {(["Week", "Month", "Year", "Custom"] as const).map((p) => (
            <TouchableOpacity 
              key={p} 
              style={[styles.tabButton, period === p && styles.tabButtonActive]}
              onPress={() => setPeriod(p)}
            >
              <Text style={[styles.tabButtonText, period === p && styles.tabButtonTextActive]}>
                {p}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity style={styles.exportBtn} onPress={handleExport}>
          <Download size={14} color={theme.colors.brand} />
          <Text style={styles.exportBtnText}>Export PDF</Text>
        </TouchableOpacity>
      </View>

      {/* Custom Date Inputs (only visible when Custom is active) */}
      {period === "Custom" && (
        <View style={[commonStyles.card, styles.dateRangeCard]}>
          <View style={commonStyles.row}>
            <Calendar size={16} color={theme.colors.brand} style={{ marginRight: 8 }} />
            <Text style={styles.dateLabel}>Custom Date Range Filters</Text>
          </View>
          
          <View style={styles.inputsRow}>
            <View style={styles.inputWrapper}>
              <Text style={styles.fieldLabel}>Start Date (YYYY-MM-DD)</Text>
              {Platform.OS === "web" ? (
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  style={styles.webDateInput}
                />
              ) : (
                <TextInput
                  style={styles.dateInput}
                  value={startDate}
                  onChangeText={setStartDate}
                  placeholder="2026-06-01"
                />
              )}
            </View>

            <View style={styles.inputWrapper}>
              <Text style={styles.fieldLabel}>End Date (YYYY-MM-DD)</Text>
              {Platform.OS === "web" ? (
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  style={styles.webDateInput}
                />
              ) : (
                <TextInput
                  style={styles.dateInput}
                  value={endDate}
                  onChangeText={setEndDate}
                  placeholder="2026-06-24"
                />
              )}
            </View>
          </View>
        </View>
      )}

      {/* KPI Cards Grid */}
      <View style={styles.kpiGrid}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Adherence</Text>
          <Text style={styles.kpiValue}>94%</Text>
          <Text style={[styles.kpiDelta, { color: theme.colors.success }]}>+3% vs last week</Text>
        </View>

        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Doses Taken</Text>
          <Text style={styles.kpiValue}>38/40</Text>
          <Text style={styles.kpiDelta}>2 missed doses</Text>
        </View>

        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>AI Agent Calls</Text>
          <Text style={styles.kpiValue}>22</Text>
          <Text style={[styles.kpiDelta, { color: theme.colors.success }]}>100% answered</Text>
        </View>

        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>Escalations</Text>
          <Text style={styles.kpiValue}>1</Text>
          <Text style={[styles.kpiDelta, { color: theme.colors.success }]}>-2 vs last week</Text>
        </View>
      </View>

      {/* Visual Chart */}
      <View style={commonStyles.card}>
        <Text style={commonStyles.h3}>
          Adherence {period === "Custom" ? `(${startDate} to ${endDate})` : `this ${period.toLowerCase()}`}
        </Text>
        <Text style={[commonStyles.subhead, { marginBottom: 20 }]}>
          Daily dose confirmation rate for Mr. Rao
        </Text>

        <View style={styles.chartContainer}>
          {weeklyAdherence.map((d) => (
            <View key={d.day} style={styles.chartCol}>
              <View style={styles.barBackground}>
                <View 
                  style={[
                    styles.barFill, 
                    { height: `${(d.value / maxVal) * 100}%` }
                  ]} 
                />
              </View>
              <Text style={styles.chartDay}>{d.day}</Text>
              <Text style={styles.chartPct}>{d.value}%</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Historical Logs summary */}
      <View style={commonStyles.card}>
        <Text style={commonStyles.h3}>Monthly Adherence Logs</Text>
        <Text style={[commonStyles.subhead, { marginBottom: 12 }]}>View details by month</Text>
        
        <View style={styles.historyList}>
          <TouchableOpacity style={styles.historyRow}>
            <Text style={styles.historyMonth}>September 2024</Text>
            <View style={commonStyles.row}>
              <Text style={styles.historyScore}>91% Adherence</Text>
              <ChevronRight size={14} color={theme.colors.textMuted} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.historyRow}>
            <Text style={styles.historyMonth}>August 2024</Text>
            <View style={commonStyles.row}>
              <Text style={styles.historyScore}>95% Adherence</Text>
              <ChevronRight size={14} color={theme.colors.textMuted} />
            </View>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  header: {
    marginBottom: 16,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
    gap: 10,
  },
  tabsContainer: {
    backgroundColor: theme.colors.surface,
    padding: 3,
    borderRadius: 12,
    flexDirection: "row",
  },
  tabButton: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  tabButtonActive: {
    backgroundColor: theme.colors.brand,
  },
  tabButtonText: {
    fontSize: 11,
    fontWeight: "700",
    color: theme.colors.textMuted,
  },
  tabButtonTextActive: {
    color: "#ffffff",
  },
  exportBtn: {
    backgroundColor: theme.colors.brandSoft,
    borderWidth: 1,
    borderColor: "rgba(79, 70, 229, 0.2)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  exportBtnText: {
    fontSize: 11,
    fontWeight: "800",
    color: theme.colors.brand,
  },
  dateRangeCard: {
    marginBottom: 20,
    borderColor: "rgba(79, 70, 229, 0.2)",
    borderWidth: 1,
    backgroundColor: theme.colors.card,
  },
  dateLabel: {
    fontSize: 12,
    fontWeight: "800",
    color: theme.colors.text,
  },
  inputsRow: {
    flexDirection: "row",
    gap: 16,
    marginTop: 14,
  },
  inputWrapper: {
    flex: 1,
  },
  fieldLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: theme.colors.textMuted,
    marginBottom: 6,
  },
  dateInput: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 12,
    color: theme.colors.text,
  },
  webDateInput: {
    backgroundColor: theme.colors.surface,
    border: `1px solid ${theme.colors.border}`,
    borderRadius: 8,
    padding: "8px 12px",
    fontSize: "12px",
    color: theme.colors.text,
    outline: "none",
    width: "100%",
    boxSizing: "border-box",
  } as any,
  kpiGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  kpiCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 14,
    width: "48%",
    marginBottom: 12,
  },
  kpiLabel: {
    fontSize: 9,
    fontWeight: "800",
    textTransform: "uppercase",
    color: theme.colors.textMuted,
    letterSpacing: 0.5,
  },
  kpiValue: {
    fontSize: 22,
    fontWeight: "800",
    color: theme.colors.text,
    marginTop: 4,
  },
  kpiDelta: {
    fontSize: 10,
    color: theme.colors.textMuted,
    fontWeight: "600",
    marginTop: 2,
  },
  chartContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    height: 140,
    marginTop: 8,
  },
  chartCol: {
    alignItems: "center",
    flex: 1,
  },
  barBackground: {
    width: 16,
    height: 100,
    backgroundColor: theme.colors.surface,
    borderRadius: 8,
    justifyContent: "flex-end",
    overflow: "hidden",
  },
  barFill: {
    width: "100%",
    backgroundColor: theme.colors.brand,
    borderRadius: 8,
  },
  chartDay: {
    fontSize: 9,
    fontWeight: "700",
    color: theme.colors.textMuted,
    marginTop: 8,
    textTransform: "uppercase",
  },
  chartPct: {
    fontSize: 9,
    fontWeight: "700",
    color: theme.colors.text,
    marginTop: 1,
  },
  historyList: {
    gap: 8,
  },
  historyRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  historyMonth: {
    fontSize: 13,
    color: theme.colors.text,
    fontWeight: "600",
  },
  historyScore: {
    fontSize: 11,
    color: theme.colors.textMuted,
    fontWeight: "700",
    marginRight: 6,
  },
});
