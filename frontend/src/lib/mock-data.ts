export type DoseStatus = "taken" | "pending" | "missed" | "upcoming";

export interface Patient {
  id: string;
  name: string;
  relation: string;
  age: number;
  initials: string;
  adherence: number;
  streak: number;
  status: "all-taken" | "missed" | "pending";
  todayMissed?: number;
  confirmVia: { whatsapp: boolean; email: boolean };
  email?: string;
  whatsapp?: string;
}

export interface Medicine {
  id: string;
  name: string;
  dosage: string;
  condition: string;
  times: string[];
  remaining: number;
  total: number;
  startDate: string;
  endDate: string;
  patientIds?: string[];
}

export interface ScheduleItem {
  id: string;
  time: string;
  hour: string;
  meridiem: "AM" | "PM";
  name: string;
  description: string;
  status: DoseStatus;
  isNext?: boolean;
  patientId?: string;
}

export const patients: Patient[] = [
  { id: "p1", name: "Mr. Rao", relation: "Father", age: 68, initials: "R", adherence: 92, streak: 12, status: "all-taken", whatsapp: "+91 98765 43210", email: "rao@family.in", confirmVia: { whatsapp: true, email: false } },
  { id: "p2", name: "Mrs. Lakshmi", relation: "Mother", age: 64, initials: "L", adherence: 88, streak: 7, status: "pending", whatsapp: "+91 98765 43211", email: "lakshmi@family.in", confirmVia: { whatsapp: true, email: true } },
  { id: "p3", name: "Grandmother", relation: "Grandmother", age: 84, initials: "G", adherence: 71, streak: 0, status: "missed", todayMissed: 1, whatsapp: "+91 98765 43212", email: "", confirmVia: { whatsapp: true, email: false } },
  { id: "p4", name: "Self", relation: "Self", age: 38, initials: "S", adherence: 96, streak: 21, status: "all-taken", whatsapp: "+91 98765 43213", email: "anita@family.in", confirmVia: { whatsapp: false, email: true } },
];

export const todaySchedule: ScheduleItem[] = [
  { id: "s1", time: "08:00 AM", hour: "08", meridiem: "AM", name: "Amlodipine", description: "Blood Pressure • 5mg • 1 Tablet", status: "taken" },
  { id: "s2", time: "08:00 AM", hour: "08", meridiem: "AM", name: "Metformin", description: "Diabetes • 500mg • 1 Tablet", status: "taken" },
  { id: "s3", time: "01:00 PM", hour: "01", meridiem: "PM", name: "Vitamin D3", description: "Supplement • 60k IU • 1 Capsule", status: "pending", isNext: true },
  { id: "s4", time: "08:00 PM", hour: "08", meridiem: "PM", name: "Metformin", description: "Diabetes • 500mg • 1 Tablet", status: "upcoming" },
  { id: "s5", time: "10:00 PM", hour: "10", meridiem: "PM", name: "Atorvastatin", description: "Cholesterol • 10mg • 1 Tablet", status: "upcoming" },
];

export const medicines: Medicine[] = [
  { id: "m1", name: "Amlodipine", dosage: "5mg", condition: "Blood Pressure", times: ["08:00 AM"], remaining: 24, total: 30, startDate: "2024-09-01", endDate: "2024-12-01", patientIds: ["p1"] },
  { id: "m2", name: "Metformin", dosage: "500mg", condition: "Diabetes", times: ["08:00 AM", "08:00 PM"], remaining: 5, total: 30, startDate: "2024-09-01", endDate: "2024-12-01", patientIds: ["p1", "p2"] },
  { id: "m3", name: "Vitamin D3", dosage: "60k IU", condition: "Supplement", times: ["01:00 PM"], remaining: 14, total: 16, startDate: "2024-10-01", endDate: "2024-12-01", patientIds: ["p1", "p3", "p4"] },
  { id: "m4", name: "Atorvastatin", dosage: "10mg", condition: "Cholesterol", times: ["10:00 PM"], remaining: 18, total: 30, startDate: "2024-09-15", endDate: "2024-12-15", patientIds: ["p1"] },
];

export const reminderContacts = [
  { id: "c1", name: "Mr. Rao", role: "Patient", phone: "+91 98765 43210", channels: { aiAgent: true, whatsapp: true, email: true, push: false } },
  { id: "c2", name: "Anita Rao", role: "Daughter", phone: "+91 98765 11111", channels: { aiAgent: true, whatsapp: true, email: true, push: true } },
  { id: "c3", name: "Karthik Rao", role: "Son", phone: "+91 98765 22222", channels: { aiAgent: false, whatsapp: true, email: false, push: true } },
  { id: "c4", name: "Suma (Caretaker)", role: "Caretaker", phone: "+91 98765 33333", channels: { aiAgent: true, whatsapp: true, email: false, push: false } },
  { id: "c5", name: "Dr. Sharma", role: "Doctor", phone: "+91 98765 44444", channels: { aiAgent: false, whatsapp: false, email: true, push: false } },
];

export const missedMedicines = [
  { id: "mm1", patient: "Grandmother", medicine: "Calcium", time: "Yesterday • 08:00 PM", reason: "No response after 3 calls", escalated: true },
  { id: "mm2", patient: "Mrs. Lakshmi", medicine: "Thyronorm", time: "Oct 22 • 07:00 AM", reason: "Patient pressed 2", escalated: false },
  { id: "mm3", patient: "Grandmother", medicine: "Vitamin B12", time: "Oct 21 • 02:00 PM", reason: "No response", escalated: true },
];

export const weeklyAdherence = [
  { day: "Mon", value: 100 },
  { day: "Tue", value: 100 },
  { day: "Wed", value: 92 },
  { day: "Thu", value: 88 },
  { day: "Fri", value: 100 },
  { day: "Sat", value: 75 },
  { day: "Sun", value: 100 },
];
