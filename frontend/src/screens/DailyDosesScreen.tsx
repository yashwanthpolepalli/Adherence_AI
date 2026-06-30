import React, { useState, useEffect, useCallback } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  ActivityIndicator, RefreshControl, Modal, TextInput, Platform, Pressable
} from "react-native";
import {
  Phone, MessageCircle, Check, X, Clock, Sparkles,
  ChevronDown, ChevronUp, Bell, Edit3, Globe, Mic,
  Save, RefreshCw
} from "lucide-react-native";
import { theme, commonStyles } from "../theme/styles";

// ─── Types ────────────────────────────────────────────────────────────────────

interface ScheduleItem {
  id: string;
  time: string;
  hour: string;
  meridiem: string;
  name: string;
  description: string;
  status: string;
  isNext?: boolean;
  patientId?: string;
}

interface Patient {
  id: string;
  name: string;
  initials: string;
  whatsapp?: string;
}

interface ReminderLog {
  id: string;
  patientName: string;
  medicineName: string;
  slotTime: string;
  date: string;
  callStatus: string;
  whatsappStatus: string;
  confirmedVia: string | null;
  confirmedAt: string | null;
}

interface ElevenLabsVoice {
  voice_id: string;
  name: string;
  language: string;
  flag: string;
}

interface DailyDosesScreenProps {
  backendUrl: string;
  schedule: ScheduleItem[];
  patients: Patient[];
  onMarkTaken: (id: string) => void;
  onMarkMissed: (id: string) => void;
  onTriggerCall: (scheduleId: string, patientName: string, medicineName: string) => void;
  showToast: (msg: string, sub?: string) => void;
  onRefreshData?: () => void;
}

// ─── Language / Voice Config ─────────────────────────────────────────────────

const ELEVENLABS_VOICES: ElevenLabsVoice[] = [
  { voice_id: "pNInz6obpgDQGcFmaJgB", name: "Adam (Hindi)", language: "hindi",  flag: "🇮🇳" },
  { voice_id: "21m00Tcm4TlvDq8ikWAM", name: "Rachel (English)", language: "english", flag: "🇺🇸" },
  { voice_id: "AZnzlk1XvdvUeBnXmlld", name: "Domi (Tamil)", language: "tamil",   flag: "🇮🇳" },
  { voice_id: "EXAVITQu4vr4xnSDxMaL", name: "Bella (Telugu)", language: "telugu",  flag: "🇮🇳" },
  { voice_id: "ErXwobaYiN019PkySvjV", name: "Antoni (Kannada)", language: "kannada", flag: "🇮🇳" },
  { voice_id: "VR6AewLTigWG4xSOukaG", name: "Arnold (Bengali)", language: "bengali", flag: "🇮🇳" },
  { voice_id: "onwK4e9ZLuTAKqWW03F9", name: "Daniel (Marathi)", language: "marathi", flag: "🇮🇳" },
  { voice_id: "N2lVS1w4EtoT3dr4eOWO", name: "Callum (Gujarati)", language: "gujarati", flag: "🇮🇳" },
];

// Predefined time slots for editing
const TIME_SLOTS = [
  "06:00 AM", "07:00 AM", "08:00 AM", "09:00 AM", "10:00 AM",
  "11:00 AM", "12:00 PM", "01:00 PM", "02:00 PM", "03:00 PM",
  "04:00 PM", "05:00 PM", "06:00 PM", "07:00 PM", "08:00 PM",
  "09:00 PM", "10:00 PM", "11:00 PM",
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function groupByTime(items: ScheduleItem[]): Record<string, ScheduleItem[]> {
  const grouped: Record<string, ScheduleItem[]> = {};
  for (const item of items) {
    if (!grouped[item.time]) grouped[item.time] = [];
    grouped[item.time].push(item);
  }
  const sortedKeys = Object.keys(grouped).sort((a, b) => {
    const parseT = (t: string) => {
      const [time, mer] = t.split(" ");
      let [h, m] = time.split(":").map(Number);
      if (mer === "PM" && h !== 12) h += 12;
      if (mer === "AM" && h === 12) h = 0;
      return h * 60 + m;
    };
    return parseT(a) - parseT(b);
  });
  const result: Record<string, ScheduleItem[]> = {};
  for (const k of sortedKeys) result[k] = grouped[k];
  return result;
}

function getSlotLabel(time: string): string {
  const [t, mer] = time.split(" ");
  const [h] = t.split(":").map(Number);
  if (mer === "AM" && h < 12) return "Morning";
  if (mer === "PM" && h === 12) return "Afternoon";
  if (mer === "PM" && h < 6) return "Afternoon";
  return "Evening";
}

function getSlotIcon(time: string): string {
  const label = getSlotLabel(time);
  if (label === "Morning") return "🌅";
  if (label === "Afternoon") return "☀️";
  return "🌙";
}

function statusColor(status: string) {
  switch (status) {
    case "taken": return theme.colors.success;
    case "missed": return theme.colors.danger;
    case "pending": return theme.colors.brand;
    default: return theme.colors.textMuted;
  }
}

function statusBg(status: string) {
  switch (status) {
    case "taken": return theme.colors.successSoft;
    case "missed": return theme.colors.dangerSoft;
    case "pending": return theme.colors.brandSoft;
    default: return theme.colors.surface;
  }
}

// ─── Edit Dose Modal ──────────────────────────────────────────────────────────

function EditDoseModal({
  item,
  patientName,
  backendUrl,
  onClose,
  onSaved,
  showToast,
}: {
  item: ScheduleItem;
  patientName: string;
  backendUrl: string;
  onClose: () => void;
  onSaved: () => void;
  showToast: (msg: string, sub?: string) => void;
}) {
  const [selectedTime, setSelectedTime] = useState(item.time);
  const [selectedStatus, setSelectedStatus] = useState(item.status);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    const payload = {
      time: selectedTime,
      hour: selectedTime.split(":")[0].padStart(2, "0"),
      meridiem: selectedTime.includes("AM") ? "AM" : "PM",
      status: selectedStatus,
      notes,
    };
    const url = `${backendUrl}/api/schedule/${item.id}`;
    console.log("[EditDoseModal] Saving →", url, payload);
    try {
      const res = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = await res.json();
        console.log("[EditDoseModal] Save success:", data);
        showToast("✅ Dose updated!", `${item.name} rescheduled to ${selectedTime}`);
        onSaved();
        onClose();
      } else {
        const errText = await res.text();
        console.error("[EditDoseModal] Save failed:", res.status, errText);
        showToast("Update failed", `Error ${res.status}: ${errText.slice(0, 80)}`);
      }
    } catch (e: any) {
      console.error("[EditDoseModal] Network error:", e);
      showToast("Network error", `${e?.message || "Check backend connection"}`);
    } finally {
      setSaving(false);
    }
  };

  const statuses = ["pending", "upcoming", "taken", "missed"];

  return (
    <Modal visible transparent animationType="slide">
      <Pressable style={editStyles.overlay} onPress={onClose}>
        <Pressable style={editStyles.sheet} onPress={(e) => e.stopPropagation()}>
          {/* Handle */}
          <View style={editStyles.handle} />

          {/* Header */}
          <View style={editStyles.sheetHeader}>
            <View>
              <Text style={editStyles.sheetTitle}>Edit Dose</Text>
              <Text style={editStyles.sheetSub}>{item.name} · {patientName}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={editStyles.closeBtn}>
              <X size={18} color={theme.colors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {/* Time Picker */}
            <Text style={editStyles.fieldLabel}>⏰ Scheduled Time</Text>
            <TouchableOpacity
              style={editStyles.timeSelector}
              onPress={() => setShowTimePicker(!showTimePicker)}
            >
              <Text style={editStyles.timeSelectorText}>{selectedTime}</Text>
              <ChevronDown size={14} color={theme.colors.textMuted} />
            </TouchableOpacity>

            {showTimePicker && (
              <ScrollView style={editStyles.timePickerList} nestedScrollEnabled>
                {TIME_SLOTS.map((t) => (
                  <TouchableOpacity
                    key={t}
                    style={[editStyles.timeOption, selectedTime === t && editStyles.timeOptionSelected]}
                    onPress={() => { setSelectedTime(t); setShowTimePicker(false); }}
                  >
                    <Text style={[
                      editStyles.timeOptionText,
                      selectedTime === t && editStyles.timeOptionTextSelected
                    ]}>{t}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            {/* Status Override */}
            <Text style={[editStyles.fieldLabel, { marginTop: 14 }]}>📋 Status Override</Text>
            <View style={editStyles.statusRow}>
              {statuses.map((s) => (
                <TouchableOpacity
                  key={s}
                  style={[
                    editStyles.statusChip,
                    { borderColor: statusColor(s) },
                    selectedStatus === s && { backgroundColor: statusBg(s) }
                  ]}
                  onPress={() => setSelectedStatus(s)}
                >
                  <Text style={[
                    editStyles.statusChipText,
                    { color: selectedStatus === s ? statusColor(s) : theme.colors.textMuted }
                  ]}>
                    {s.charAt(0).toUpperCase() + s.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Notes */}
            <Text style={[editStyles.fieldLabel, { marginTop: 14 }]}>📝 Notes / Reason</Text>
            <TextInput
              style={editStyles.notesInput}
              placeholder="E.g. Dose skipped due to side effects..."
              placeholderTextColor={theme.colors.textMuted}
              value={notes}
              onChangeText={setNotes}
              multiline
              numberOfLines={2}
            />

            {/* Save button */}
            <TouchableOpacity
              style={[editStyles.saveBtn, saving && { opacity: 0.7 }]}
              onPress={handleSave}
              disabled={saving}
              activeOpacity={0.8}
            >
              {saving
                ? <ActivityIndicator size={14} color="#fff" />
                : <Save size={14} color="#fff" />
              }
              <Text style={editStyles.saveBtnText}>
                {saving ? "Saving..." : "Save Changes"}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}


// ─── Voice Agent Call Modal ───────────────────────────────────────────────────

function VoiceAgentModal({
  item,
  patientName,
  patientPhone,
  backendUrl,
  onClose,
  showToast,
  onLogsRefresh,
  schedule,
}: {
  item: ScheduleItem;
  patientName: string;
  patientPhone: string;
  backendUrl: string;
  onClose: () => void;
  showToast: (msg: string, sub?: string) => void;
  onLogsRefresh: () => void;
  schedule: ScheduleItem[];
}) {
  const [selectedVoice, setSelectedVoice] = useState(ELEVENLABS_VOICES[0]);
  const [calling, setCalling] = useState(false);
  const [testingTts, setTestingTts] = useState(false);
  const [ttsAudioUrl, setTtsAudioUrl] = useState<string | null>(null);

  // Find all pending/upcoming medicines for this patient at this slot time to confirm in one call
  const siblingDoses = schedule.filter(
    s => s.patientId === item.patientId &&
         s.time === item.time &&
         (s.status === "pending" || s.status === "upcoming")
  );

  const siblingIds = siblingDoses.map(s => s.id).join(",");
  const siblingNames = siblingDoses.map(s => s.name).join(" and ");

  const handleTestTts = async () => {
    setTestingTts(true);
    setTtsAudioUrl(null);
    try {
      const res = await fetch(`${backendUrl}/api/elevenlabs/tts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: `Hello ${patientName}, this is a test of AdherenceAI voice reminder for ${siblingNames}.`,
          voice_id: selectedVoice.voice_id,
          language: selectedVoice.language,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setTtsAudioUrl(data.audio_url);
        showToast("TTS generated!", `${selectedVoice.name} · ${selectedVoice.language}`);
      } else {
        showToast("TTS failed", "Check ElevenLabs API key in .env");
      }
    } catch (e) {
      showToast("TTS error", "Backend not reachable");
    } finally {
      setTestingTts(false);
    }
  };

  const handleVoiceAgentCall = async () => {
    setCalling(true);
    try {
      const res = await fetch(`${backendUrl}/api/elevenlabs/voice-agent-call`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          schedule_id: siblingIds,
          patient_id: item.patientId,
          patient_name: patientName,
          medicine_name: siblingNames,
          phone: patientPhone,
          voice_id: selectedVoice.voice_id,
          language: selectedVoice.language,
        }),
      });
      const data = await res.json();
      if (data.status === "success" || data.status === "simulated" || data.status === "queued") {
        showToast(
          `📞 AI Agent calling ${patientName}`,
          `${selectedVoice.name} · ${selectedVoice.language} · ${siblingNames}`
        );
        onLogsRefresh();
        onClose();
      } else {
        showToast("Call failed", data.error || "Unknown error");
      }
    } catch (e) {
      showToast("Call error", "Backend not reachable");
    } finally {
      setCalling(false);
    }
  };

  return (
    <Modal visible transparent animationType="slide">
      <View style={editStyles.overlay}>
        <View style={editStyles.sheet}>
          <View style={editStyles.handle} />

          {/* Header */}
          <View style={editStyles.sheetHeader}>
            <View>
              <Text style={editStyles.sheetTitle}>🎙️ AI Voice Agent Call</Text>
              <Text style={editStyles.sheetSub}>{siblingNames} · {patientName}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={editStyles.closeBtn}>
              <X size={18} color={theme.colors.text} />
            </TouchableOpacity>
          </View>

          {/* ElevenLabs badge */}
          <View style={vaStyles.poweredBy}>
            <Sparkles size={12} color={theme.colors.brand} />
            <Text style={vaStyles.poweredByText}>Powered by ElevenLabs Conversational AI</Text>
          </View>

          {/* Language selector */}
          <Text style={editStyles.fieldLabel}>🌐 Choose Language & Voice</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={vaStyles.voiceScroll}>
            {ELEVENLABS_VOICES.map((v) => (
              <TouchableOpacity
                key={v.voice_id}
                style={[vaStyles.voiceChip, selectedVoice.voice_id === v.voice_id && vaStyles.voiceChipSelected]}
                onPress={() => setSelectedVoice(v)}
              >
                <Text style={vaStyles.voiceFlag}>{v.flag}</Text>
                <Text style={[vaStyles.voiceChipText, selectedVoice.voice_id === v.voice_id && vaStyles.voiceChipTextSelected]}>
                  {v.language.charAt(0).toUpperCase() + v.language.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Selected voice info */}
          <View style={vaStyles.selectedVoiceCard}>
            <Mic size={14} color={theme.colors.brand} />
            <Text style={vaStyles.selectedVoiceText}>{selectedVoice.name}</Text>
            <Text style={vaStyles.selectedVoiceLang}>· {selectedVoice.language}</Text>
          </View>

          {/* How it works */}
          <View style={vaStyles.howItWorks}>
            <Text style={vaStyles.howTitle}>How the Voice Agent works:</Text>
            <Text style={vaStyles.howStep}>1. ElevenLabs generates natural bilingual audio</Text>
            <Text style={vaStyles.howStep}>2. Twilio calls {patientPhone}</Text>
            <Text style={vaStyles.howStep}>3. Patient hears: "Have you taken {siblingNames}?"</Text>
            <Text style={vaStyles.howStep}>4. Press 1 = Taken  ·  Press 2 = Missed</Text>
            <Text style={vaStyles.howStep}>5. DB updates automatically via webhook</Text>
          </View>

          {/* Test TTS button */}
          <TouchableOpacity
            style={vaStyles.testTtsBtn}
            onPress={handleTestTts}
            disabled={testingTts}
          >
            {testingTts
              ? <ActivityIndicator size={12} color={theme.colors.brand} />
              : <Mic size={12} color={theme.colors.brand} />
            }
            <Text style={vaStyles.testTtsBtnText}>
              {testingTts ? "Generating audio..." : "Test Voice Preview"}
            </Text>
          </TouchableOpacity>

          {ttsAudioUrl && (
            <Text style={vaStyles.ttsUrl}>
              🔊 Audio: {ttsAudioUrl}
            </Text>
          )}

          {/* Call button */}
          <TouchableOpacity
            style={vaStyles.callBtn}
            onPress={handleVoiceAgentCall}
            disabled={calling}
          >
            {calling
              ? <ActivityIndicator size={16} color="#fff" />
              : <Phone size={16} color="#fff" />
            }
            <Text style={vaStyles.callBtnText}>
              {calling ? "Initiating Call..." : `Call ${patientName} in ${selectedVoice.language}`}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────

export default function DailyDosesScreen({
  backendUrl,
  schedule,
  patients,
  onMarkTaken,
  onMarkMissed,
  onTriggerCall,
  showToast,
  onRefreshData,
}: DailyDosesScreenProps) {
  const [reminderLogs, setReminderLogs] = useState<ReminderLog[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [collapsedSlots, setCollapsedSlots] = useState<Record<string, boolean>>({});
  const [editingItem, setEditingItem] = useState<ScheduleItem | null>(null);
  const [voiceAgentItem, setVoiceAgentItem] = useState<ScheduleItem | null>(null);

  const today = new Date().toLocaleDateString("en-IN", {
    weekday: "long", day: "numeric", month: "long"
  });

  const fetchLogs = useCallback(async () => {
    try {
      const res = await fetch(`${backendUrl}/api/reminder-logs`);
      const data = await res.json();
      setReminderLogs(Array.isArray(data) ? data : []);
    } catch {
      setReminderLogs([]);
    }
  }, [backendUrl]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchLogs();
    onRefreshData?.();
    setRefreshing(false);
  }, [fetchLogs, onRefreshData]);

  const toggleSlot = (time: string) =>
    setCollapsedSlots((prev) => ({ ...prev, [time]: !prev[time] }));

  const patientMap: Record<string, Patient> = {};
  for (const p of patients) patientMap[p.id] = p;

  const logMap: Record<string, ReminderLog> = {};
  for (const log of reminderLogs) {
    const key = log.medicineName + log.patientName;
    if (!logMap[key]) logMap[key] = log;
  }

  const grouped = groupByTime(schedule);
  const totalDoses = schedule.length;
  const takenDoses = schedule.filter((s) => s.status === "taken").length;
  const missedDoses = schedule.filter((s) => s.status === "missed").length;

  return (
    <>
      <ScrollView
        style={commonStyles.container}
        contentContainerStyle={commonStyles.scrollViewContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.brand} />}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.dateLabel}>{today}</Text>
          <Text style={commonStyles.h1}>Daily Dose Tracker</Text>
          <Text style={commonStyles.subhead}>
            All members · {takenDoses}/{totalDoses} confirmed · {missedDoses} missed
          </Text>
        </View>

        {/* Summary Pills */}
        <View style={styles.summaryRow}>
          <View style={[styles.summaryPill, { backgroundColor: theme.colors.successSoft }]}>
            <Check size={13} color={theme.colors.success} />
            <Text style={[styles.summaryPillText, { color: theme.colors.success }]}>{takenDoses} Taken</Text>
          </View>
          <View style={[styles.summaryPill, { backgroundColor: theme.colors.dangerSoft }]}>
            <X size={13} color={theme.colors.danger} />
            <Text style={[styles.summaryPillText, { color: theme.colors.danger }]}>{missedDoses} Missed</Text>
          </View>
          <View style={[styles.summaryPill, { backgroundColor: theme.colors.surface }]}>
            <Clock size={13} color={theme.colors.textMuted} />
            <Text style={[styles.summaryPillText, { color: theme.colors.textMuted }]}>
              {totalDoses - takenDoses - missedDoses} Pending
            </Text>
          </View>
        </View>

        {/* ElevenLabs AI Banner */}
        <View style={styles.elBanner}>
          <View style={styles.elBannerLeft}>
            <Globe size={16} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.elBannerTitle}>🎙️ Multilingual AI Voice Agent</Text>
            <Text style={styles.elBannerDesc}>
              Tap "AI Call" on any dose to trigger a voice reminder in Hindi, Tamil, Telugu, Kannada, Bengali, Marathi, Gujarati or English — powered by ElevenLabs.
            </Text>
          </View>
        </View>

        {/* Time Slot Groups */}
        {Object.keys(grouped).length === 0 ? (
          <View style={styles.emptyState}>
            <Sparkles size={32} color={theme.colors.brand} />
            <Text style={styles.emptyTitle}>No medicines scheduled today</Text>
            <Text style={styles.emptyDesc}>Add medicines in the Meds tab to get started</Text>
          </View>
        ) : (
          Object.entries(grouped).map(([time, items]) => {
            const isCollapsed = collapsedSlots[time];
            const slotTaken = items.filter((i) => i.status === "taken").length;
            const slotTotal = items.length;
            const allTaken = slotTaken === slotTotal;

            return (
              <View key={time} style={styles.slotBlock}>
                {/* Slot Header */}
                <TouchableOpacity style={styles.slotHeader} onPress={() => toggleSlot(time)}>
                  <View style={styles.slotHeaderLeft}>
                    <Text style={styles.slotEmoji}>{getSlotIcon(time)}</Text>
                    <View>
                      <Text style={styles.slotTime}>{time}</Text>
                      <Text style={styles.slotLabel}>{getSlotLabel(time)} Slot</Text>
                    </View>
                  </View>
                  <View style={styles.slotHeaderRight}>
                    <View style={[
                      styles.slotBadge,
                      { backgroundColor: allTaken ? theme.colors.successSoft : theme.colors.brandSoft }
                    ]}>
                      <Text style={[
                        styles.slotBadgeText,
                        { color: allTaken ? theme.colors.success : theme.colors.brand }
                      ]}>{slotTaken}/{slotTotal}</Text>
                    </View>
                    {isCollapsed
                      ? <ChevronDown size={16} color={theme.colors.textMuted} />
                      : <ChevronUp size={16} color={theme.colors.textMuted} />
                    }
                  </View>
                </TouchableOpacity>

                {/* Medicine Rows */}
                {!isCollapsed && items.map((item) => {
                  const patient = item.patientId ? patientMap[item.patientId] : null;
                  const patientName = patient?.name || "Unknown Member";
                  const log = logMap[item.name + patientName];

                  return (
                    <View key={item.id} style={styles.doseRow}>
                      {/* Status bar accent */}
                      <View style={[styles.statusBar, { backgroundColor: statusColor(item.status) }]} />

                      <View style={styles.doseMain}>
                        {/* Left: Info */}
                        <View style={styles.doseInfo}>
                          {/* Patient chip + Edit button */}
                          <View style={styles.patientRowWithEdit}>
                            <View style={styles.patientChip}>
                              <View style={styles.patientInitials}>
                                <Text style={styles.patientInitialsText}>
                                  {patient?.initials || patientName[0]}
                                </Text>
                              </View>
                              <Text style={styles.patientChipName}>{patientName}</Text>
                            </View>
                            {/* Edit button */}
                            <TouchableOpacity
                              style={styles.editIconBtn}
                              onPress={() => setEditingItem(item)}
                            >
                              <Edit3 size={12} color={theme.colors.textMuted} />
                            </TouchableOpacity>
                          </View>

                          <Text style={styles.medicineName}>{item.name}</Text>
                          <Text style={styles.medicineDesc}>{item.description}</Text>

                          {/* Reminder log badges */}
                          {log && (
                            <View style={styles.logBadgeRow}>
                              {log.callStatus !== "not_triggered" && (
                                <View style={[styles.logBadge, {
                                  backgroundColor: ["simulated", "success", "queued"].includes(log.callStatus)
                                    ? theme.colors.successSoft : theme.colors.surface
                                }]}>
                                  <Phone size={9} color={
                                    ["simulated", "success", "queued"].includes(log.callStatus)
                                      ? theme.colors.success : theme.colors.textMuted
                                  } />
                                  <Text style={[styles.logBadgeText, {
                                    color: ["simulated", "success", "queued"].includes(log.callStatus)
                                      ? theme.colors.success : theme.colors.textMuted
                                  }]}>
                                    {log.callStatus === "simulated" ? "AI Called (sim)" : `Call: ${log.callStatus}`}
                                  </Text>
                                </View>
                              )}
                              {log.whatsappStatus !== "not_triggered" && (
                                <View style={[styles.logBadge, { backgroundColor: "#e0fdf4" }]}>
                                  <MessageCircle size={9} color="#059669" />
                                  <Text style={[styles.logBadgeText, { color: "#059669" }]}>
                                    WA {log.whatsappStatus}
                                  </Text>
                                </View>
                              )}
                              {log.confirmedVia && (
                                <View style={[styles.logBadge, { backgroundColor: theme.colors.brandSoft }]}>
                                  <Sparkles size={9} color={theme.colors.brand} />
                                  <Text style={[styles.logBadgeText, { color: theme.colors.brand }]}>
                                    ✓ {log.confirmedVia}
                                  </Text>
                                </View>
                              )}
                            </View>
                          )}
                        </View>

                        {/* Right: Actions */}
                        <View style={styles.doseActions}>
                          {/* Status chip */}
                          <View style={[styles.statusChip, { backgroundColor: statusBg(item.status) }]}>
                            <Text style={[styles.statusChipText, { color: statusColor(item.status) }]}>
                              {item.status === "taken" ? "✓ Taken"
                                : item.status === "missed" ? "✗ Missed"
                                : item.status === "pending" ? "Pending"
                                : "Upcoming"}
                            </Text>
                          </View>

                          {/* Mark Taken — always visible for manual override */}
                          {item.status !== "taken" && (
                            <TouchableOpacity style={styles.markTakenBtn} onPress={() => onMarkTaken(item.id)}>
                              <Check size={12} color="#fff" />
                              <Text style={styles.markTakenBtnText}>Mark Taken</Text>
                            </TouchableOpacity>
                          )}

                          {/* Mark Missed */}
                          {(item.status === "pending" || item.status === "upcoming") && (
                            <TouchableOpacity style={styles.markMissedBtn} onPress={() => onMarkMissed(item.id)}>
                              <X size={12} color={theme.colors.danger} />
                              <Text style={styles.markMissedBtnText}>Missed</Text>
                            </TouchableOpacity>
                          )}

                          {/* AI Voice Agent Call button */}
                          {(item.status === "pending" || item.status === "upcoming") && (
                            <TouchableOpacity
                              style={styles.callBtn}
                              onPress={() => setVoiceAgentItem(item)}
                            >
                              <Mic size={11} color="#fff" />
                              <Text style={styles.callBtnText}>AI Call</Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            );
          })
        )}

        {/* IVR Info Banner */}
        <View style={styles.ivrBanner}>
          <View style={styles.ivrIconWrap}>
            <Bell size={18} color={theme.colors.brand} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.ivrBannerTitle}>Automated Scheduling</Text>
            <Text style={styles.ivrBannerDesc}>
              At each dose time, AdherenceAI automatically calls every member and sends WhatsApp reminders.
              Tap the ✏️ edit button on any dose row to reschedule or correct a dose.
            </Text>
          </View>
        </View>

        {/* Reminder Activity Log */}
        {reminderLogs.length > 0 && (
          <View style={commonStyles.card}>
            <Text style={commonStyles.h3}>Reminder Activity</Text>
            <Text style={[commonStyles.subhead, { marginBottom: 12 }]}>Recent AI calls & WhatsApp messages</Text>
            <View style={styles.logList}>
              {reminderLogs.slice(0, 8).map((log) => (
                <View key={log.id} style={styles.logRow}>
                  <View style={[styles.logIconBox, {
                    backgroundColor: log.confirmedVia ? theme.colors.successSoft : theme.colors.surface
                  }]}>
                    {log.confirmedVia
                      ? <Check size={14} color={theme.colors.success} />
                      : <Phone size={14} color={theme.colors.textMuted} />
                    }
                  </View>
                  <View style={styles.logDetails}>
                    <Text style={styles.logTitle}>{log.patientName} · {log.medicineName}</Text>
                    <Text style={styles.logSub}>
                      {log.slotTime} · 📞 {log.callStatus} · 💬 {log.whatsappStatus}
                      {log.confirmedVia ? ` · ✓ ${log.confirmedVia}` : ""}
                    </Text>
                  </View>
                  <Text style={styles.logDate}>{log.date}</Text>
                </View>
              ))}
            </View>
          </View>
        )}
      </ScrollView>

      {/* Edit Dose Modal */}
      {editingItem && (
        <EditDoseModal
          item={editingItem}
          patientName={(editingItem.patientId && patientMap[editingItem.patientId]?.name) || "Member"}
          backendUrl={backendUrl}
          onClose={() => setEditingItem(null)}
          onSaved={() => { onRefreshData?.(); fetchLogs(); }}
          showToast={showToast}
        />
      )}

      {/* Voice Agent Modal */}
      {voiceAgentItem && (
        <VoiceAgentModal
          item={voiceAgentItem}
          patientName={(voiceAgentItem.patientId && patientMap[voiceAgentItem.patientId]?.name) || "Member"}
          patientPhone={(voiceAgentItem.patientId && patientMap[voiceAgentItem.patientId]?.whatsapp) || ""}
          backendUrl={backendUrl}
          onClose={() => setVoiceAgentItem(null)}
          showToast={showToast}
          onLogsRefresh={fetchLogs}
          schedule={schedule}
        />
      )}
    </>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  header: { marginBottom: 16 },
  dateLabel: {
    fontSize: 11, fontWeight: "800", color: theme.colors.brand,
    textTransform: "uppercase", letterSpacing: 1, marginBottom: 4,
  },
  summaryRow: { flexDirection: "row", gap: 8, marginBottom: 16 },
  summaryPill: {
    flexDirection: "row", alignItems: "center", gap: 5,
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: theme.radius.full,
  },
  summaryPillText: { fontSize: 11, fontWeight: "800" },
  elBanner: {
    flexDirection: "row", alignItems: "center", gap: 12,
    backgroundColor: theme.colors.brand, borderRadius: theme.radius.md,
    padding: 14, marginBottom: 16,
  },
  elBannerLeft: {
    width: 36, height: 36, borderRadius: theme.radius.sm,
    backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center",
  },
  elBannerTitle: { fontSize: 12, fontWeight: "800", color: "#fff", marginBottom: 2 },
  elBannerDesc: { fontSize: 10, color: "#e0e7ff", lineHeight: 14 },
  emptyState: { alignItems: "center", paddingVertical: 40, gap: 10 },
  emptyTitle: { fontSize: 15, fontWeight: "800", color: theme.colors.text },
  emptyDesc: { fontSize: 12, color: theme.colors.textMuted, textAlign: "center" },
  slotBlock: {
    marginBottom: 16, borderRadius: theme.radius.lg, overflow: "hidden",
    borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.card,
  },
  slotHeader: {
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: theme.colors.surface, borderBottomWidth: 1, borderBottomColor: theme.colors.border,
  },
  slotHeaderLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  slotEmoji: { fontSize: 20 },
  slotTime: { fontSize: 15, fontWeight: "800", color: theme.colors.text },
  slotLabel: {
    fontSize: 10, color: theme.colors.textMuted, fontWeight: "600",
    textTransform: "uppercase", letterSpacing: 0.5,
  },
  slotHeaderRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  slotBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: theme.radius.full },
  slotBadgeText: { fontSize: 11, fontWeight: "800" },
  doseRow: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  statusBar: { width: 3 },
  doseMain: { flex: 1, flexDirection: "row", padding: 14, gap: 10 },
  doseInfo: { flex: 1 },
  patientRowWithEdit: {
    flexDirection: "row", alignItems: "center",
    justifyContent: "space-between", marginBottom: 6,
  },
  patientChip: { flexDirection: "row", alignItems: "center", gap: 6 },
  patientInitials: {
    width: 22, height: 22, borderRadius: 11,
    backgroundColor: theme.colors.brandSoft, alignItems: "center", justifyContent: "center",
  },
  patientInitialsText: { fontSize: 9, fontWeight: "900", color: theme.colors.brand },
  patientChipName: { fontSize: 11, fontWeight: "700", color: theme.colors.textMuted },
  editIconBtn: {
    width: 24, height: 24, borderRadius: 6,
    backgroundColor: theme.colors.surface, alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderColor: theme.colors.border,
  },
  medicineName: { fontSize: 14, fontWeight: "800", color: theme.colors.text, marginBottom: 2 },
  medicineDesc: { fontSize: 10, color: theme.colors.textMuted, marginBottom: 6 },
  logBadgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 4, marginTop: 2 },
  logBadge: {
    flexDirection: "row", alignItems: "center", gap: 4,
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4,
  },
  logBadgeText: { fontSize: 9, fontWeight: "700" },
  doseActions: { alignItems: "flex-end", gap: 5, justifyContent: "center" },
  statusChip: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: theme.radius.full },
  statusChipText: { fontSize: 9, fontWeight: "800", textTransform: "uppercase" },
  markTakenBtn: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: theme.colors.success, paddingHorizontal: 8, paddingVertical: 5,
    borderRadius: theme.radius.sm,
  },
  markTakenBtnText: { color: "#fff", fontSize: 10, fontWeight: "800" },
  markMissedBtn: {
    flexDirection: "row", alignItems: "center", gap: 4,
    borderWidth: 1, borderColor: theme.colors.danger,
    paddingHorizontal: 8, paddingVertical: 5, borderRadius: theme.radius.sm,
  },
  markMissedBtnText: { color: theme.colors.danger, fontSize: 10, fontWeight: "700" },
  callBtn: {
    flexDirection: "row", alignItems: "center", gap: 4,
    backgroundColor: theme.colors.brand, paddingHorizontal: 8, paddingVertical: 5,
    borderRadius: theme.radius.sm,
  },
  callBtnText: { color: "#fff", fontSize: 10, fontWeight: "800" },
  ivrBanner: {
    flexDirection: "row", alignItems: "flex-start", gap: 12,
    backgroundColor: theme.colors.brandSoft, borderRadius: theme.radius.md,
    padding: 14, marginBottom: 16, borderWidth: 1, borderColor: "rgba(79,70,229,0.15)",
  },
  ivrIconWrap: {
    width: 36, height: 36, borderRadius: theme.radius.sm,
    backgroundColor: "#fff", alignItems: "center", justifyContent: "center",
  },
  ivrBannerTitle: { fontSize: 13, fontWeight: "800", color: theme.colors.brand, marginBottom: 3 },
  ivrBannerDesc: { fontSize: 11, color: theme.colors.brand, lineHeight: 16, opacity: 0.85 },
  logList: { gap: 10 },
  logRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  logIconBox: {
    width: 30, height: 30, borderRadius: theme.radius.sm,
    alignItems: "center", justifyContent: "center",
  },
  logDetails: { flex: 1 },
  logTitle: { fontSize: 12, fontWeight: "700", color: theme.colors.text },
  logSub: { fontSize: 10, color: theme.colors.textMuted, marginTop: 1 },
  logDate: { fontSize: 9, color: theme.colors.textMuted, fontWeight: "600" },
});

// Edit sheet styles
const editStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.6)",
    justifyContent: "flex-end",
    ...(Platform.OS === "web" ? {
      position: "fixed" as any,
      top: 0, left: 0, right: 0, bottom: 0,
      zIndex: 9999,
    } : {}),
  },
  sheet: {
    backgroundColor: theme.colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24,
    padding: 20, paddingBottom: 36,
    borderWidth: 1, borderColor: theme.colors.border,
    shadowColor: "#000", shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15, shadowRadius: 20, elevation: 20,
    maxHeight: "85%",
  },
  handle: {
    width: 40, height: 4, borderRadius: 2,
    backgroundColor: theme.colors.border, alignSelf: "center", marginBottom: 16,
  },
  sheetHeader: {
    flexDirection: "row", justifyContent: "space-between",
    alignItems: "flex-start", marginBottom: 20,
    borderBottomWidth: 1, borderBottomColor: theme.colors.border, paddingBottom: 14,
  },
  sheetTitle: { fontSize: 17, fontWeight: "800", color: theme.colors.text },
  sheetSub: { fontSize: 11, color: theme.colors.textMuted, marginTop: 2 },
  closeBtn: {
    width: 30, height: 30, borderRadius: 8, backgroundColor: theme.colors.surface,
    alignItems: "center", justifyContent: "center",
  },
  fieldLabel: { fontSize: 10, fontWeight: "800", color: theme.colors.textMuted, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 },
  timeSelector: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border,
    borderRadius: theme.radius.md, paddingHorizontal: 14, paddingVertical: 11,
  },
  timeSelectorText: { fontSize: 14, fontWeight: "700", color: theme.colors.text },
  timePickerList: {
    maxHeight: 140, backgroundColor: theme.colors.surface,
    borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius.md, marginTop: 4,
  },
  timeOption: { paddingHorizontal: 14, paddingVertical: 9 },
  timeOptionSelected: { backgroundColor: theme.colors.brandSoft },
  timeOptionText: { fontSize: 13, color: theme.colors.textMuted, fontWeight: "600" },
  timeOptionTextSelected: { color: theme.colors.brand, fontWeight: "800" },
  statusRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  statusChip: {
    paddingHorizontal: 12, paddingVertical: 7,
    borderRadius: theme.radius.full, borderWidth: 1.5,
  },
  statusChipText: { fontSize: 11, fontWeight: "700" },
  notesInput: {
    backgroundColor: theme.colors.surface, borderWidth: 1, borderColor: theme.colors.border,
    borderRadius: theme.radius.md, paddingHorizontal: 14, paddingVertical: 10,
    fontSize: 12, color: theme.colors.text, minHeight: 56,
  },
  saveBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 8, backgroundColor: theme.colors.brand, borderRadius: theme.radius.md,
    paddingVertical: 14, marginTop: 16,
  },
  saveBtnText: { color: "#fff", fontSize: 14, fontWeight: "800" },
});

// Voice agent modal styles
const vaStyles = StyleSheet.create({
  poweredBy: {
    flexDirection: "row", alignItems: "center", gap: 6,
    backgroundColor: theme.colors.brandSoft, paddingHorizontal: 10, paddingVertical: 5,
    borderRadius: theme.radius.full, alignSelf: "flex-start", marginBottom: 16,
  },
  poweredByText: { fontSize: 10, fontWeight: "700", color: theme.colors.brand },
  voiceScroll: { marginBottom: 12 },
  voiceChip: {
    flexDirection: "row", alignItems: "center", gap: 5,
    paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: theme.radius.full, borderWidth: 1.5, borderColor: theme.colors.border,
    marginRight: 8,
  },
  voiceChipSelected: { borderColor: theme.colors.brand, backgroundColor: theme.colors.brandSoft },
  voiceFlag: { fontSize: 14 },
  voiceChipText: { fontSize: 11, fontWeight: "700", color: theme.colors.textMuted },
  voiceChipTextSelected: { color: theme.colors.brand },
  selectedVoiceCard: {
    flexDirection: "row", alignItems: "center", gap: 8,
    backgroundColor: theme.colors.surface, padding: 10,
    borderRadius: theme.radius.md, marginBottom: 14,
  },
  selectedVoiceText: { fontSize: 12, fontWeight: "700", color: theme.colors.text },
  selectedVoiceLang: { fontSize: 11, color: theme.colors.textMuted },
  howItWorks: {
    backgroundColor: theme.colors.surface, borderRadius: theme.radius.md,
    padding: 12, marginBottom: 14, gap: 4,
  },
  howTitle: { fontSize: 11, fontWeight: "800", color: theme.colors.text, marginBottom: 6 },
  howStep: { fontSize: 10, color: theme.colors.textMuted, lineHeight: 16 },
  testTtsBtn: {
    flexDirection: "row", alignItems: "center", gap: 8, justifyContent: "center",
    borderWidth: 1.5, borderColor: theme.colors.brand, borderRadius: theme.radius.md,
    paddingVertical: 10, marginBottom: 10,
  },
  testTtsBtnText: { fontSize: 12, fontWeight: "700", color: theme.colors.brand },
  ttsUrl: { fontSize: 9, color: theme.colors.textMuted, marginBottom: 10, textAlign: "center" },
  callBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 8, backgroundColor: theme.colors.brand, borderRadius: theme.radius.md,
    paddingVertical: 14,
  },
  callBtnText: { color: "#fff", fontSize: 14, fontWeight: "800" },
});
