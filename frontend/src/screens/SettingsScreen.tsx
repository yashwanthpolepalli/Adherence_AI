import React, { useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, Switch, TextInput, Modal, StyleSheet } from "react-native";
import { Check, Edit2, ShieldCheck, HelpCircle } from "lucide-react-native";
import { theme, commonStyles } from "../theme/styles";

interface SettingsScreenProps {
  onNavigate: (screen: string) => void;
}

export default function SettingsScreen({ onNavigate }: SettingsScreenProps) {
  // Account State
  const [name, setName] = useState("Anita Rao");
  const [phone, setPhone] = useState("+91 98765 11111");
  const [email, setEmail] = useState("anita.rao@example.com");
  
  const [isEditing, setIsEditing] = useState(false);
  const [tempName, setTempName] = useState(name);
  const [tempPhone, setTempPhone] = useState(phone);
  const [tempEmail, setTempEmail] = useState(email);

  // Preference switches state
  const [aiAgent, setAiAgent] = useState(true);
  const [whatsapp, setWhatsapp] = useState(true);
  const [emailFallback, setEmailFallback] = useState(true);
  const [push, setPush] = useState(true);
  const [consent, setConsent] = useState(true);
  const [marketing, setMarketing] = useState(false);

  const startEdit = () => {
    setTempName(name);
    setTempPhone(phone);
    setTempEmail(email);
    setIsEditing(true);
  };

  const saveEdit = () => {
    setName(tempName);
    setPhone(tempPhone);
    setEmail(tempEmail);
    setIsEditing(false);
  };

  return (
    <ScrollView style={commonStyles.container} contentContainerStyle={commonStyles.scrollViewContent}>
      {/* Title */}
      <View style={styles.header}>
        <Text style={commonStyles.h1}>Settings</Text>
        <Text style={commonStyles.subhead}>Manage profile preferences and alert channels</Text>
      </View>

      {/* Account Section */}
      <View style={commonStyles.card}>
        <View style={commonStyles.spaceBetween}>
          <Text style={styles.sectionTitle}>Account Profile</Text>
          {!isEditing && (
            <TouchableOpacity onPress={startEdit}>
              <Text style={styles.editLinkText}>Edit</Text>
            </TouchableOpacity>
          )}
        </View>

        {isEditing ? (
          <View style={styles.editForm}>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Full Name</Text>
              <TextInput value={tempName} onChangeText={setTempName} style={commonStyles.input} />
            </View>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Mobile Number</Text>
              <TextInput value={tempPhone} onChangeText={setTempPhone} style={commonStyles.input} keyboardType="phone-pad" />
            </View>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Email Address</Text>
              <TextInput value={tempEmail} onChangeText={setTempEmail} style={commonStyles.input} keyboardType="email-address" />
            </View>
            
            <View style={styles.formActions}>
              <TouchableOpacity style={commonStyles.buttonSecondary} onPress={() => setIsEditing(false)}>
                <Text style={commonStyles.buttonSecondaryText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={commonStyles.buttonPrimary} onPress={saveEdit}>
                <Text style={commonStyles.buttonPrimaryText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={styles.profileDetails}>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Full Name</Text>
              <Text style={styles.detailValue}>{name}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Mobile Number</Text>
              <Text style={styles.detailValue}>{phone}</Text>
            </View>
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Email Address</Text>
              <Text style={styles.detailValue}>{email}</Text>
            </View>
          </View>
        )}
      </View>

      {/* Preferences Section */}
      <View style={commonStyles.card}>
        <Text style={styles.sectionTitle}>Alert Channels</Text>
        
        <View style={styles.toggleRow}>
          <View style={styles.toggleTextContainer}>
            <Text style={styles.toggleLabel}>AI Agent Calls</Text>
            <Text style={styles.toggleDesc}>Confirm medication ingestion daily via outbound call</Text>
          </View>
          <Switch 
            value={aiAgent} 
            onValueChange={setAiAgent} 
            trackColor={{ true: theme.colors.brand, false: theme.colors.border }}
          />
        </View>

        <View style={styles.toggleRow}>
          <View style={styles.toggleTextContainer}>
            <Text style={styles.toggleLabel}>WhatsApp messages</Text>
            <Text style={styles.toggleDesc}>Send reminders and missed-dose alerts on WhatsApp</Text>
          </View>
          <Switch 
            value={whatsapp} 
            onValueChange={setWhatsapp} 
            trackColor={{ true: theme.colors.brand, false: theme.colors.border }}
          />
        </View>

        <View style={styles.toggleRow}>
          <View style={styles.toggleTextContainer}>
            <Text style={styles.toggleLabel}>Email fallback</Text>
            <Text style={styles.toggleDesc}>Send email alert when WhatsApp delivery fails</Text>
          </View>
          <Switch 
            value={emailFallback} 
            onValueChange={setEmailFallback} 
            trackColor={{ true: theme.colors.brand, false: theme.colors.border }}
          />
        </View>

        <View style={styles.toggleRow}>
          <View style={styles.toggleTextContainer}>
            <Text style={styles.toggleLabel}>Push notifications</Text>
            <Text style={styles.toggleDesc}>Real-time push alerts on your caregiver device</Text>
          </View>
          <Switch 
            value={push} 
            onValueChange={setPush} 
            trackColor={{ true: theme.colors.brand, false: theme.colors.border }}
          />
        </View>
      </View>

      {/* Consent Section */}
      <View style={commonStyles.card}>
        <Text style={styles.sectionTitle}>Mandatory Consent</Text>
        
        <View style={styles.toggleRow}>
          <View style={styles.toggleTextContainer}>
            <Text style={styles.toggleLabel}>Calls, Email & WhatsApp Consent</Text>
            <Text style={styles.toggleDesc}>Authorize reminder engine outbound alerts</Text>
          </View>
          <Switch 
            value={consent} 
            onValueChange={setConsent} 
            trackColor={{ true: theme.colors.brand, false: theme.colors.border }}
          />
        </View>

        <View style={styles.toggleRow}>
          <View style={styles.toggleTextContainer}>
            <Text style={styles.toggleLabel}>Marketing updates</Text>
            <Text style={styles.toggleDesc}>Receive product update newsletters</Text>
          </View>
          <Switch 
            value={marketing} 
            onValueChange={setMarketing} 
            trackColor={{ true: theme.colors.brand, false: theme.colors.border }}
          />
        </View>
      </View>

      {/* Billing Navigation */}
      <View style={commonStyles.card}>
        <Text style={styles.sectionTitle}>Subscription Details</Text>
        <Text style={[commonStyles.subhead, { marginBottom: 12 }]}>
          You are currently in a 12-day trial plan
        </Text>
        <TouchableOpacity style={commonStyles.buttonPrimary} onPress={() => onNavigate("subscription")}>
          <Text style={commonStyles.buttonPrimaryText}>Upgrade Plan</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  header: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
    color: theme.colors.textMuted,
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  editLinkText: {
    color: theme.colors.brand,
    fontWeight: "700",
    fontSize: 13,
  },
  profileDetails: {
    gap: 12,
  },
  detailRow: {
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    paddingBottom: 8,
  },
  detailLabel: {
    fontSize: 10,
    fontWeight: "700",
    color: theme.colors.textMuted,
    textTransform: "uppercase",
  },
  detailValue: {
    fontSize: 14,
    color: theme.colors.text,
    fontWeight: "600",
    marginTop: 2,
  },
  editForm: {
    gap: 12,
  },
  fieldGroup: {
    gap: 4,
  },
  fieldLabel: {
    fontSize: 11,
    color: theme.colors.textMuted,
    fontWeight: "700",
  },
  formActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 8,
    marginTop: 10,
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  toggleTextContainer: {
    flex: 1,
    marginRight: 16,
  },
  toggleLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: theme.colors.text,
  },
  toggleDesc: {
    fontSize: 11,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
});
