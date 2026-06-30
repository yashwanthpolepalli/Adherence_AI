import os
import json
from typing import List, Optional
from sqlmodel import Field, SQLModel, create_engine, Session, select

# Define database URL and engine
DB_USER = os.getenv("DB_USER", "")
DB_PASSWORD = os.getenv("DB_PASSWORD", "")
DB_HOST = os.getenv("DB_HOST", "")
DB_NAME = os.getenv("DB_NAME", "")
DB_PORT = os.getenv("DB_PORT", "")

if DB_USER and DB_PASSWORD and DB_HOST and DB_NAME:
    import urllib.parse
    # Safely handle pre-encoded or raw passwords containing special characters
    if "%" not in DB_PASSWORD:
        encoded_password = urllib.parse.quote_plus(DB_PASSWORD)
    else:
        encoded_password = DB_PASSWORD
        
    DATABASE_URL = f"postgresql://{DB_USER}:{encoded_password}@{DB_HOST}:{DB_PORT or '5432'}/{DB_NAME}"
    engine = create_engine(DATABASE_URL)
else:
    DATABASE_URL = "sqlite:///./medicare.db"
    engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})

# Model Definitions
class Patient(SQLModel, table=True):
    id: str = Field(default=None, primary_key=True)
    name: str
    relation: str
    age: int
    initials: str
    adherence: float
    streak: int
    status: str  # "all-taken", "missed", "pending"
    whatsapp: Optional[str] = None
    email: Optional[str] = None
    confirm_via_whatsapp: bool = True
    confirm_via_email: bool = False

class Medicine(SQLModel, table=True):
    id: str = Field(default=None, primary_key=True)
    name: str
    dosage: str
    condition: str
    times: str  # JSON serialized array of strings, e.g. '["08:00 AM", "08:00 PM"]'
    remaining: int
    total: int
    start_date: str
    end_date: str
    patient_ids: str  # JSON serialized list of strings, e.g. '["p1"]'

class ScheduleItem(SQLModel, table=True):
    id: str = Field(default=None, primary_key=True)
    time: str
    hour: str
    meridiem: str  # "AM" or "PM"
    name: str
    description: str
    status: str  # "taken", "pending", "missed", "upcoming"
    is_next: bool = False
    patient_id: Optional[str] = None
    notes: Optional[str] = None

class Contact(SQLModel, table=True):
    id: str = Field(default=None, primary_key=True)
    name: str
    role: str
    phone: str
    language: str = Field(default="english")
    channel_ai_agent: bool = False
    channel_whatsapp: bool = False
    channel_email: bool = False
    channel_push: bool = False

class MissedDose(SQLModel, table=True):
    id: str = Field(default=None, primary_key=True)
    patient: str
    medicine: str
    time: str
    reason: str
    escalated: bool = False

class Subscription(SQLModel, table=True):
    id: str = Field(default="sub_active", primary_key=True)
    plan_id: str  # "free", "family", "aicare"
    billing_period: str  # "monthly", "yearly_emi", "yearly"
    trial_active: bool = False
    trial_end_date: Optional[str] = None

class ReminderLog(SQLModel, table=True):
    """Tracks every automated reminder event: voice call + WhatsApp per dose slot"""
    id: str = Field(default=None, primary_key=True)
    schedule_item_id: str          # FK → ScheduleItem.id
    patient_id: str                # FK → Patient.id
    patient_name: str
    medicine_name: str
    slot_time: str                 # e.g. "08:00 AM"
    date: str                      # YYYY-MM-DD

    # Call tracking
    call_status: str = "not_triggered"   # queued | ringing | answered | no_answer | failed | simulated
    call_sid: Optional[str] = None       # Twilio Call SID
    call_digits: Optional[str] = None    # "1"=taken, "2"=missed, None=no response

    # WhatsApp/SMS tracking
    whatsapp_status: str = "not_triggered"  # sent | failed | simulated

    # Final confirmation
    confirmed_via: Optional[str] = None  # "call" | "app" | "manual" | None
    confirmed_at: Optional[str] = None   # ISO timestamp string

# Database initialization & seeding
def init_db():
    SQLModel.metadata.create_all(engine)

    # Database migration: Add 'notes' column to 'scheduleitem' if it doesn't exist (SQLite only)
    if "sqlite" in str(engine.url):
        import sqlite3
        try:
            conn = sqlite3.connect("medicare.db")
            cursor = conn.cursor()
            cursor.execute("ALTER TABLE scheduleitem ADD COLUMN notes TEXT")
            conn.commit()
            conn.close()
        except Exception:
            # Ignore error if column already exists or database doesn't exist yet
            pass

    # Seed default data if empty
    with Session(engine) as session:
        # 0. Seed Subscription
        if not session.exec(select(Subscription)).first():
            default_sub = Subscription(
                id="sub_active",
                plan_id="free",
                billing_period="monthly",
                trial_active=False,
                trial_end_date=None
            )
            session.add(default_sub)
            session.commit()

        # 1. Seed Patients
        if not session.exec(select(Patient)).first():
            default_patients = [
                Patient(id="p1", name="Mr. Rao", relation="Father", age=68, initials="R", adherence=92, streak=12, status="all-taken", whatsapp="+919876543210", email="rao@family.in", confirm_via_whatsapp=True, confirm_via_email=False),
                Patient(id="p2", name="Mrs. Lakshmi", relation="Mother", age=64, initials="L", adherence=88, streak=7, status="pending", whatsapp="+919876543211", email="lakshmi@family.in", confirm_via_whatsapp=True, confirm_via_email=True),
                Patient(id="p3", name="Grandmother", relation="Grandmother", age=84, initials="G", adherence=71, streak=0, status="missed", whatsapp="+919876543212", email="", confirm_via_whatsapp=True, confirm_via_email=False),
                Patient(id="p4", name="Self", relation="Self", age=38, initials="S", adherence=96, streak=21, status="all-taken", whatsapp="+919876543213", email="anita@family.in", confirm_via_whatsapp=False, confirm_via_email=True)
            ]
            for p in default_patients:
                session.add(p)
            session.commit()

        # 2. Seed Medicines
        if not session.exec(select(Medicine)).first():
            default_medicines = [
                Medicine(id="m1", name="Amlodipine", dosage="5mg", condition="Blood Pressure", times=json.dumps(["08:00 AM"]), remaining=24, total=30, start_date="2024-09-01", end_date="2024-12-01", patient_ids=json.dumps(["p1"])),
                Medicine(id="m2", name="Metformin", dosage="500mg", condition="Diabetes", times=json.dumps(["08:00 AM", "08:00 PM"]), remaining=5, total=30, start_date="2024-09-01", end_date="2024-12-01", patient_ids=json.dumps(["p1", "p2"])),
                Medicine(id="m3", name="Vitamin D3", dosage="60k IU", condition="Supplement", times=json.dumps(["01:00 PM"]), remaining=14, total=16, start_date="2024-10-01", end_date="2024-12-01", patient_ids=json.dumps(["p1", "p3", "p4"])),
                Medicine(id="m4", name="Atorvastatin", dosage="10mg", condition="Cholesterol", times=json.dumps(["10:00 PM"]), remaining=18, total=30, start_date="2024-09-15", end_date="2024-12-15", patient_ids=json.dumps(["p1"]))
            ]
            for m in default_medicines:
                session.add(m)
            session.commit()

        # 3. Seed ScheduleItems
        if not session.exec(select(ScheduleItem)).first():
            default_schedule = [
                ScheduleItem(id="s1", time="08:00 AM", hour="08", meridiem="AM", name="Amlodipine", description="Blood Pressure • 5mg • 1 Tablet", status="taken", patient_id="p1"),
                ScheduleItem(id="s2", time="08:00 AM", hour="08", meridiem="AM", name="Metformin", description="Diabetes • 500mg • 1 Tablet", status="taken", patient_id="p1"),
                ScheduleItem(id="s3", time="01:00 PM", hour="01", meridiem="PM", name="Vitamin D3", description="Supplement • 60k IU • 1 Capsule", status="pending", is_next=True, patient_id="p1"),
                ScheduleItem(id="s4", time="08:00 PM", hour="08", meridiem="PM", name="Metformin", description="Diabetes • 500mg • 1 Tablet", status="upcoming", patient_id="p1"),
                ScheduleItem(id="s5", time="10:00 PM", hour="10", meridiem="PM", name="Atorvastatin", description="Cholesterol • 10mg • 1 Tablet", status="upcoming", patient_id="p1")
            ]
            for s in default_schedule:
                session.add(s)
            session.commit()

        # 4. Seed Contacts
        if not session.exec(select(Contact)).first():
            default_contacts = [
                Contact(id="c1", name="Mr. Rao", role="Patient", phone="+919876543210", channel_ai_agent=True, channel_whatsapp=True, channel_email=True, channel_push=False),
                Contact(id="c2", name="Anita Rao", role="Daughter", phone="+919876511111", channel_ai_agent=True, channel_whatsapp=True, channel_email=True, channel_push=True),
                Contact(id="c3", name="Karthik Rao", role="Son", phone="+919876522222", channel_ai_agent=False, channel_whatsapp=True, channel_email=False, channel_push=True),
                Contact(id="c4", name="Suma (Caretaker)", role="Caretaker", phone="+919876533333", channel_ai_agent=True, channel_whatsapp=True, channel_email=False, channel_push=False),
                Contact(id="c5", name="Dr. Sharma", role="Doctor", phone="+919876544444", channel_ai_agent=False, channel_whatsapp=False, channel_email=True, channel_push=False)
            ]
            for c in default_contacts:
                session.add(c)
            session.commit()

        # 5. Seed MissedDoses
        if not session.exec(select(MissedDose)).first():
            default_missed = [
                MissedDose(id="mm1", patient="Grandmother", medicine="Calcium", time="Yesterday • 08:00 PM", reason="No response after 3 calls", escalated=True),
                MissedDose(id="mm2", patient="Mrs. Lakshmi", medicine="Thyronorm", time="Oct 22 • 07:00 AM", reason="Patient pressed 2 (IVR)", escalated=False),
                MissedDose(id="mm3", patient="Grandmother", medicine="Vitamin B12", time="Oct 21 • 02:00 PM", reason="No response to call or WhatsApp", escalated=True)
            ]
            for md in default_missed:
                session.add(md)
            session.commit()

def get_db():
    with Session(engine) as session:
        yield session
