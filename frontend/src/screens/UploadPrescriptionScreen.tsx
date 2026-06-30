import React, { useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, StyleSheet, Platform } from "react-native";
import { Upload, Camera, FileText, CheckCircle, AlertTriangle } from "lucide-react-native";
import { theme, commonStyles } from "../theme/styles";

interface UploadPrescriptionScreenProps {
  onAddParsedMedicines: (meds: any[]) => void;
}

// Automatically detect host IP
const getBackendUrl = () => {
  if (Platform.OS === "web" && typeof window !== "undefined") {
    return `http://${window.location.hostname}:8000`;
  }
  return "http://192.168.0.7:8000";
};

export default function UploadPrescriptionScreen({ onAddParsedMedicines }: UploadPrescriptionScreenProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [extractedMeds, setExtractedMeds] = useState<any[] | null>(null);

  const performScan = async (fileData: any) => {
    setLoading(true);
    setError(null);
    setExtractedMeds(null);

    const formData = new FormData();
    formData.append("file", fileData);

    try {
      const response = await fetch(`${getBackendUrl()}/api/prescriptions/scan`, {
        method: "POST",
        body: formData,
        headers: {
          "Accept": "application/json",
        },
      });

      if (!response.ok) {
        throw new Error(`Server returned code ${response.status}`);
      }

      const data = await response.json();
      setExtractedMeds(data);
    } catch (e: any) {
      console.error(e);
      setError("Failed to connect to FastAPI backend. Make sure uvicorn is running.");
    } finally {
      setLoading(false);
    }
  };

  const handleScanTrigger = () => {
    if (Platform.OS === "web") {
      // Create hidden file input to trigger native file select
      const input = document.createElement("input");
      input.type = "file";
      input.accept = "image/*,application/pdf";
      input.onchange = (e: any) => {
        const file = e.target.files[0];
        if (file) {
          performScan(file);
        }
      };
      input.click();
    } else {
      // Simulate/trigger with dummy placeholder image data on native device
      const dummyFile = {
        uri: "https://via.placeholder.com/600x800.png?text=Prescription+Rx",
        name: "prescription.png",
        type: "image/png",
      } as any;
      performScan(dummyFile);
    }
  };

  const handleImport = () => {
    if (extractedMeds) {
      onAddParsedMedicines(extractedMeds);
      setExtractedMeds(null);
    }
  };

  return (
    <ScrollView style={commonStyles.container} contentContainerStyle={commonStyles.scrollViewContent}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={commonStyles.h1}>Prescription Scan</Text>
        <Text style={commonStyles.subhead}>AI automatically extracts medicine names, dosages, and times</Text>
      </View>

      {/* Select Source Panel */}
      <View style={commonStyles.card}>
        <Text style={styles.sectionTitle}>Select Scan Source</Text>
        
        <View style={styles.buttonRow}>
          <TouchableOpacity style={[styles.sourceBtn, { marginRight: 8 }]} onPress={handleScanTrigger}>
            <Camera size={24} color={theme.colors.brand} />
            <Text style={styles.sourceBtnText}>Camera</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.sourceBtn, { marginLeft: 8 }]} onPress={handleScanTrigger}>
            <Upload size={24} color={theme.colors.brand} />
            <Text style={styles.sourceBtnText}>Upload File</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Error alert */}
      {error && (
        <View style={styles.errorBox}>
          <AlertTriangle size={18} color={theme.colors.danger} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {/* Loading Indicator */}
      {loading && (
        <View style={styles.loaderContainer}>
          <ActivityIndicator size="large" color={theme.colors.brand} />
          <Text style={styles.loaderText}>AI prescription analysis in progress...</Text>
          <Text style={styles.loaderSub}>Uploading image to Gemini for analysis...</Text>
        </View>
      )}

      {/* Extracted Results Panel */}
      {extractedMeds && (
        <View style={commonStyles.card}>
          <View style={styles.resultsHeader}>
            <CheckCircle size={20} color={theme.colors.success} />
            <Text style={styles.resultsTitle}>Extraction Success</Text>
          </View>
          <Text style={[commonStyles.subhead, { marginBottom: 16 }]}>
            AI successfully extracted {extractedMeds.length} medicines:
          </Text>

          <View style={styles.extractedList}>
            {extractedMeds.map((m, index) => (
              <View key={index} style={styles.extractedItem}>
                <View style={commonStyles.spaceBetween}>
                  <View style={commonStyles.row}>
                    <FileText size={16} color={theme.colors.brand} style={{ marginRight: 8 }} />
                    <Text style={styles.medName}>{m.name}</Text>
                  </View>
                  <Text style={styles.medDosage}>{m.dosage}</Text>
                </View>
                <Text style={styles.medMeta}>Slots: {m.times.join(", ")} · Rule: {m.condition}</Text>
              </View>
            ))}
          </View>

          <TouchableOpacity style={[commonStyles.buttonPrimary, { marginTop: 20 }]} onPress={handleImport}>
            <Text style={commonStyles.buttonPrimaryText}>Import to Medicines List</Text>
          </TouchableOpacity>
        </View>
      )}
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
    marginBottom: 16,
  },
  buttonRow: {
    flexDirection: "row",
  },
  sourceBtn: {
    flex: 1,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingVertical: 24,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  sourceBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: theme.colors.text,
  },
  loaderContainer: {
    alignItems: "center",
    paddingVertical: 32,
  },
  loaderText: {
    fontSize: 14,
    fontWeight: "700",
    color: theme.colors.text,
    marginTop: 16,
  },
  loaderSub: {
    fontSize: 12,
    color: theme.colors.textMuted,
    marginTop: 4,
    textAlign: "center",
  },
  resultsHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  resultsTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: theme.colors.success,
  },
  extractedList: {
    gap: 10,
  },
  extractedItem: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.sm,
    padding: 12,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  medName: {
    fontSize: 13,
    fontWeight: "700",
    color: theme.colors.text,
  },
  medDosage: {
    fontSize: 11,
    color: theme.colors.textMuted,
    fontWeight: "700",
  },
  medMeta: {
    fontSize: 11,
    color: theme.colors.textMuted,
    marginTop: 4,
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: theme.colors.dangerSoft,
    borderWidth: 1,
    borderColor: theme.colors.danger,
    borderRadius: theme.radius.md,
    padding: 12,
    marginTop: 16,
  },
  errorText: {
    color: theme.colors.danger,
    fontSize: 12,
    fontWeight: "600",
    flex: 1,
  },
});
