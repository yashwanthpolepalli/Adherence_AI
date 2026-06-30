import React, { useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, TextInput, Modal, StyleSheet } from "react-native";
import { Pill, Plus, ChevronDown, ChevronUp, Edit2, Trash2, X, AlertTriangle } from "lucide-react-native";
import { theme, commonStyles } from "../theme/styles";
import { Medicine, Patient } from "../lib/mock-data";

interface MedicinesScreenProps {
  medicines: Medicine[];
  patients: Patient[];
  onAddMedicine: (m: Omit<Medicine, "id">) => void;
  onEditMedicine: (id: string, m: Partial<Medicine>) => void;
  onDeleteMedicine: (id: string) => void;
}

export default function MedicinesScreen({
  medicines: list,
  patients,
  onAddMedicine,
  onEditMedicine,
  onDeleteMedicine,
}: MedicinesScreenProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  
  // Dialog State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  
  const [name, setName] = useState("");
  const [dosage, setDosage] = useState("");
  const [condition, setCondition] = useState("");
  const [timesInput, setTimesInput] = useState("08:00 AM");
  const [remaining, setRemaining] = useState("30");
  const [total, setTotal] = useState("30");
  const [selectedPatients, setSelectedPatients] = useState<string[]>([]);
  const [memberDropdownOpen, setMemberDropdownOpen] = useState(false);

  const openAdd = () => {
    setName("");
    setDosage("");
    setCondition("");
    setTimesInput("08:00 AM");
    setRemaining("30");
    setTotal("30");
    setSelectedPatients([]);
    setEditingId(null);
    setMemberDropdownOpen(false);
    setModalOpen(true);
  };

  const openEdit = (m: Medicine) => {
    setEditingId(m.id);
    setName(m.name);
    setDosage(m.dosage);
    setCondition(m.condition);
    setTimesInput(m.times.join(", "));
    setRemaining(String(m.remaining));
    setTotal(String(m.total));
    setSelectedPatients(m.patientIds || []);
    setMemberDropdownOpen(false);
    setModalOpen(true);
  };

  const handleSave = () => {
    if (!name.trim()) return;
    
    // Parse times
    const times = timesInput.split(",").map(t => t.trim()).filter(Boolean);
    
    const medData = {
      name: name.trim(),
      dosage: dosage.trim() || "1 Tablet",
      condition: condition.trim() || "General",
      times,
      remaining: parseInt(remaining) || 30,
      total: parseInt(total) || 30,
      startDate: "2026-06-24",
      endDate: "2026-09-24",
      patientIds: selectedPatients,
    };

    if (editingId) {
      onEditMedicine(editingId, medData);
    } else {
      onAddMedicine(medData);
    }
    setModalOpen(false);
  };

  const toggleSelectPatient = (pId: string) => {
    setSelectedPatients(prev => 
      prev.includes(pId) ? prev.filter(id => id !== pId) : [...prev, pId]
    );
  };

  const toggleExpand = (id: string) => {
    setExpandedId(prev => (prev === id ? null : id));
  };

  return (
    <View style={commonStyles.container}>
      <ScrollView contentContainerStyle={commonStyles.scrollViewContent}>
        {/* Header Title with Action Button */}
        <View style={styles.header}>
          <View>
            <Text style={commonStyles.h1}>Medicines</Text>
            <Text style={commonStyles.subhead}>Manage and tag prescriptions for your family</Text>
          </View>
          <TouchableOpacity style={styles.addBtn} onPress={openAdd}>
            <Plus size={16} color="#ffffff" />
            <Text style={styles.addBtnText}>Add Medicine</Text>
          </TouchableOpacity>
        </View>

        {/* Medicines List */}
        <View style={styles.medList}>
          {list.map((med) => {
            const isExpanded = expandedId === med.id;
            const isLowStock = med.remaining <= 5;
            
            // Get patient info for tagged members
            const taggedMembers = patients.filter((p) => med.patientIds?.includes(p.id));

            return (
              <View key={med.id} style={styles.medCardContainer}>
                {/* Main Card Header (Togglable) */}
                <TouchableOpacity 
                  style={[styles.medCardHeader, isExpanded && styles.medCardHeaderActive]} 
                  onPress={() => toggleExpand(med.id)}
                  activeOpacity={0.7}
                >
                  <View style={commonStyles.row}>
                    <View style={styles.pillIconBox}>
                      <Pill size={18} color={theme.colors.brand} />
                    </View>
                    <View>
                      <Text style={styles.medName}>{med.name}</Text>
                      <Text style={styles.medSub}>{med.dosage} · {med.condition}</Text>
                    </View>
                  </View>

                  <View style={commonStyles.row}>
                    {/* Low stock indicator */}
                    {isLowStock && (
                      <View style={styles.lowStockBadge}>
                        <Text style={styles.lowStockText}>Low Stock</Text>
                      </View>
                    )}
                    
                    {/* Collapsible toggle */}
                    {isExpanded ? (
                      <ChevronUp size={20} color={theme.colors.textMuted} />
                    ) : (
                      <ChevronDown size={20} color={theme.colors.textMuted} />
                    )}
                  </View>
                </TouchableOpacity>

                {/* Collapsible Content */}
                {isExpanded && (
                  <View style={styles.expandedContent}>
                    {/* Details row */}
                    <View style={styles.detailsSection}>
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Schedule Slots</Text>
                        <Text style={styles.detailValue}>{med.times.join(", ")}</Text>
                      </View>
                      
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Stock Left</Text>
                        <Text style={[styles.detailValue, isLowStock && { color: theme.colors.danger, fontWeight: "800" }]}>
                          {med.remaining} / {med.total} remaining
                        </Text>
                      </View>

                      {/* Tagged Members */}
                      <View style={styles.detailRow}>
                        <Text style={styles.detailLabel}>Tagged Members ({taggedMembers.length})</Text>
                        <View style={styles.membersRow}>
                          {taggedMembers.map((m) => (
                            <View key={m.id} style={styles.taggedMemberChip}>
                              <View style={styles.memberAvatar}>
                                <Text style={styles.avatarText}>{m.initials}</Text>
                              </View>
                              <Text style={styles.taggedMemberName}>{m.name}</Text>
                            </View>
                          ))}
                          {taggedMembers.length === 0 && (
                            <Text style={styles.noMembersText}>No members tagged</Text>
                          )}
                        </View>
                      </View>
                    </View>

                    {/* Actions Panel */}
                    <View style={styles.actionsPanel}>
                      <TouchableOpacity style={styles.actionBtnEdit} onPress={() => openEdit(med)}>
                        <Edit2 size={14} color={theme.colors.brand} />
                        <Text style={styles.actionTextEdit}>Edit</Text>
                      </TouchableOpacity>
                      
                      <TouchableOpacity style={styles.actionBtnDelete} onPress={() => onDeleteMedicine(med.id)}>
                        <Trash2 size={14} color={theme.colors.danger} />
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
              <Text style={commonStyles.h2}>{editingId ? "Edit Medicine" : "Add Medicine"}</Text>
              <TouchableOpacity onPress={() => setModalOpen(false)}>
                <X size={20} color={theme.colors.textMuted} />
              </TouchableOpacity>
            </View>

            {/* Scrollable Form */}
            <ScrollView style={styles.formScroll}>
              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>Medicine Name</Text>
                <TextInput 
                  value={name} 
                  onChangeText={setName} 
                  placeholder="e.g. Paracetamol"
                  style={commonStyles.input}
                />
              </View>

              <View style={styles.formRow}>
                <View style={[styles.formGroup, { flex: 1, marginRight: 8 }]}>
                  <Text style={styles.inputLabel}>Dosage</Text>
                  <TextInput 
                    value={dosage} 
                    onChangeText={setDosage} 
                    placeholder="e.g. 500mg"
                    style={commonStyles.input}
                  />
                </View>
                <View style={[styles.formGroup, { flex: 1, marginLeft: 8 }]}>
                  <Text style={styles.inputLabel}>Condition</Text>
                  <TextInput 
                    value={condition} 
                    onChangeText={setCondition} 
                    placeholder="e.g. Fever"
                    style={commonStyles.input}
                  />
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>Reminder Slots (comma separated)</Text>
                <TextInput 
                  value={timesInput} 
                  onChangeText={setTimesInput} 
                  placeholder="e.g. 08:00 AM, 08:00 PM"
                  style={commonStyles.input}
                />
              </View>

              <View style={styles.formRow}>
                <View style={[styles.formGroup, { flex: 1, marginRight: 8 }]}>
                  <Text style={styles.inputLabel}>Current Pills</Text>
                  <TextInput 
                    value={remaining} 
                    onChangeText={setRemaining} 
                    keyboardType="numeric"
                    style={commonStyles.input}
                  />
                </View>
                <View style={[styles.formGroup, { flex: 1, marginLeft: 8 }]}>
                  <Text style={styles.inputLabel}>Total Pills Pack</Text>
                  <TextInput 
                    value={total} 
                    onChangeText={setTotal} 
                    keyboardType="numeric"
                    style={commonStyles.input}
                  />
                </View>
              </View>

              {/* Patient Tagging Dropdown */}
              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>Tag Care Members</Text>
                <TouchableOpacity 
                  style={styles.dropdownTrigger}
                  onPress={() => setMemberDropdownOpen(!memberDropdownOpen)}
                >
                  <Text style={styles.dropdownTriggerText}>
                    {selectedPatients.length === 0 
                      ? "Select Members to Tag..." 
                      : `${selectedPatients.length} Member(s) Tagged`
                    }
                  </Text>
                  <ChevronDown size={16} color={theme.colors.textMuted} />
                </TouchableOpacity>

                {memberDropdownOpen && (
                  <View style={styles.dropdownContent}>
                    {patients.map((p) => {
                      const isSelected = selectedPatients.includes(p.id);
                      return (
                        <TouchableOpacity 
                          key={p.id} 
                          style={styles.checkboxRow}
                          onPress={() => toggleSelectPatient(p.id)}
                        >
                          <View style={[styles.checkbox, isSelected && styles.checkboxActive]}>
                            {isSelected && <View style={styles.checkboxInner} />}
                          </View>
                          <Text style={styles.checkboxLabel}>{p.name} ({p.relation})</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </View>

              {/* Action Buttons */}
              <TouchableOpacity style={[commonStyles.buttonPrimary, { marginTop: 24, marginBottom: 20 }]} onPress={handleSave}>
                <Text style={commonStyles.buttonPrimaryText}>Save Medicine</Text>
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
  medList: {
    gap: 12,
  },
  medCardContainer: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    overflow: "hidden",
  },
  medCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
  },
  medCardHeaderActive: {
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  pillIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: theme.colors.brandSoft,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  medName: {
    fontSize: 15,
    fontWeight: "700",
    color: theme.colors.text,
  },
  medSub: {
    fontSize: 12,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  lowStockBadge: {
    backgroundColor: theme.colors.dangerSoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginRight: 8,
  },
  lowStockText: {
    color: theme.colors.danger,
    fontSize: 9,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  expandedContent: {
    padding: 16,
    backgroundColor: "#fafafa",
  },
  detailsSection: {
    gap: 12,
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  detailLabel: {
    fontSize: 12,
    color: theme.colors.textMuted,
    fontWeight: "600",
  },
  detailValue: {
    fontSize: 12,
    color: theme.colors.text,
    fontWeight: "700",
  },
  membersRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  memberAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: theme.colors.brandSoft,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#ffffff",
  },
  taggedMemberChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.brandSoft,
    paddingRight: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.colors.brand + "20",
    gap: 6,
  },
  taggedMemberName: {
    fontSize: 11,
    fontWeight: "700",
    color: theme.colors.brand,
  },
  avatarText: {
    fontSize: 10,
    fontWeight: "900",
    color: theme.colors.brand,
  },
  noMembersText: {
    fontSize: 12,
    color: theme.colors.textMuted,
    fontStyle: "italic",
  },
  actionsPanel: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingTop: 12,
  },
  actionBtnEdit: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.brandSoft,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 4,
  },
  actionTextEdit: {
    color: theme.colors.brand,
    fontSize: 11,
    fontWeight: "700",
  },
  actionBtnDelete: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.dangerSoft,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 4,
  },
  actionTextDelete: {
    color: theme.colors.danger,
    fontSize: 11,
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
  dropdownTrigger: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  dropdownTriggerText: {
    fontSize: 14,
    color: theme.colors.text,
    fontWeight: "500",
  },
  dropdownContent: {
    backgroundColor: theme.colors.card,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    marginTop: 4,
    padding: 8,
    gap: 8,
  },
  checkboxRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 6,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: theme.colors.border,
    marginRight: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxActive: {
    borderColor: theme.colors.brand,
    backgroundColor: theme.colors.brand,
  },
  checkboxInner: {
    width: 8,
    height: 8,
    borderRadius: 2,
    backgroundColor: "#ffffff",
  },
  checkboxLabel: {
    fontSize: 13,
    color: theme.colors.text,
    fontWeight: "600",
  },
});
