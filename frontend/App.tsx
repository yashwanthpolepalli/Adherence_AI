import React, { useState, useEffect } from "react";
import { SafeAreaView, View, Text, TouchableOpacity, StyleSheet, Modal, ScrollView, Animated, Platform, ActivityIndicator } from "react-native";
import { StatusBar } from "expo-status-bar";
import { LayoutDashboard, Pill, Users, BarChart3, Settings, Sparkles, MessageCircle, AlertTriangle, X, ClipboardList } from "lucide-react-native";

// Import styling
import { theme } from "./src/theme/styles";

// Import data structures
import { Patient, Medicine, ScheduleItem } from "./src/lib/mock-data";

// Import screens
import DashboardScreen from "./src/screens/DashboardScreen";
import MedicinesScreen from "./src/screens/MedicinesScreen";
import PatientsScreen from "./src/screens/PatientsScreen";
import ReportsScreen from "./src/screens/ReportsScreen";
import SettingsScreen from "./src/screens/SettingsScreen";
import ContactsScreen from "./src/screens/ContactsScreen";
import MissedDosesScreen from "./src/screens/MissedDosesScreen";
import SubscriptionScreen from "./src/screens/SubscriptionScreen";
import UploadPrescriptionScreen from "./src/screens/UploadPrescriptionScreen";
import DailyDosesScreen from "./src/screens/DailyDosesScreen";

// Dynamic API Host resolver
const getBackendUrl = () => {
  if (Platform.OS === "web" && typeof window !== "undefined") {
    return `http://${window.location.hostname}:8000`;
  }
  return "http://192.168.0.7:8000";
};

export default function App() {
  const BACKEND_URL = getBackendUrl();

  // Global States loaded from API
  const [patients, setPatients] = useState<Patient[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [schedule, setSchedule] = useState<ScheduleItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Detail view/overlays stack navigation
  const [overlayScreen, setOverlayScreen] = useState<string | null>(null);

  // Toast Notification state
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastSub, setToastSub] = useState<string | null>(null);
  const [toastOpen, setToastOpen] = useState(false);

  const showToast = (msg: string, desc: string | null = null) => {
    setToastMessage(msg);
    setToastSub(desc);
    setToastOpen(true);
    setTimeout(() => {
      setToastOpen(false);
    }, 4000);
  };

  // Fetch all data from Backend SQLite
  const fetchData = async () => {
    try {
      const [patRes, medRes, schedRes] = await Promise.all([
        fetch(`${BACKEND_URL}/api/patients`),
        fetch(`${BACKEND_URL}/api/medicines`),
        fetch(`${BACKEND_URL}/api/schedule`)
      ]);

      const pats = await patRes.json();
      const meds = await medRes.json();
      const scheds = await schedRes.json();

      setPatients(pats);
      setMedicines(meds);
      setSchedule(scheds);
    } catch (e) {
      console.error("API error", e);
      showToast("Connection Error", "Could not synchronize with FastAPI server.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const [activeTab, setActiveTab] = useState<string>("dashboard");

  // --- Medicine Handlers ---
  const handleMarkTaken = async (id: string) => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/schedule/${id}/taken`, {
        method: "POST"
      });
      if (res.ok) {
        showToast("Dose marked as taken", "Adherence score updated.");
        fetchData();
      }
    } catch (e) {
      showToast("Error updating status");
    }
  };

  const handleMarkMissed = async (id: string) => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/schedule/${id}/missed`, {
        method: "POST"
      });
      if (res.ok) {
        showToast("Dose marked as missed", "Family notified.");
        fetchData();
      }
    } catch (e) {
      showToast("Error updating status");
    }
  };

  const handleAddMedicine = async (newMed: Omit<Medicine, "id">) => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/medicines`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: json_payload_med(newMed)
      });
      if (res.ok) {
        showToast(`${newMed.name} added successfully!`, "Schedule updated.");
        fetchData();
      }
    } catch (e) {
      showToast("Error adding medicine");
    }
  };

  const json_payload_med = (med: any) => {
    return JSON.stringify({
      name: med.name,
      dosage: med.dosage,
      condition: med.condition,
      times: med.times,
      remaining: med.remaining,
      total: med.total,
      startDate: med.startDate,
      endDate: med.endDate,
      patientIds: med.patientIds || ["p1"]
    });
  };

  const handleEditMedicine = async (id: string, updatedFields: Partial<Medicine>) => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/medicines/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updatedFields)
      });
      if (res.ok) {
        showToast("Medicine updated.");
        fetchData();
      }
    } catch (e) {
      showToast("Error updating medicine");
    }
  };

  const handleDeleteMedicine = async (id: string) => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/medicines/${id}`, {
        method: "DELETE"
      });
      if (res.ok) {
        showToast("Medicine removed.");
        fetchData();
      }
    } catch (e) {
      showToast("Error deleting medicine");
    }
  };

  // --- Patient/Member Handlers ---
  const handleAddPatient = async (newPat: Omit<Patient, "id" | "initials" | "adherence" | "streak" | "status">) => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/patients`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newPat.name,
          relation: newPat.relation,
          age: newPat.age,
          whatsapp: newPat.whatsapp || "",
          email: newPat.email || "",
          confirm_via_whatsapp: newPat.confirmVia?.whatsapp ?? true,
          confirm_via_email: newPat.confirmVia?.email ?? false
        })
      });
      if (res.ok) {
        const added = await res.json();
        showToast(`${added.name} added to care network!`);
        fetchData();
      }
    } catch (e) {
      showToast("Error adding family member");
    }
  };

  const handleEditPatient = async (id: string, updatedFields: Partial<Patient>) => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/patients/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updatedFields)
      });
      if (res.ok) {
        showToast("Member details updated.");
        fetchData();
      }
    } catch (e) {
      showToast("Error updating family member");
    }
  };

  const handleDeletePatient = async (id: string) => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/patients/${id}`, {
        method: "DELETE"
      });
      if (res.ok) {
        showToast("Member removed from network.");
        fetchData();
      }
    } catch (e) {
      showToast("Error deleting family member");
    }
  };

  // --- Smart Actions ---
  const handleAiCall = async (name: string, medName: string | null = null) => {
    // Locate patient phone
    const pat = patients.find(p => p.name === name);
    const phone = pat?.whatsapp || "+91 98765 43210";
    
    showToast(`AI Call initiated for ${name}...`, `Calling: ${phone}`);
    try {
      await fetch(`${BACKEND_URL}/api/actions/call`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone, medicine: medName })
      });
    } catch (e) {
      console.error(e);
    }
  };

  const handleWhatsApp = async (name: string, medName: string | null = null) => {
    const pat = patients.find(p => p.name === name);
    const phone = pat?.whatsapp || "+91 98765 43210";

    showToast(`WhatsApp Escalation Sent`, `Alerting family on: ${phone}`);
    try {
      await fetch(`${BACKEND_URL}/api/actions/whatsapp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone, medicine: medName })
      });
    } catch (e) {
      console.error(e);
    }
  };

  const handleUpgradePlan = async (
    name: string,
    price: string,
    billing: string,
    isTrial: boolean
  ) => {
    const planIdMap: Record<string, string> = {
      "Free Plan": "free",
      "Family Plan": "family",
      "AI Care Plan": "aicare"
    };
    const planId = planIdMap[name] || "free";
    const billingPeriodMap: Record<string, string> = {
      "MONTHLY": "monthly",
      "YEARLY EMI": "yearly_emi",
      "YEARLY": "yearly"
    };
    const billingPeriod = billingPeriodMap[billing] || "monthly";

    try {
      const res = await fetch(`${BACKEND_URL}/api/subscription/switch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId, billingPeriod, trialActive: isTrial })
      });
      if (res.ok) {
        if (isTrial) {
          showToast(`7-Day Free Trial Started!`, `${name} plan active. You will not be charged today.`);
        } else {
          showToast(`Plan Switched to ${name}`, `${price} · Powered by Razorpay.`);
        }
      } else {
        showToast("Plan Switch Failed", "Could not update subscription. Try again.");
      }
    } catch (e) {
      showToast("Plan Switch Failed", "Server not reachable.");
    }
  };

  const handleExportPdf = async (startDate: string, endDate: string) => {
    showToast("Generating PDF Report...", "Please wait a moment.");
    try {
      const url = `${BACKEND_URL}/api/reports/pdf?patient_id=p1&start_date=${startDate}&end_date=${endDate}`;
      if (Platform.OS === "web") {
        // On web: fetch blob and trigger anchor download
        const response = await fetch(url);
        if (!response.ok) throw new Error("PDF generation failed");
        const blob = await response.blob();
        const objectUrl = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = objectUrl;
        anchor.download = `adherenceai-report-${startDate}-to-${endDate}.pdf`;
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        URL.revokeObjectURL(objectUrl);
        showToast("PDF Downloaded!", `adherenceai-report-${startDate}-to-${endDate}.pdf`);
      } else {
        // On native: open PDF URL in browser (Linking)
        showToast("PDF Ready", `Open in browser: ${url}`);
      }
    } catch (e) {
      showToast("Export Failed", "Could not reach the backend PDF service.");
    }
  };

  const handleImportParsedMeds = (parsedList: any[]) => {
    parsedList.forEach((med) => {
      handleAddMedicine({
        name: med.name,
        dosage: med.dosage,
        condition: med.condition,
        times: med.times,
        remaining: med.remaining,
        total: med.total,
        startDate: new Date().toISOString().split("T")[0],
        endDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
        patientIds: ["p1"], // default tag to Mr. Rao
      });
    });
    setOverlayScreen(null);
  };

  // Screen Router
  const renderScreen = () => {
    if (loading) {
      return (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.colors.brand} />
          <Text style={{ marginTop: 10, color: theme.colors.textMuted }}>Syncing with AdherenceAI server...</Text>
        </View>
      );
    }

    switch (activeTab) {
      case "dashboard":
        return (
          <DashboardScreen
            schedule={schedule}
            patients={patients}
            medicines={medicines}
            onMarkTaken={handleMarkTaken}
            onNavigate={(screen) => setOverlayScreen(screen)}
            onTriggerCamera={() => setOverlayScreen("upload-prescription")}
            onTriggerUpload={() => setOverlayScreen("upload-prescription")}
            onTriggerAiCall={(name) => handleAiCall(name)}
          />
        );
      case "medicines":
        return (
          <MedicinesScreen
            medicines={medicines}
            patients={patients}
            onAddMedicine={handleAddMedicine}
            onEditMedicine={handleEditMedicine}
            onDeleteMedicine={handleDeleteMedicine}
          />
        );
      case "patients":
        return (
          <PatientsScreen
            patients={patients}
            medicines={medicines}
            schedule={schedule}
            onAddPatient={handleAddPatient}
            onEditPatient={handleEditPatient}
            onDeletePatient={handleDeletePatient}
          />
        );
      case "doses":
        return (
          <DailyDosesScreen
            backendUrl={BACKEND_URL}
            schedule={schedule}
            patients={patients}
            onMarkTaken={handleMarkTaken}
            onMarkMissed={handleMarkMissed}
            onTriggerCall={(scheduleId, patientName, medicineName) =>
              handleAiCall(patientName, medicineName)
            }
            showToast={showToast}
            onRefreshData={fetchData}
          />
        );
      case "reports":
        return <ReportsScreen onExportPdf={handleExportPdf} />;
      case "settings":
        return <SettingsScreen onNavigate={(screen) => setOverlayScreen(screen)} />;
      default:
        return <Text style={{ padding: 20 }}>Under Construction</Text>;
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      
      {/* Top Application Bar */}
      <View style={styles.appBar}>
        <Text style={styles.logoText}>MediCare AI</Text>
        <TouchableOpacity style={styles.contactsIconBtn} onPress={() => setOverlayScreen("contacts")}>
          <Text style={styles.contactsLinkText}>Contacts</Text>
        </TouchableOpacity>
      </View>

      {/* Main Active Page Screen */}
      <View style={styles.screenWrapper}>
        {renderScreen()}
      </View>

      {/* Bottom Tab Bar Navigation */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabItem, activeTab === "dashboard" && styles.tabItemActive]}
          onPress={() => setActiveTab("dashboard")}
        >
          <LayoutDashboard size={20} color={activeTab === "dashboard" ? theme.colors.brand : theme.colors.textMuted} />
          <Text style={[styles.tabLabel, activeTab === "dashboard" && styles.tabLabelActive]}>Care</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabItem, activeTab === "medicines" && styles.tabItemActive]}
          onPress={() => setActiveTab("medicines")}
        >
          <Pill size={20} color={activeTab === "medicines" ? theme.colors.brand : theme.colors.textMuted} />
          <Text style={[styles.tabLabel, activeTab === "medicines" && styles.tabLabelActive]}>Meds</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabItem, activeTab === "doses" && styles.tabItemActive]}
          onPress={() => setActiveTab("doses")}
        >
          <ClipboardList size={20} color={activeTab === "doses" ? theme.colors.brand : theme.colors.textMuted} />
          <Text style={[styles.tabLabel, activeTab === "doses" && styles.tabLabelActive]}>Doses</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabItem, activeTab === "patients" && styles.tabItemActive]}
          onPress={() => setActiveTab("patients")}
        >
          <Users size={20} color={activeTab === "patients" ? theme.colors.brand : theme.colors.textMuted} />
          <Text style={[styles.tabLabel, activeTab === "patients" && styles.tabLabelActive]}>Family</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabItem, activeTab === "reports" && styles.tabItemActive]}
          onPress={() => setActiveTab("reports")}
        >
          <BarChart3 size={20} color={activeTab === "reports" ? theme.colors.brand : theme.colors.textMuted} />
          <Text style={[styles.tabLabel, activeTab === "reports" && styles.tabLabelActive]}>Reports</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabItem, activeTab === "settings" && styles.tabItemActive]}
          onPress={() => setActiveTab("settings")}
        >
          <Settings size={20} color={activeTab === "settings" ? theme.colors.brand : theme.colors.textMuted} />
          <Text style={[styles.tabLabel, activeTab === "settings" && styles.tabLabelActive]}>Settings</Text>
        </TouchableOpacity>
      </View>

      {/* Overlay Details Screen Modals */}
      {overlayScreen && (
        <Modal visible={true} animationType="slide">
          <SafeAreaView style={styles.overlayContainer}>
            {/* Modal Header bar */}
            <View style={styles.overlayHeader}>
              <Text style={styles.overlayTitle}>
                {overlayScreen === "contacts" ? "Contacts list" :
                 overlayScreen === "missed-doses" ? "Missed Doses" :
                 overlayScreen === "subscription" ? "Subscription Packages" :
                 overlayScreen === "upload-prescription" ? "Prescription OCR Scan" :
                 "Medicare AI Detail"
                }
              </Text>
              <TouchableOpacity onPress={() => setOverlayScreen(null)} style={styles.closeBtn}>
                <X size={20} color={theme.colors.text} />
              </TouchableOpacity>
            </View>

            {/* Modal Content */}
            <View style={{ flex: 1 }}>
              {overlayScreen === "contacts" && (
                <ContactsScreen backendUrl={BACKEND_URL} showToast={showToast} />
              )}
              {overlayScreen === "missed-doses" && (
                <MissedDosesScreen 
                  onTriggerAiCall={(name, med) => handleAiCall(name, med)}
                  onTriggerWhatsApp={(name, med) => handleWhatsApp(name, med)}
                />
              )}
              {overlayScreen === "subscription" && (
                <SubscriptionScreen
                  backendUrl={BACKEND_URL}
                  onUpgradePlan={handleUpgradePlan}
                />
              )}
              {overlayScreen === "upload-prescription" && (
                <UploadPrescriptionScreen onAddParsedMedicines={handleImportParsedMeds} />
              )}
            </View>
          </SafeAreaView>
        </Modal>
      )}

      {/* Custom Toast Notification Popup */}
      {toastOpen && (
        <View style={styles.toast}>
          <Sparkles size={16} color={theme.colors.brand} style={{ marginRight: 10 }} />
          <View style={{ flex: 1 }}>
            <Text style={styles.toastText}>{toastMessage}</Text>
            {toastSub && <Text style={styles.toastSubText}>{toastSub}</Text>}
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  appBar: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    backgroundColor: theme.colors.card,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  logoText: {
    fontSize: 18,
    fontWeight: "900",
    color: theme.colors.brand,
    letterSpacing: -0.5,
  },
  contactsIconBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  contactsLinkText: {
    fontSize: 13,
    fontWeight: "700",
    color: theme.colors.brand,
  },
  screenWrapper: {
    flex: 1,
  },
  tabBar: {
    height: 64,
    flexDirection: "row",
    backgroundColor: theme.colors.card,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingBottom: 4,
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  tabItemActive: {
    // optional active styling
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: "600",
    color: theme.colors.textMuted,
    marginTop: 4,
  },
  tabLabelActive: {
    color: theme.colors.brand,
    fontWeight: "800",
  },
  overlayContainer: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  overlayHeader: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    backgroundColor: theme.colors.card,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  overlayTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: theme.colors.text,
  },
  closeBtn: {
    padding: 6,
  },
  toast: {
    position: "absolute",
    bottom: 80,
    left: 20,
    right: 20,
    backgroundColor: theme.colors.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(79, 70, 229, 0.2)",
    flexDirection: "row",
    alignItems: "center",
    // shadow
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 6,
  },
  toastText: {
    fontSize: 13,
    fontWeight: "800",
    color: theme.colors.text,
  },
  toastSubText: {
    fontSize: 11,
    color: theme.colors.textMuted,
    marginTop: 1,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
