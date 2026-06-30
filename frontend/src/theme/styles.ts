import { StyleSheet, Dimensions } from "react-native";

export const theme = {
  colors: {
    brand: "#4f46e5", // Indigo-600 primary
    brandSoft: "#e0e7ff", // Indigo-100
    brandText: "#4f46e5",
    
    background: "#f8fafc", // Slate-50 background
    card: "#ffffff", // Pure white card
    surface: "#f1f5f9", // Slate-100 surfaces
    border: "#e2e8f0", // Slate-200 border
    
    text: "#0f172a", // Slate-900 primary text
    textMuted: "#64748b", // Slate-500 muted text
    textLight: "#ffffff",
    
    success: "#10b981", // Emerald-500
    successSoft: "#d1fae5",
    
    warning: "#f59e0b", // Amber-500
    warningSoft: "#fef3c7",
    
    danger: "#ef4444", // Red-500
    dangerSoft: "#fee2e2",
  },
  radius: {
    lg: 24,
    md: 16,
    sm: 12,
    full: 9999,
  },
};

export const commonStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scrollViewContent: {
    padding: 16,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.lg,
    padding: 20,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginBottom: 16,
    // iOS Shadow
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    // Android Shadow
    elevation: 3,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
  },
  spaceBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  h1: {
    fontSize: 28,
    fontWeight: "800",
    color: theme.colors.text,
    letterSpacing: -0.5,
  },
  h2: {
    fontSize: 20,
    fontWeight: "700",
    color: theme.colors.text,
  },
  h3: {
    fontSize: 16,
    fontWeight: "700",
    color: theme.colors.text,
  },
  subhead: {
    fontSize: 14,
    color: theme.colors.textMuted,
  },
  body: {
    fontSize: 14,
    color: theme.colors.text,
  },
  caption: {
    fontSize: 12,
    color: theme.colors.textMuted,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radius.full,
    fontSize: 10,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  buttonPrimary: {
    backgroundColor: theme.colors.brand,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: theme.radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonPrimaryText: {
    color: theme.colors.textLight,
    fontWeight: "700",
    fontSize: 14,
  },
  buttonSecondary: {
    backgroundColor: theme.colors.surface,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: theme.radius.sm,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  buttonSecondaryText: {
    color: theme.colors.text,
    fontWeight: "700",
    fontSize: 14,
  },
  input: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: theme.colors.text,
    marginTop: 4,
  },
});
