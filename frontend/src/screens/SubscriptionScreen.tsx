import React, { useState, useEffect } from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Modal, ActivityIndicator } from "react-native";
import { Check, Sparkles, HelpCircle, ArrowRight, X } from "lucide-react-native";
import { theme, commonStyles } from "../theme/styles";

interface SubscriptionScreenProps {
  backendUrl?: string;
  onUpgradePlan: (planName: string, price: string, billing: string, isTrial: boolean) => void;
}

export default function SubscriptionScreen({ backendUrl, onUpgradePlan }: SubscriptionScreenProps) {
  // Supports 'monthly', 'yearly_emi' (installment), and 'yearly'
  const [billingPeriod, setBillingPeriod] = useState<"monthly" | "yearly_emi" | "yearly">("monthly");
  const [selectedPlan, setSelectedPlan] = useState<string>("free");
  const [loadingPlan, setLoadingPlan] = useState(true);
  const [showSwitchModal, setShowSwitchModal] = useState(false);
  const [pendingPlan, setPendingPlan] = useState<{ id: string; name: string; price: string; isTrial: boolean } | null>(null);

  // Load current subscription from backend on mount
  useEffect(() => {
    if (!backendUrl) { setLoadingPlan(false); return; }
    fetch(`${backendUrl}/api/subscription`)
      .then((r) => r.json())
      .then((data) => {
        if (data.planId) setSelectedPlan(data.planId);
        if (data.billingPeriod) setBillingPeriod(data.billingPeriod as any);
      })
      .catch(() => {})
      .finally(() => setLoadingPlan(false));
  }, [backendUrl]);

  const plans = [
    {
      id: "free",
      name: "Free Plan",
      priceMonthly: "0",
      priceEmi: "0",
      priceYearly: "0",
      desc: "For individuals trying the app",
      trialText: null,
      features: [
        "Up to 3 medicines",
        "Daily reminders",
        "Basic adherence tracking",
        "7-day history",
        "Basic dashboard"
      ],
      isFeatured: false,
    },
    {
      id: "family",
      name: "Family Plan",
      priceMonthly: "149",
      priceEmi: "125",
      priceYearly: "1499",
      desc: "For families managing parents' medications",
      trialText: "7 Days Free Trial",
      features: [
        "Unlimited medicines",
        "Up to 5 family members",
        "Family dashboard",
        "Missed-dose alerts",
        "Refill reminders",
        "Monthly adherence report",
        "Emergency contact notifications"
      ],
      isFeatured: false,
    },
    {
      id: "aicare",
      name: "AI Care Plan",
      priceMonthly: "299",
      priceEmi: "250",
      priceYearly: "2999",
      desc: "For elderly users requiring active monitoring",
      trialText: "7 Days Free Trial",
      features: [
        "Everything in Family Plan",
        "AI voice reminders",
        "AI follow-up calls",
        "Regional language support",
        "Escalation to family if missed",
        "Weekly adherence insights",
        "Priority support"
      ],
      isFeatured: true,
    }
  ];

  const getPrice = (plan: typeof plans[0]) => {
    if (billingPeriod === "monthly") return `₹${plan.priceMonthly}/month`;
    if (billingPeriod === "yearly_emi") return `₹${plan.priceEmi}/month (EMI)`;
    return `₹${plan.priceYearly}/year`;
  };

  const handleChoose = (planId: string, planName: string) => {
    const plan = plans.find((p) => p.id === planId);
    if (!plan) return;

    const isTrialEligible = planId !== "free" && plan.trialText !== null;
    const priceText = getPrice(plan);

    // Set pending details for plan switch popup
    setPendingPlan({
      id: planId,
      name: planName,
      price: priceText,
      isTrial: isTrialEligible
    });
    setShowSwitchModal(true);
  };

  const confirmSwitch = () => {
    if (pendingPlan) {
      setSelectedPlan(pendingPlan.id);
      onUpgradePlan(
        pendingPlan.name,
        pendingPlan.price,
        billingPeriod.toUpperCase().replace("_", " "),
        pendingPlan.isTrial
      );
      setShowSwitchModal(false);
      setPendingPlan(null);
    }
  };

  if (loadingPlan) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: theme.colors.background }}>
        <ActivityIndicator size="large" color={theme.colors.brand} />
        <Text style={{ marginTop: 10, color: theme.colors.textMuted, fontSize: 12 }}>Loading subscription...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={commonStyles.container} contentContainerStyle={commonStyles.scrollViewContent}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.trialBadge}>
          <Sparkles size={12} color={theme.colors.brand} />
          <Text style={styles.trialBadgeText}>7-Day Free Trial Available</Text>
        </View>
        <Text style={commonStyles.h1}>Select Your Plan</Text>
        <Text style={commonStyles.subhead}>
          Know instantly if your parents miss an important medicine. Billed securely with Razorpay.
        </Text>
      </View>

      {/* Billing Switcher (Segemented) */}
      <View style={styles.switcherContainer}>
        <TouchableOpacity
          style={[styles.switcherBtn, billingPeriod === "monthly" && styles.switcherBtnActive]}
          onPress={() => setBillingPeriod("monthly")}
        >
          <Text style={[styles.switcherText, billingPeriod === "monthly" && styles.switcherTextActive]}>
            Monthly
          </Text>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[styles.switcherBtn, billingPeriod === "yearly_emi" && styles.switcherBtnActive]}
          onPress={() => setBillingPeriod("yearly_emi")}
        >
          <Text style={[styles.switcherText, billingPeriod === "yearly_emi" && styles.switcherTextActive]}>
            Yearly EMI
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.switcherBtn, billingPeriod === "yearly" && styles.switcherBtnActive]}
          onPress={() => setBillingPeriod("yearly")}
        >
          <Text style={[styles.switcherText, billingPeriod === "yearly" && styles.switcherTextActive]}>
            Yearly Saver
          </Text>
        </TouchableOpacity>
      </View>

      {/* Plan Cards */}
      <View style={styles.plansContainer}>
        {plans.map((plan) => {
          const isCurrent = selectedPlan === plan.id;
          const displayPrice = billingPeriod === "monthly" 
            ? plan.priceMonthly 
            : billingPeriod === "yearly_emi" 
            ? plan.priceEmi 
            : plan.priceYearly;
            
          const cadenceLabel = billingPeriod === "yearly" ? "/year" : "/month";

          return (
            <View 
              key={plan.id} 
              style={[
                styles.planCard, 
                plan.isFeatured && styles.planCardFeatured,
                isCurrent && styles.planCardSelected
              ]}
            >
              {/* 7-Day Trial Badging */}
              {plan.trialText && (
                <View style={styles.saveBadge}>
                  <Text style={styles.saveBadgeText}>{plan.trialText}</Text>
                </View>
              )}

              <Text style={[styles.planName, plan.isFeatured && styles.planNameFeatured]}>
                {plan.name}
              </Text>
              
              <View style={styles.priceRow}>
                <Text style={[styles.priceSymbol, plan.isFeatured && styles.priceSymbolFeatured]}>₹</Text>
                <Text style={[styles.priceAmount, plan.isFeatured && styles.priceAmountFeatured]}>{displayPrice}</Text>
                <Text style={[styles.priceCadence, plan.isFeatured && styles.priceCadenceFeatured]}>
                  {cadenceLabel}
                </Text>
              </View>

              {billingPeriod === "yearly_emi" && plan.id !== "free" && (
                <Text style={[styles.emiLockinText, plan.isFeatured && { color: "#e0e7ff" }]}>
                  Billed monthly, 1 year commitment
                </Text>
              )}
              
              <Text style={[styles.planDesc, plan.isFeatured && styles.planDescFeatured]}>
                {plan.desc}
              </Text>
              
              <TouchableOpacity 
                style={[
                  commonStyles.buttonPrimary,
                  plan.isFeatured && styles.featuredBtn,
                  isCurrent && styles.selectedBtn
                ]} 
                onPress={() => handleChoose(plan.id, plan.name)}
              >
                <Text style={[
                  commonStyles.buttonPrimaryText,
                  plan.isFeatured && styles.featuredBtnText,
                  isCurrent && styles.selectedBtnText
                ]}>
                  {isCurrent ? "✓ Current Active Plan" : plan.id === "free" ? "Downgrade to Free" : "Start 7-Day Trial"}
                </Text>
              </TouchableOpacity>

              <View style={[styles.featuresList, plan.isFeatured && styles.featuresListFeatured]}>
                {plan.features.map((f, i) => (
                  <View key={i} style={styles.featureRow}>
                    <Check 
                      size={14} 
                      color={plan.isFeatured ? "#ffffff" : theme.colors.success} 
                      style={{ marginRight: 8, marginTop: 2 }} 
                    />
                    <Text style={[styles.featureText, plan.isFeatured && styles.featureTextFeatured]}>
                      {f}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          );
        })}
      </View>

      {/* Plan Switch Modal Confirmation Dialogue */}
      {showSwitchModal && pendingPlan && (
        <Modal transparent={true} visible={true} animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalHeaderTitle}>Switch Plan Confirmation</Text>
                <TouchableOpacity onPress={() => setShowSwitchModal(false)}>
                  <X size={18} color={theme.colors.text} />
                </TouchableOpacity>
              </View>

              <View style={styles.modalBody}>
                <View style={styles.switchFlow}>
                  <View style={styles.flowNode}>
                    <Text style={styles.flowNodeLabel}>Current Plan</Text>
                    <Text style={styles.flowNodePlanName}>
                      {plans.find(p => p.id === selectedPlan)?.name || "Free Plan"}
                    </Text>
                  </View>
                  <ArrowRight size={18} color={theme.colors.textMuted} style={{ marginHorizontal: 12 }} />
                  <View style={styles.flowNode}>
                    <Text style={styles.flowNodeLabel}>New Plan</Text>
                    <Text style={styles.flowNodePlanName}>{pendingPlan.name}</Text>
                  </View>
                </View>

                {pendingPlan.isTrial ? (
                  <View style={styles.trialNoticeBox}>
                    <Sparkles size={16} color={theme.colors.brand} />
                    <Text style={styles.trialNoticeText}>
                      Your 7-day free trial starts immediately. You will not be charged anything today.
                    </Text>
                  </View>
                ) : (
                  <View style={styles.billingNoticeBox}>
                    <HelpCircle size={16} color={theme.colors.warning} />
                    <Text style={styles.billingNoticeText}>
                      You will switch immediately. Billed amount: {pendingPlan.price}
                    </Text>
                  </View>
                )}

                <View style={styles.modalActionButtons}>
                  <TouchableOpacity 
                    style={styles.cancelBtn} 
                    onPress={() => setShowSwitchModal(false)}
                  >
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity 
                    style={styles.confirmBtn} 
                    onPress={confirmSwitch}
                  >
                    <Text style={styles.confirmBtnText}>
                      {pendingPlan.isTrial ? "Start Free Trial" : "Confirm Switch"}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </View>
        </Modal>
      )}

      <Text style={styles.footerText}>
        Razorpay Secure Integration · 100% money back guarantee · Switch or cancel anytime.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: "center",
    marginBottom: 20,
  },
  trialBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.brandSoft,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: theme.radius.full,
    gap: 6,
    marginBottom: 12,
  },
  trialBadgeText: {
    color: theme.colors.brand,
    fontSize: 10,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  switcherContainer: {
    flexDirection: "row",
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: 4,
    marginBottom: 24,
    alignSelf: "center",
  },
  switcherBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: theme.radius.sm,
  },
  switcherBtnActive: {
    backgroundColor: theme.colors.brand,
  },
  switcherText: {
    fontSize: 11,
    fontWeight: "700",
    color: theme.colors.textMuted,
  },
  switcherTextActive: {
    color: "#ffffff",
  },
  plansContainer: {
    gap: 16,
  },
  planCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.lg,
    padding: 24,
    borderWidth: 1,
    borderColor: theme.colors.border,
    position: "relative",
  },
  planCardFeatured: {
    backgroundColor: theme.colors.brand,
    borderColor: theme.colors.brand,
  },
  planCardSelected: {
    borderColor: theme.colors.brand,
    borderWidth: 2,
  },
  saveBadge: {
    position: "absolute",
    top: 16,
    right: 16,
    backgroundColor: theme.colors.warning,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: theme.radius.full,
    zIndex: 10,
  },
  saveBadgeText: {
    color: theme.colors.text,
    fontSize: 8,
    fontWeight: "900",
    textTransform: "uppercase",
  },
  planName: {
    fontSize: 11,
    fontWeight: "900",
    textTransform: "uppercase",
    color: theme.colors.textMuted,
    letterSpacing: 0.5,
  },
  planNameFeatured: {
    color: "#e0e7ff",
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    marginTop: 8,
    marginBottom: 4,
  },
  priceSymbol: {
    fontSize: 20,
    fontWeight: "800",
    color: theme.colors.text,
  },
  priceSymbolFeatured: {
    color: "#ffffff",
  },
  priceAmount: {
    fontSize: 36,
    fontWeight: "900",
    color: theme.colors.text,
    letterSpacing: -1,
  },
  priceAmountFeatured: {
    color: "#ffffff",
  },
  priceCadence: {
    fontSize: 12,
    color: theme.colors.textMuted,
    fontWeight: "600",
    marginLeft: 2,
  },
  priceCadenceFeatured: {
    color: "#e0e7ff",
  },
  emiLockinText: {
    fontSize: 9,
    fontWeight: "700",
    color: theme.colors.brand,
    textTransform: "uppercase",
    marginBottom: 8,
  },
  planDesc: {
    fontSize: 12,
    color: theme.colors.textMuted,
    marginBottom: 16,
  },
  planDescFeatured: {
    color: "#e0e7ff",
  },
  featuresList: {
    marginTop: 20,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: "rgba(0, 0, 0, 0.05)",
    paddingTop: 16,
  },
  featuresListFeatured: {
    borderTopColor: "rgba(255, 255, 255, 0.15)",
  },
  featureRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  featureText: {
    fontSize: 12,
    color: theme.colors.text,
    flex: 1,
  },
  featureTextFeatured: {
    color: "#ffffff",
  },
  featuredBtn: {
    backgroundColor: "#ffffff",
  },
  featuredBtnText: {
    color: theme.colors.brand,
  },
  selectedBtn: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
  },
  selectedBtnText: {
    color: theme.colors.text,
  },
  footerText: {
    textAlign: "center",
    fontSize: 10,
    color: theme.colors.textMuted,
    marginTop: 24,
    marginBottom: 20,
  },
  // Modal layout
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalCard: {
    width: "100%",
    maxWidth: 400,
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: 20,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    paddingBottom: 12,
    marginBottom: 16,
  },
  modalHeaderTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: theme.colors.text,
  },
  modalBody: {},
  switchFlow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.surface,
    padding: 12,
    borderRadius: theme.radius.md,
    marginBottom: 16,
  },
  flowNode: {
    alignItems: "center",
  },
  flowNodeLabel: {
    fontSize: 9,
    color: theme.colors.textMuted,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  flowNodePlanName: {
    fontSize: 12,
    fontWeight: "800",
    color: theme.colors.text,
    marginTop: 2,
  },
  trialNoticeBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: theme.colors.brandSoft,
    padding: 12,
    borderRadius: theme.radius.md,
    gap: 10,
    marginBottom: 20,
  },
  trialNoticeText: {
    fontSize: 11,
    color: theme.colors.brand,
    fontWeight: "700",
    flex: 1,
    lineHeight: 15,
  },
  billingNoticeBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: theme.colors.warningSoft,
    padding: 12,
    borderRadius: theme.radius.md,
    gap: 10,
    marginBottom: 20,
  },
  billingNoticeText: {
    fontSize: 11,
    color: theme.colors.warning,
    fontWeight: "700",
    flex: 1,
    lineHeight: 15,
  },
  modalActionButtons: {
    flexDirection: "row",
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    paddingVertical: 10,
    alignItems: "center",
  },
  cancelBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: theme.colors.text,
  },
  confirmBtn: {
    flex: 2,
    backgroundColor: theme.colors.brand,
    borderRadius: theme.radius.sm,
    paddingVertical: 10,
    alignItems: "center",
  },
  confirmBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#ffffff",
  },
});
