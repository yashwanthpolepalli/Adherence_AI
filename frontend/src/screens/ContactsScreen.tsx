import React, { useState, useEffect } from "react";
import { View, Text, ScrollView, TouchableOpacity, TextInput, Modal, StyleSheet, ActivityIndicator } from "react-native";
import { Plus, X, Sparkles, MessageCircle, Mail, Bell, Edit2, Trash2 } from "lucide-react-native";
import { theme, commonStyles } from "../theme/styles";

interface ContactsScreenProps {
  backendUrl: string;
  showToast: (msg: string, desc?: string | null) => void;
}

interface Contact {
  id: string;
  name: string;
  role: string;
  phone: string;
  language?: string;
  channels: {
    aiAgent: boolean;
    whatsapp: boolean;
    email: boolean;
    push: boolean;
  };
}

const AVAILABLE_LANGUAGES = [
  { code: "english", label: "English", flag: "🇺🇸" },
  { code: "hindi", label: "Hindi", flag: "🇮🇳" },
  { code: "tamil", label: "Tamil", flag: "🇮🇳" },
  { code: "telugu", label: "Telugu", flag: "🇮🇳" },
  { code: "kannada", label: "Kannada", flag: "🇮🇳" },
  { code: "bengali", label: "Bengali", flag: "🇮🇳" },
  { code: "marathi", label: "Marathi", flag: "🇮🇳" },
  { code: "gujarati", label: "Gujarati", flag: "🇮🇳" },
];

export default function ContactsScreen({ backendUrl, showToast }: ContactsScreenProps) {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [phone, setPhone] = useState("");
  const [language, setLanguage] = useState("english");

  const fetchContacts = async () => {
    try {
      const res = await fetch(`${backendUrl}/api/contacts`);
      if (res.ok) {
        const data = await res.json();
        setContacts(data);
      }
    } catch (e) {
      showToast("Error loading contacts", "Check backend connection");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchContacts();
  }, [backendUrl]);

  const toggleChannel = async (id: string, channelKey: keyof Contact["channels"]) => {
    const contact = contacts.find(c => c.id === id);
    if (!contact) return;

    const updatedChannels = { ...contact.channels, [channelKey]: !contact.channels[channelKey] };
    const updatedContact = { ...contact, channels: updatedChannels };

    // Optimistic state update
    setContacts(prev => prev.map(c => c.id === id ? updatedContact : c));

    try {
      const res = await fetch(`${backendUrl}/api/contacts/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: contact.name,
          role: contact.role,
          phone: contact.phone,
          language: contact.language || "english",
          channels: updatedChannels
        })
      });
      if (!res.ok) {
        // Revert on failure
        setContacts(prev => prev.map(c => c.id === id ? contact : c));
        showToast("Error updating channels", "Backend error");
      }
    } catch (e) {
      setContacts(prev => prev.map(c => c.id === id ? contact : c));
      showToast("Error updating channels", "Check backend connection");
    }
  };

  const openAdd = () => {
    setName("");
    setRole("");
    setPhone("");
    setLanguage("english");
    setEditingId(null);
    setModalOpen(true);
  };

  const openEdit = (c: Contact) => {
    setName(c.name);
    setRole(c.role);
    setPhone(c.phone);
    setLanguage(c.language || "english");
    setEditingId(c.id);
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!name.trim() || !phone.trim()) return;

    const currentContact = editingId ? contacts.find(c => c.id === editingId) : null;
    const channels = currentContact?.channels || {
      aiAgent: true,
      whatsapp: true,
      email: false,
      push: false
    };

    const payload = {
      name: name.trim(),
      role: role.trim() || "Family",
      phone: phone.trim(),
      language,
      channels
    };

    try {
      if (editingId) {
        const res = await fetch(`${backendUrl}/api/contacts/${editingId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        if (res.ok) {
          showToast("Contact updated", `${payload.name} saved.`);
          fetchContacts();
          setModalOpen(false);
        } else {
          showToast("Update failed", "Check your inputs.");
        }
      } else {
        const res = await fetch(`${backendUrl}/api/contacts`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        if (res.ok) {
          showToast("Contact added", `${payload.name} saved.`);
          fetchContacts();
          setModalOpen(false);
        } else {
          showToast("Creation failed", "Check your inputs.");
        }
      }
    } catch (e) {
      showToast("Error saving contact", "Check backend connection.");
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`${backendUrl}/api/contacts/${id}`, {
        method: "DELETE"
      });
      if (res.ok) {
        showToast("Contact deleted", "Successfully removed from alerts.");
        fetchContacts();
        setModalOpen(false);
      } else {
        showToast("Delete failed", "Could not remove contact.");
      }
    } catch (e) {
      showToast("Error deleting contact", "Check backend connection.");
    }
  };

  return (
    <View style={commonStyles.container}>
      <ScrollView contentContainerStyle={commonStyles.scrollViewContent}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={commonStyles.h1}>Alert Contacts</Text>
            <Text style={commonStyles.subhead}>Who gets notified and through which channels</Text>
          </View>
          <TouchableOpacity style={styles.addBtn} onPress={openAdd}>
            <Plus size={16} color="#ffffff" />
            <Text style={styles.addBtnText}>Add</Text>
          </TouchableOpacity>
        </View>

        {loading ? (
          <ActivityIndicator size="large" color={theme.colors.brand} style={{ marginTop: 40 }} />
        ) : (
          /* Contacts List */
          <View style={styles.contactsList}>
            {contacts.map((c) => {
              const initials = c.name.split(" ").map(n => n[0]).join("").slice(0, 2);

              return (
                <View key={c.id} style={styles.contactCard}>
                  {/* Details info with Edit Button */}
                  <View style={commonStyles.spaceBetween}>
                    <View style={commonStyles.row}>
                      <View style={styles.avatarBox}>
                        <Text style={styles.avatarText}>{initials}</Text>
                      </View>
                      <View>
                        <Text style={commonStyles.h3}>{c.name}</Text>
                        <Text style={commonStyles.subhead}>
                          {c.role} · {c.phone}
                          {c.language ? ` · 🗣️ ${c.language.charAt(0).toUpperCase() + c.language.slice(1)}` : ""}
                        </Text>
                      </View>
                    </View>

                    {/* Edit Pencil Icon Button */}
                    <TouchableOpacity onPress={() => openEdit(c)} style={styles.editIconBtn}>
                      <Edit2 size={15} color={theme.colors.brand} />
                    </TouchableOpacity>
                  </View>

                  {/* Toggles bar */}
                  <View style={styles.channelRow}>
                    <TouchableOpacity 
                      style={[styles.channelBtn, c.channels.aiAgent && styles.channelBtnActive]} 
                      onPress={() => toggleChannel(c.id, "aiAgent")}
                    >
                      <Sparkles size={12} color={c.channels.aiAgent ? "#ffffff" : theme.colors.textMuted} />
                      <Text style={[styles.channelBtnText, c.channels.aiAgent && styles.channelBtnTextActive]}>Call</Text>
                    </TouchableOpacity>

                    <TouchableOpacity 
                      style={[styles.channelBtn, c.channels.whatsapp && styles.channelBtnActive]} 
                      onPress={() => toggleChannel(c.id, "whatsapp")}
                    >
                      <MessageCircle size={12} color={c.channels.whatsapp ? "#ffffff" : theme.colors.textMuted} />
                      <Text style={[styles.channelBtnText, c.channels.whatsapp && styles.channelBtnTextActive]}>WhatsApp</Text>
                    </TouchableOpacity>

                    <TouchableOpacity 
                      style={[styles.channelBtn, c.channels.email && styles.channelBtnActive]} 
                      onPress={() => toggleChannel(c.id, "email")}
                    >
                      <Mail size={12} color={c.channels.email ? "#ffffff" : theme.colors.textMuted} />
                      <Text style={[styles.channelBtnText, c.channels.email && styles.channelBtnTextActive]}>Email</Text>
                    </TouchableOpacity>

                    <TouchableOpacity 
                      style={[styles.channelBtn, c.channels.push && styles.channelBtnActive]} 
                      onPress={() => toggleChannel(c.id, "push")}
                    >
                      <Bell size={12} color={c.channels.push ? "#ffffff" : theme.colors.textMuted} />
                      <Text style={[styles.channelBtnText, c.channels.push && styles.channelBtnTextActive]}>Push</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
            
            {!loading && contacts.length === 0 && (
              <View style={styles.emptyState}>
                <Text style={styles.emptyText}>No alert contacts configured yet.</Text>
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* Add / Edit Contact Modal */}
      <Modal visible={modalOpen} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <Text style={commonStyles.h2}>{editingId ? "Edit Alert Contact" : "Add Alert Contact"}</Text>
              <TouchableOpacity onPress={() => setModalOpen(false)}>
                <X size={20} color={theme.colors.textMuted} />
              </TouchableOpacity>
            </View>

            {/* Scrollable Form */}
            <ScrollView style={styles.formScroll}>
              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>Name</Text>
                <TextInput 
                  value={name} 
                  onChangeText={setName} 
                  placeholder="e.g. Karthik Rao"
                  style={commonStyles.input}
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>Role</Text>
                <TextInput 
                  value={role} 
                  onChangeText={setRole} 
                  placeholder="e.g. Son, Doctor, Caretaker"
                  style={commonStyles.input}
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>Phone / Mobile Number</Text>
                <TextInput 
                  value={phone} 
                  onChangeText={setPhone} 
                  placeholder="e.g. +91 98765 22222"
                  keyboardType="phone-pad"
                  style={commonStyles.input}
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>🗣️ Outbound Call Language</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.langScroll}>
                  {AVAILABLE_LANGUAGES.map((l) => (
                    <TouchableOpacity
                      key={l.code}
                      style={[styles.langChip, language === l.code && styles.langChipSelected]}
                      onPress={() => setLanguage(l.code)}
                    >
                      <Text style={styles.langFlag}>{l.flag}</Text>
                      <Text style={[styles.langChipText, language === l.code && styles.langChipTextSelected]}>
                        {l.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              {/* Action Buttons */}
              <View style={styles.modalActions}>
                <TouchableOpacity style={[commonStyles.buttonPrimary, { flex: 1 }]} onPress={handleSave}>
                  <Text style={commonStyles.buttonPrimaryText}>Save Contact</Text>
                </TouchableOpacity>

                {editingId && (
                  <TouchableOpacity style={styles.deleteBtn} onPress={() => handleDelete(editingId)}>
                    <Trash2 size={18} color={theme.colors.danger} />
                  </TouchableOpacity>
                )}
              </View>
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
  contactsList: {
    gap: 12,
  },
  contactCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.md,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  avatarBox: {
    width: 38,
    height: 38,
    borderRadius: 8,
    backgroundColor: theme.colors.brandSoft,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  avatarText: {
    fontSize: 14,
    fontWeight: "800",
    color: theme.colors.brand,
  },
  editIconBtn: {
    padding: 6,
    backgroundColor: theme.colors.brandSoft,
    borderRadius: 6,
  },
  channelRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  channelBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.surface,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    gap: 4,
  },
  channelBtnActive: {
    backgroundColor: theme.colors.brand,
  },
  channelBtnText: {
    fontSize: 10,
    fontWeight: "700",
    color: theme.colors.textMuted,
  },
  channelBtnTextActive: {
    color: "#ffffff",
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
  inputLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: theme.colors.textMuted,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  modalActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 20,
  },
  deleteBtn: {
    backgroundColor: theme.colors.dangerSoft,
    padding: 12,
    borderRadius: theme.radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyState: {
    padding: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: {
    color: theme.colors.textMuted,
    fontSize: 13,
  },
  langScroll: {
    flexDirection: "row",
    marginTop: 4,
    gap: 8,
    paddingVertical: 4,
  },
  langChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
    gap: 4,
  },
  langChipSelected: {
    backgroundColor: theme.colors.brandSoft,
    borderColor: theme.colors.brand,
  },
  langFlag: {
    fontSize: 14,
  },
  langChipText: {
    fontSize: 12,
    fontWeight: "700",
    color: theme.colors.textMuted,
  },
  langChipTextSelected: {
    color: theme.colors.brand,
  },
});
