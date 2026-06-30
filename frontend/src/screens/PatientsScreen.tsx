import React, { useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, TextInput, Modal, StyleSheet } from "react-native";
import { Users, Plus, X, ChevronDown, ChevronUp, Pill, Sparkles, Check, Edit2, Trash2 } from "lucide-react-native";
import { theme, commonStyles } from "../theme/styles";
import { Patient, Medicine, ScheduleItem } from "../lib/mock-data";

interface PatientsScreenProps {
  patients: Patient[];
  medicines: Medicine[];
  schedule: ScheduleItem[];
  onAddPatient: (p: Omit<Patient, "id" | "initials" | "adherence" | "streak" | "status">) => void;
  onEditPatient: (id: string, p: Partial<Patient>) => void;
  onDeletePatient: (id: string) => void;
}

export default function PatientsScreen({
  patients,
  medicines,
  schedule,
  onAddPatient,
  onEditPatient,
  onDeletePatient,
}: PatientsScreenProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  
  // Dialog state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  
  const [name, setName] = useState("");
  const [relation, setRelation] = useState("");
  const [age, setAge] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");

  const openAdd = () => {
    setName("");
    setRelation("");
    setAge("");
    setPhone("");
    setEmail("");
    setEditingId(null);
    setModalOpen(true);
  };

  const openEdit = (p: Patient) => {
    setEditingId(p.id);
    setName(p.name);
    setRelation(p.relation);
    setAge(String(p.age));
    setPhone(p.whatsapp || "");
    setEmail(p.email || "");
    setModalOpen(true);
  };

  const handleSave = () => {
    if (!name.trim() || !relation.trim()) return;

    const patientData = {
      name: name.trim(),
      relation: relation.trim(),
      age: parseInt(age) || 40,
      whatsapp: phone.trim(),
      email: email.trim(),
      confirmVia: { whatsapp: !!phone, email: !!email },
    };

    if (editingId) {
      onEditPatient(editingId, patientData);
    } else {
      onAddPatient(patientData);
    }
    setModalOpen(false);
  };

  const toggleProfile = (id: string) => {
    setExpandedId(prev => (prev === id ? null : id));
  };

  // Helper to match dose statuses for a specific patient's medicines
  const getDoseStatus = (p: Patient, medName: string, time: string): "taken" | "pending" | "missed" | "upcoming" => {
    const item = schedule.find(
      (s) => s.name.toLowerCase() === medName.toLowerCase() && s.time === time
    );
    if (item) {
      if (p.id === "p3" && item.status === "pending") {
        return "missed";
      }
      return item.status;
    }
    if (p.status === "all-taken") return "taken";
    if (p.status === "missed") return "missed";
    return "pending";
  };

  return (
    <View style={commonStyles.container}>
      <ScrollView contentContainerStyle={commonStyles.scrollViewContent}>
        {/* Header Title with Action Button */}
        <View style={styles.header}>
          <View>
            <Text style={commonStyles.h1}>Care Network</Text>
            <Text style={commonStyles.subhead}>Add and track adherence for members in your care</Text>
          </View>
          <TouchableOpacity style={styles.addBtn} onPress={openAdd}>
            <Plus size={16} color="#ffffff" />
            <Text style={styles.addBtnText}>Add Member</Text>
          </TouchableOpacity>
        </View>

        {/* Patients Cards List */}
        <View style={styles.cardList}>
          {patients.map((p) => {
            const isExpanded = expandedId === p.id;
            
            // Find medicines tagged to this member
            const taggedMeds = medicines.filter((m) => m.patientIds?.includes(p.id));

            return (
              <View key={p.id} style={commonStyles.card}>
                {/* Upper part: Initials, Name, Adherence */}
                <View style={commonStyles.spaceBetween}>
                  <View style={commonStyles.row}>
                    <View style={styles.avatarBox}>
                      <Text style={styles.avatarText}>{p.initials}</Text>
                    </View>
                    <View>
                      <Text style={commonStyles.h3}>{p.name}</Text>
                      <Text style={commonStyles.subhead}>{p.relation} · {p.age}y</Text>
                    </View>
                  </View>

                  <View style={styles.scoreBadge}>
                    <Text style={styles.scoreText}>{p.adherence}% Adherence</Text>
                  </View>
                </View>

                {/* Sub-bar: Streak and Channel details */}
                <View style={styles.metaRow}>
                  <Text style={styles.metaText}>🔥 {p.streak} day streak</Text>
                  <Text style={styles.metaText}>
                    Channels: {p.whatsapp ? "WhatsApp " : ""}{p.email ? "Email" : ""}
                  </Text>
                </View>

                {/* Dropdown Profile Trigger */}
                <TouchableOpacity 
                  style={styles.profileTrigger} 
                  onPress={() => toggleProfile(p.id)}
                >
                  <Text style={styles.profileTriggerText}>
                    {isExpanded ? "Hide Medication Profile" : "View Medication Profile"}
                  </Text>
                  {isExpanded ? (
                    <ChevronUp size={16} color={theme.colors.brand} />
                  ) : (
                    <ChevronDown size={16} color={theme.colors.brand} />
                  )}
                </TouchableOpacity>

                {/* Collapsible Profile Info */}
                {isExpanded && (
                  <View style={styles.profileContent}>
                    <Text style={styles.sectionTitle}>Tagged Medications ({taggedMeds.length})</Text>
                    
                    <View style={styles.medsGrid}>
                      {taggedMeds.map((med) => (
                        <View key={med.id} style={styles.medSubCard}>
                          <View style={commonStyles.spaceBetween}>
                            <View style={commonStyles.row}>
                              <Pill size={14} color={theme.colors.brand} style={{ marginRight: 6 }} />
                              <Text style={styles.medSubCardName}>{med.name}</Text>
                            </View>
                            <Text style={styles.medSubCardDosage}>{med.dosage}</Text>
                          </View>

                          {/* Time Slots & Status Row */}
                          <View style={styles.timeSlotsBox}>
                            {med.times.map((time) => {
                              const status = getDoseStatus(p, med.name, time);
                              
                              const statusBg = 
                                status === "taken" ? theme.colors.successSoft :
                                status === "pending" ? theme.colors.brandSoft :
                                status === "missed" ? theme.colors.dangerSoft :
                                theme.colors.surface;

                              const statusFg = 
                                status === "taken" ? theme.colors.success :
                                status === "pending" ? theme.colors.brand :
                                status === "missed" ? theme.colors.danger :
                                theme.colors.textMuted;

                              return (
                                <View key={time} style={[styles.timeSlotBadge, { backgroundColor: statusBg }]}>
                                  <Text style={[styles.timeSlotText, { color: statusFg }]}>
                                    {time} · {status.toUpperCase()}
                                  </Text>
                                </View>
                              );
                            })}
                          </View>
                        </View>
                      ))}
                      
                      {taggedMeds.length === 0 && (
                        <Text style={styles.noMedsText}>No medicines tagged to this member.</Text>
                      )}
                    </View>

                    {/* Member Action Panel */}
                    <View style={styles.actionsPanel}>
                      <TouchableOpacity style={styles.actionBtnEdit} onPress={() => openEdit(p)}>
                        <Edit2 size={13} color={theme.colors.brand} />
                        <Text style={styles.actionTextEdit}>Edit Member</Text>
                      </TouchableOpacity>

                      <TouchableOpacity style={styles.actionBtnDelete} onPress={() => onDeletePatient(p.id)}>
                        <Trash2 size={13} color={theme.colors.danger} />
                        <Text style={styles.actionTextDelete}>Remove</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* Add/Edit Modal */}
      <Modal visible={modalOpen} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <Text style={commonStyles.h2}>{editingId ? "Edit Member" : "Add Member"}</Text>
              <TouchableOpacity onPress={() => setModalOpen(false)}>
                <X size={20} color={theme.colors.textMuted} />
              </TouchableOpacity>
            </View>

            {/* Scrollable Form */}
            <ScrollView style={styles.formScroll}>
              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>Full Name</Text>
                <TextInput 
                  value={name} 
                  onChangeText={setName} 
                  placeholder="e.g. Ramesh Rao"
                  style={commonStyles.input}
                />
              </View>

              <View style={styles.formRow}>
                <View style={[styles.formGroup, { flex: 1, marginRight: 8 }]}>
                  <Text style={styles.inputLabel}>Relation</Text>
                  <TextInput 
                    value={relation} 
                    onChangeText={setRelation} 
                    placeholder="e.g. Father"
                    style={commonStyles.input}
                  />
                </View>
                <View style={[styles.formGroup, { flex: 1, marginLeft: 8 }]}>
                  <Text style={styles.inputLabel}>Age</Text>
                  <TextInput 
                    value={age} 
                    onChangeText={setAge} 
                    placeholder="68"
                    keyboardType="numeric"
                    style={commonStyles.input}
                  />
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>WhatsApp / Mobile</Text>
                <TextInput 
                  value={phone} 
                  onChangeText={setPhone} 
                  placeholder="e.g. +91 98765 43210"
                  keyboardType="phone-pad"
                  style={commonStyles.input}
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>Email Address</Text>
                <TextInput 
                  value={email} 
                  onChangeText={setEmail} 
                  placeholder="e.g. ramesh@email.com"
                  keyboardType="email-address"
                  style={commonStyles.input}
                />
              </View>

              {/* Action Buttons */}
              <TouchableOpacity style={[commonStyles.buttonPrimary, { marginTop: 20 }]} onPress={handleSave}>
                <Text style={commonStyles.buttonPrimaryText}>Save Member</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  addBtn: {
    backgroundColor: theme.colors.brand,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: theme.radius.sm,
    gap: 6,
  },
  addBtnText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "700",
  },
  cardList: {
    gap: 12,
  },
  avatarBox: {
    width: 40,
    height: 40,
    borderRadius: theme.radius.sm,
    backgroundColor: theme.colors.brandSoft,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  avatarText: {
    fontSize: 15,
    fontWeight: "900",
    color: theme.colors.brand,
  },
  scoreBadge: {
    backgroundColor: theme.colors.successSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radius.full,
  },
  scoreText: {
    color: theme.colors.success,
    fontSize: 10,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  metaText: {
    fontSize: 11,
    color: theme.colors.textMuted,
    fontWeight: "600",
  },
  profileTrigger: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
    gap: 6,
  },
  profileTriggerText: {
    color: theme.colors.brand,
    fontWeight: "700",
    fontSize: 12,
  },
  profileContent: {
    marginTop: 16,
    backgroundColor: "#fafafa",
    borderRadius: theme.radius.sm,
    padding: 12,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
    color: theme.colors.textMuted,
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  medsGrid: {
    gap: 8,
  },
  medSubCard: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    padding: 10,
  },
  medSubCardName: {
    fontSize: 13,
    fontWeight: "700",
    color: theme.colors.text,
  },
  medSubCardDosage: {
    fontSize: 11,
    color: theme.colors.textMuted,
  },
  timeSlotsBox: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 8,
  },
  timeSlotBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  timeSlotText: {
    fontSize: 9,
    fontWeight: "700",
  },
  noMedsText: {
    fontSize: 12,
    color: theme.colors.textMuted,
    fontStyle: "italic",
    paddingVertical: 4,
  },
  actionsPanel: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 8,
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingTop: 10,
  },
  actionBtnEdit: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.brandSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    gap: 4,
  },
  actionTextEdit: {
    color: theme.colors.brand,
    fontSize: 10,
    fontWeight: "700",
  },
  actionBtnDelete: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.dangerSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    gap: 4,
  },
  actionTextDelete: {
    color: theme.colors.danger,
    fontSize: 10,
    fontWeight: "700",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.4)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: theme.colors.card,
    borderTopLeftRadius: theme.radius.lg,
    borderTopRightRadius: theme.radius.lg,
    padding: 24,
    maxHeight: "80%",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  formScroll: {
    marginBottom: 20,
  },
  formGroup: {
    marginBottom: 14,
  },
  formRow: {
    flexDirection: "row",
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: theme.colors.textMuted,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
});
