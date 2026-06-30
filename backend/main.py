import os
import json
import uuid
from datetime import datetime
from typing import List, Optional
from fastapi import FastAPI, Depends, HTTPException, UploadFile, File, BackgroundTasks, Form, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response
from sqlmodel import Session, select
from pydantic import BaseModel
from dotenv import load_dotenv

load_dotenv()

# Import database config and services
from database import init_db, get_db, Patient, Medicine, ScheduleItem, Contact, MissedDose, Subscription, ReminderLog
from services import NotificationService, VoiceCallService, GeminiParserService, PdfReportService, ElevenLabsService, TWILIO_PUBLIC_BASE_URL
from fastapi.staticfiles import StaticFiles

app = FastAPI(
    title="AdherenceAI-Backend",
    description="AI-powered family medication adherence system with Twilio IVR voice calls"
)

# Mount static directory to serve ElevenLabs audio files
os.makedirs("static/audio", exist_ok=True)
app.mount("/static", StaticFiles(directory="static"), name="static")

# Enable CORS for React Native Local Dev
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─── Scheduler Setup ──────────────────────────────────────────────────────────

def _parse_time_to_24h(time_str: str):
    """Converts '08:00 AM' or '10:00 PM' to (hour_24, minute) tuple."""
    try:
        dt = datetime.strptime(time_str.strip(), "%I:%M %p")
        return dt.hour, dt.minute
    except Exception:
        return None, None


def _trigger_reminders_for_slot(slot_time: str):
    """
    Job executed by APScheduler at each medicine slot time.
    For every ScheduleItem at this time:
      - Makes a Twilio IVR voice call to the patient
      - Sends a WhatsApp/SMS reminder
      - Logs to ReminderLog table
    Only runs if subscription is AI Care Plan.
    """
    from sqlmodel import create_engine, Session as SyncSession, select as sync_select
    from database import engine, Patient, Medicine, ScheduleItem, Subscription, ReminderLog

    today = datetime.now().strftime("%Y-%m-%d")
    now_str = datetime.now().strftime("%I:%M %p").lstrip("0") if False else slot_time

    with SyncSession(engine) as db:
        # Check subscription plan
        sub = db.get(Subscription, "sub_active")
        if not sub or sub.plan_id != "aicare":
            return  # Only run for AI Care plan

        # Get all schedule items for this slot
        items = db.exec(
            select(ScheduleItem).where(ScheduleItem.time == slot_time)
        ).all()

        if not items:
            return

        # Group medicines by patient_id for WhatsApp batching
        patient_medicines: dict = {}
        for item in items:
            if not item.patient_id:
                continue
            if item.status in ("taken",):
                continue  # Already confirmed
            pid = item.patient_id
            if pid not in patient_medicines:
                patient_medicines[pid] = []
            patient_medicines[pid].append(item)

        for patient_id, slot_items in patient_medicines.items():
            patient = db.get(Patient, patient_id)
            if not patient or not patient.whatsapp:
                continue

            phone = patient.whatsapp.replace(" ", "").replace("-", "")

            # ── 1. Build medicine list for this patient at this slot ──────────
            med_list = [
                {"name": item.name, "dosage": item.description.split("•")[1].strip() if "•" in item.description else "", "condition": item.description.split("•")[0].strip()}
                for item in slot_items
            ]
            # ── 2. Trigger Twilio IVR call for ALL medicines at this slot ─────
            if slot_items:
                first_item = slot_items[0]
                remaining_items = slot_items[1:]
                remaining_ids = ",".join([item.id for item in remaining_items]) if remaining_items else None
                
                call_result = VoiceCallService.make_voice_call(
                    to_phone=phone,
                    patient_name=patient.name,
                    medicine_name=first_item.name,
                    schedule_id=first_item.id,
                    patient_id=patient_id,
                    remaining_ids=remaining_ids
                )
            wa_result = NotificationService.send_whatsapp_reminder(
                to_phone=phone,
                patient_name=patient.name,
                slot_time=slot_time,
                medicines=med_list
            )

            # ── 4. Log each reminder to ReminderLog ───────────────────────────
            for item in slot_items:
                log_id = f"rl{uuid.uuid4().hex[:6]}"
                log = ReminderLog(
                    id=log_id,
                    schedule_item_id=item.id,
                    patient_id=patient_id,
                    patient_name=patient.name,
                    medicine_name=item.name,
                    slot_time=slot_time,
                    date=today,
                    call_status=call_result.get("status", "failed"),
                    call_sid=call_result.get("sid"),
                    whatsapp_status=wa_result.get("status", "failed"),
                    confirmed_via=None,
                    confirmed_at=None
                )
                db.add(log)

            db.commit()


def _build_scheduler():
    """
    Creates an APScheduler BackgroundScheduler that fires jobs at
    each unique medicine slot time found in the database.
    """
    try:
        from apscheduler.schedulers.background import BackgroundScheduler
        from apscheduler.triggers.cron import CronTrigger
    except ImportError:
        return None

    from sqlmodel import Session as SyncSession, select as sync_select
    from database import engine, ScheduleItem as SItem

    scheduler = BackgroundScheduler(timezone="Asia/Kolkata")

    # Read all unique time slots from the DB
    with SyncSession(engine) as db:
        items = db.exec(sync_select(SItem)).all()
        unique_times = set(item.time for item in items)

    for slot_time in unique_times:
        hour, minute = _parse_time_to_24h(slot_time)
        if hour is None:
            continue
        scheduler.add_job(
            _trigger_reminders_for_slot,
            trigger=CronTrigger(hour=hour, minute=minute, timezone="Asia/Kolkata"),
            args=[slot_time],
            id=f"reminder_{slot_time.replace(':', '_').replace(' ', '_')}",
            replace_existing=True
        )

    return scheduler


_scheduler = None


@app.on_event("startup")
def startup_event():
    global _scheduler
    init_db()

    # Start APScheduler for automated reminders
    _scheduler = _build_scheduler()
    if _scheduler:
        _scheduler.start()


@app.on_event("shutdown")
def shutdown_event():
    global _scheduler
    if _scheduler and _scheduler.running:
        _scheduler.shutdown()


# ─── Request Schemas ──────────────────────────────────────────────────────────

class ActionCallRequest(BaseModel):
    name: str
    phone: str
    medicine: Optional[str] = None

class ActionWhatsappRequest(BaseModel):
    name: str
    phone: str
    medicine: Optional[str] = None

class PatientCreate(BaseModel):
    name: str
    relation: str
    age: int
    whatsapp: Optional[str] = ""
    email: Optional[str] = ""
    confirm_via_whatsapp: bool = True
    confirm_via_email: bool = False

class MedicineCreate(BaseModel):
    name: str
    dosage: str
    condition: str
    times: List[str]
    remaining: int
    total: int
    startDate: str
    endDate: str
    patientIds: List[str]

class SubscriptionSwitchRequest(BaseModel):
    planId: str
    billingPeriod: str
    trialActive: bool

class ScheduleUpdate(BaseModel):
    time: str
    hour: str
    meridiem: str
    status: str
    notes: Optional[str] = None

class ElevenLabsTtsRequest(BaseModel):
    text: str
    voice_id: str
    language: str

class ElevenLabsCallRequest(BaseModel):
    schedule_id: str
    patient_id: str
    patient_name: str
    medicine_name: str
    phone: str
    voice_id: str
    language: str

class ContactChannels(BaseModel):
    aiAgent: bool = False
    whatsapp: bool = False
    email: bool = False
    push: bool = False

class ContactCreateOrUpdate(BaseModel):
    name: str
    role: str
    phone: str
    language: Optional[str] = "english"
    channels: ContactChannels


# ─── PATIENTS ─────────────────────────────────────────────────────────────────

@app.get("/api/patients")
def get_patients(db: Session = Depends(get_db)):
    patients = db.exec(select(Patient)).all()
    return [{
        "id": p.id,
        "name": p.name,
        "relation": p.relation,
        "age": p.age,
        "initials": p.initials,
        "adherence": p.adherence,
        "streak": p.streak,
        "status": p.status,
        "whatsapp": p.whatsapp,
        "email": p.email,
        "confirmVia": {
            "whatsapp": p.confirm_via_whatsapp,
            "email": p.confirm_via_email
        }
    } for p in patients]


@app.post("/api/patients")
def create_patient(payload: PatientCreate, db: Session = Depends(get_db)):
    initials = "".join([part[0] for part in payload.name.split() if part]).upper()[:2]
    new_id = f"p{uuid.uuid4().hex[:4]}"
    patient = Patient(
        id=new_id,
        name=payload.name,
        relation=payload.relation,
        age=payload.age,
        initials=initials,
        adherence=100.0,
        streak=0,
        status="pending",
        whatsapp=payload.whatsapp,
        email=payload.email,
        confirm_via_whatsapp=payload.confirm_via_whatsapp,
        confirm_via_email=payload.confirm_via_email
    )
    db.add(patient)
    db.commit()
    db.refresh(patient)
    # Re-register scheduler jobs to include this patient's future medicines
    _refresh_scheduler()
    return patient


@app.put("/api/patients/{patient_id}")
def update_patient(patient_id: str, payload: dict, db: Session = Depends(get_db)):
    patient = db.get(Patient, patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    for key, val in payload.items():
        if key == "confirmVia" and isinstance(val, dict):
            patient.confirm_via_whatsapp = val.get("whatsapp", patient.confirm_via_whatsapp)
            patient.confirm_via_email = val.get("email", patient.confirm_via_email)
        elif hasattr(patient, key):
            setattr(patient, key, val)
    db.add(patient)
    db.commit()
    db.refresh(patient)
    return {"status": "success", "patient": patient}


@app.delete("/api/patients/{patient_id}")
def delete_patient(patient_id: str, db: Session = Depends(get_db)):
    patient = db.get(Patient, patient_id)
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    db.delete(patient)
    db.commit()
    return {"status": "success", "message": "Patient deleted"}


# ─── MEDICINES ────────────────────────────────────────────────────────────────

@app.get("/api/medicines")
def get_medicines(db: Session = Depends(get_db)):
    meds = db.exec(select(Medicine)).all()
    return [{
        "id": m.id,
        "name": m.name,
        "dosage": m.dosage,
        "condition": m.condition,
        "times": json.loads(m.times),
        "remaining": m.remaining,
        "total": m.total,
        "startDate": m.start_date,
        "endDate": m.end_date,
        "patientIds": json.loads(m.patient_ids) if m.patient_ids else []
    } for m in meds]


@app.post("/api/medicines")
def create_medicine(payload: MedicineCreate, db: Session = Depends(get_db)):
    new_id = f"m{uuid.uuid4().hex[:4]}"
    med = Medicine(
        id=new_id,
        name=payload.name,
        dosage=payload.dosage,
        condition=payload.condition,
        times=json.dumps(payload.times),
        remaining=payload.remaining,
        total=payload.total,
        start_date=payload.startDate,
        end_date=payload.endDate,
        patient_ids=json.dumps(payload.patientIds)
    )
    db.add(med)

    # Auto-generate schedule items for each time × patient
    for t in payload.times:
        parts = t.split(":")
        hour = parts[0] if parts else "08"
        meridiem = "PM" if "PM" in t else "AM"
        for pid in payload.patientIds:
            sched_id = f"s{uuid.uuid4().hex[:4]}"
            sched_item = ScheduleItem(
                id=sched_id,
                time=t,
                hour=hour,
                meridiem=meridiem,
                name=payload.name,
                description=f"{payload.condition} • {payload.dosage} • 1 Tablet",
                status="upcoming",
                patient_id=pid
            )
            db.add(sched_item)

    db.commit()
    db.refresh(med)
    _refresh_scheduler()  # Register new time slots in the scheduler
    return med


@app.put("/api/medicines/{medicine_id}")
def update_medicine(medicine_id: str, payload: dict, db: Session = Depends(get_db)):
    med = db.get(Medicine, medicine_id)
    if not med:
        raise HTTPException(status_code=404, detail="Medicine not found")
    for key, val in payload.items():
        if key == "times" and isinstance(val, list):
            med.times = json.dumps(val)
        elif key == "patientIds" and isinstance(val, list):
            med.patient_ids = json.dumps(val)
        elif key == "startDate":
            med.start_date = val
        elif key == "endDate":
            med.end_date = val
        elif hasattr(med, key):
            setattr(med, key, val)
    db.add(med)
    db.commit()
    db.refresh(med)
    return {"status": "success", "medicine": med}


@app.delete("/api/medicines/{medicine_id}")
def delete_medicine(medicine_id: str, db: Session = Depends(get_db)):
    med = db.get(Medicine, medicine_id)
    if not med:
        raise HTTPException(status_code=404, detail="Medicine not found")
    db.delete(med)
    schedules = db.exec(select(ScheduleItem).where(ScheduleItem.name == med.name)).all()
    for s in schedules:
        db.delete(s)
    db.commit()
    return {"status": "success", "message": "Medicine deleted"}


# ─── SCHEDULE ─────────────────────────────────────────────────────────────────

@app.get("/api/schedule")
def get_schedule(db: Session = Depends(get_db)):
    schedule = db.exec(select(ScheduleItem)).all()
    return [{
        "id": s.id,
        "time": s.time,
        "hour": s.hour,
        "meridiem": s.meridiem,
        "name": s.name,
        "description": s.description,
        "status": s.status,
        "isNext": s.is_next,
        "patientId": s.patient_id,
        "notes": s.notes,
    } for s in schedule]


@app.post("/api/schedule/{schedule_id}/taken")
def mark_taken(schedule_id: str, db: Session = Depends(get_db)):
    item = db.get(ScheduleItem, schedule_id)
    if not item:
        raise HTTPException(status_code=404, detail="Schedule item not found")

    item.status = "taken"
    item.is_next = False
    db.add(item)

    if item.patient_id:
        patient = db.get(Patient, item.patient_id)
        if patient:
            patient.streak += 1
            patient.adherence = min(100.0, patient.adherence + 1.5)
            patient.status = "all-taken"
            db.add(patient)

    # Update reminder log if exists
    today = datetime.now().strftime("%Y-%m-%d")
    log = db.exec(
        select(ReminderLog).where(
            ReminderLog.schedule_item_id == schedule_id,
            ReminderLog.date == today
        )
    ).first()
    if log:
        log.confirmed_via = "app"
        log.confirmed_at = datetime.now().isoformat()
        db.add(log)

    db.commit()
    return {"status": "success", "message": "Dose marked taken"}


@app.post("/api/schedule/{schedule_id}/missed")
def mark_missed(schedule_id: str, db: Session = Depends(get_db)):
    item = db.get(ScheduleItem, schedule_id)
    if not item:
        raise HTTPException(status_code=404, detail="Schedule item not found")

    item.status = "missed"
    item.is_next = False
    db.add(item)

    patient_name = "Family Member"
    if item.patient_id:
        patient = db.get(Patient, item.patient_id)
        if patient:
            patient.streak = 0
            patient.adherence = max(10.0, patient.adherence - 5.0)
            patient.status = "missed"
            patient_name = patient.name
            db.add(patient)

    missed_id = f"mm{uuid.uuid4().hex[:4]}"
    new_missed = MissedDose(
        id=missed_id,
        patient=patient_name,
        medicine=item.name,
        time="Today • " + item.time,
        reason="Marked missed via app",
        escalated=True
    )
    db.add(new_missed)

    # Update reminder log
    today = datetime.now().strftime("%Y-%m-%d")
    log = db.exec(
        select(ReminderLog).where(
            ReminderLog.schedule_item_id == schedule_id,
            ReminderLog.date == today
        )
    ).first()
    if log:
        log.confirmed_via = "app"
        log.confirmed_at = datetime.now().isoformat()
        db.add(log)

    db.commit()
    return {"status": "success", "message": "Dose marked missed"}


@app.put("/api/schedule/{schedule_id}")
def update_schedule_item(schedule_id: str, payload: ScheduleUpdate, db: Session = Depends(get_db)):
    item = db.get(ScheduleItem, schedule_id)
    if not item:
        raise HTTPException(status_code=404, detail="Schedule item not found")
        
    old_time = item.time
    
    item.time = payload.time
    item.hour = payload.hour
    item.meridiem = payload.meridiem
    item.status = payload.status
    item.notes = payload.notes
    item.is_next = False  # Reset next indicator since it has been updated
    
    db.add(item)
    db.commit()
    db.refresh(item)
    
    # If the time slot changed, refresh APScheduler background jobs
    if old_time != payload.time:
        _refresh_scheduler()
        
    return {"status": "success", "schedule_item": item}


# ─── CONTACTS ─────────────────────────────────────────────────────────────────

@app.get("/api/contacts")
def get_contacts(db: Session = Depends(get_db)):
    contacts = db.exec(select(Contact)).all()
    return [{
        "id": c.id,
        "name": c.name,
        "role": c.role,
        "phone": c.phone,
        "language": c.language,
        "channels": {
            "aiAgent": c.channel_ai_agent,
            "whatsapp": c.channel_whatsapp,
            "email": c.channel_email,
            "push": c.channel_push
        }
    } for c in contacts]


@app.post("/api/contacts")
def create_contact(payload: ContactCreateOrUpdate, db: Session = Depends(get_db)):
    new_id = f"c{uuid.uuid4().hex[:4]}"
    contact = Contact(
        id=new_id,
        name=payload.name,
        role=payload.role,
        phone=payload.phone,
        language=payload.language or "english",
        channel_ai_agent=payload.channels.aiAgent,
        channel_whatsapp=payload.channels.whatsapp,
        channel_email=payload.channels.email,
        channel_push=payload.channels.push
    )
    db.add(contact)
    db.commit()
    db.refresh(contact)
    return {
        "status": "success",
        "contact": {
            "id": contact.id,
            "name": contact.name,
            "role": contact.role,
            "phone": contact.phone,
            "language": contact.language,
            "channels": {
                "aiAgent": contact.channel_ai_agent,
                "whatsapp": contact.channel_whatsapp,
                "email": contact.channel_email,
                "push": contact.channel_push
            }
        }
    }


@app.put("/api/contacts/{contact_id}")
def update_contact(contact_id: str, payload: ContactCreateOrUpdate, db: Session = Depends(get_db)):
    contact = db.get(Contact, contact_id)
    if not contact:
        raise HTTPException(status_code=404, detail="Contact not found")
    
    contact.name = payload.name
    contact.role = payload.role
    contact.phone = payload.phone
    contact.language = payload.language or "english"
    contact.channel_ai_agent = payload.channels.aiAgent
    contact.channel_whatsapp = payload.channels.whatsapp
    contact.channel_email = payload.channels.email
    contact.channel_push = payload.channels.push

    db.add(contact)
    db.commit()
    db.refresh(contact)
    return {
        "status": "success",
        "contact": {
            "id": contact.id,
            "name": contact.name,
            "role": contact.role,
            "phone": contact.phone,
            "language": contact.language,
            "channels": {
                "aiAgent": contact.channel_ai_agent,
                "whatsapp": contact.channel_whatsapp,
                "email": contact.channel_email,
                "push": contact.channel_push
            }
        }
    }


@app.delete("/api/contacts/{contact_id}")
def delete_contact(contact_id: str, db: Session = Depends(get_db)):
    contact = db.get(Contact, contact_id)
    if not contact:
        raise HTTPException(status_code=404, detail="Contact not found")
    db.delete(contact)
    db.commit()
    return {"status": "success", "message": "Contact deleted"}



# ─── MISSED DOSES ─────────────────────────────────────────────────────────────

@app.get("/api/missed-doses")
def get_missed_doses(db: Session = Depends(get_db)):
    missed = db.exec(select(MissedDose)).all()
    return [{
        "id": m.id,
        "patient": m.patient,
        "medicine": m.medicine,
        "time": m.time,
        "reason": m.reason,
        "escalated": m.escalated
    } for m in missed]


# ─── REMINDER LOGS ────────────────────────────────────────────────────────────

@app.get("/api/reminder-logs")
def get_reminder_logs(limit: int = 20, db: Session = Depends(get_db)):
    """Returns latest reminder activity for the dashboard feed."""
    logs = db.exec(select(ReminderLog)).all()
    # Return most recent first
    logs_sorted = sorted(logs, key=lambda x: x.date + x.slot_time, reverse=True)
    return [{
        "id": r.id,
        "patientName": r.patient_name,
        "medicineName": r.medicine_name,
        "slotTime": r.slot_time,
        "date": r.date,
        "callStatus": r.call_status,
        "callSid": r.call_sid,
        "whatsappStatus": r.whatsapp_status,
        "confirmedVia": r.confirmed_via,
        "confirmedAt": r.confirmed_at
    } for r in logs_sorted[:limit]]


# ─── TWILIO IVR WEBHOOK ───────────────────────────────────────────────────────


@app.post("/api/twilio/ivr-response")
async def twilio_ivr_response(
    request: Request,
    schedule_id: str,
    patient_id: str,
    remaining_ids: Optional[str] = None,
    remaining_meds: Optional[str] = None,
    lang: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """
    Twilio webhook endpoint — called by Twilio when patient presses a key.
    """
    form_data = await request.form()
    digits = form_data.get("Digits", "")
    call_sid = form_data.get("CallSid", "")
    today = datetime.now().strftime("%Y-%m-%d")

    # Update database status for current schedule_id if it exists
    ids = [sid.strip() for sid in schedule_id.split(",") if sid.strip() and sid != "unknown"]
    patient_updated = False
    
    for s_id in ids:
        item = db.get(ScheduleItem, s_id)
        if item:
            if digits == "1":
                item.status = "taken"
                item.is_next = False
                db.add(item)
                if patient_id and not patient_updated and patient_id != "unknown":
                    patient = db.get(Patient, patient_id)
                    if patient:
                        patient.streak += 1
                        patient.adherence = min(100.0, patient.adherence + 2.0)
                        patient.status = "all-taken"
                        db.add(patient)
                        patient_updated = True
            elif digits == "2":
                item.status = "missed"
                item.is_next = False
                db.add(item)
                if patient_id and not patient_updated and patient_id != "unknown":
                    patient = db.get(Patient, patient_id)
                    if patient:
                        patient.streak = 0
                        patient.adherence = max(10.0, patient.adherence - 5.0)
                        patient.status = "missed"
                        db.add(patient)
                        patient_updated = True
                
                # Log missed dose
                missed_id = f"mm{uuid.uuid4().hex[:4]}"
                p_name = patient.name if (patient_id and patient_id != "unknown" and patient) else "Family Member"
                db.add(MissedDose(
                    id=missed_id,
                    patient=p_name,
                    medicine=item.name,
                    time=f"Today • {item.time}",
                    reason="Patient pressed 2 (IVR call)",
                    escalated=True
                ))
        
    for s_id in ids:
        log = db.exec(
            select(ReminderLog).where(
                ReminderLog.schedule_item_id == s_id,
                ReminderLog.date == today
            )
        ).first()
        if log:
            log.call_status = "answered"
            log.call_sid = call_sid
            log.confirmed_via = "call"
            log.confirmed_at = datetime.now().isoformat()
            db.add(log)

    db.commit()

    # Determine language — prefer URL param (most reliable), fallback to DB lookup
    language = "english"
    if lang:
        language = lang  # Passed directly in callback URL from _build_twiml_gather
    else:
        # Fallback: look up by patient's phone in contacts
        patient_for_lang = db.get(Patient, patient_id) if (patient_id and patient_id != "unknown") else None
        if patient_for_lang:
            contacts = db.exec(select(Contact)).all()
            clean_patient_wa = patient_for_lang.whatsapp.replace(" ", "").replace("-", "").replace("+", "") if patient_for_lang.whatsapp else ""
            for c in contacts:
                clean_c = c.phone.replace(" ", "").replace("-", "").replace("+", "")
                if clean_c == clean_patient_wa or c.name == patient_for_lang.name:
                    language = c.language or "english"
                    break
        else:
            from_num = form_data.get("From", "")
            if from_num:
                contacts = db.exec(select(Contact)).all()
                clean_from = from_num.replace(" ", "").replace("-", "").replace("+", "")
                for c in contacts:
                    clean_c = c.phone.replace(" ", "").replace("-", "").replace("+", "")
                    if clean_c == clean_from:
                        language = c.language or "english"
                        break

    # Determine next medicine details
    next_item_name = None
    next_callback_url = None

    if remaining_ids:
        remaining_list = [rid.strip() for rid in remaining_ids.split(",") if rid.strip()]
        if remaining_list:
            next_id = remaining_list[0]
            next_remaining_ids = ",".join(remaining_list[1:])
            
            next_item = db.get(ScheduleItem, next_id)
            if next_item:
                next_item_name = next_item.name
                next_callback_url = (
                    f"{TWILIO_PUBLIC_BASE_URL}/api/twilio/ivr-response"
                    f"?schedule_id={next_id}&patient_id={patient_id}"
                    f"&lang={language}"
                )
                if next_remaining_ids:
                    next_callback_url += f"&remaining_ids={next_remaining_ids}"
    elif remaining_meds:
        remaining_list = [rm.strip() for rm in remaining_meds.split(",") if rm.strip()]
        if remaining_list:
            next_item_name = remaining_list[0]
            next_remaining_meds = ",".join(remaining_list[1:])
            next_callback_url = (
                f"{TWILIO_PUBLIC_BASE_URL}/api/twilio/ivr-response"
                f"?schedule_id=unknown&patient_id={patient_id}"
                f"&lang={language}"
            )
            if next_remaining_meds:
                next_callback_url += f"&remaining_meds={next_remaining_meds}"

    twiml_response = VoiceCallService.handle_ivr_response(
        digits=digits,
        language=language,
        next_item_name=next_item_name,
        next_callback_url=next_callback_url
    )
    return Response(content=twiml_response, media_type="application/xml")


# ─── MANUAL REMINDER TRIGGER ──────────────────────────────────────────────────

@app.post("/api/reminders/trigger-now")
def trigger_reminders_now(
    slot_time: Optional[str] = None,
    background_tasks: BackgroundTasks = None,
    db: Session = Depends(get_db)
):
    """
    Manually triggers reminders for a given slot time (or the current time if not specified).
    Useful for testing without waiting for the scheduler.
    
    Example:
        curl -X POST "http://localhost:8000/api/reminders/trigger-now?slot_time=08:00%20AM"
    """
    sub = db.get(Subscription, "sub_active")
    if not sub or sub.plan_id != "aicare":
        return {
            "status": "skipped",
            "reason": "Reminders only trigger on AI Care Plan. Current plan: " + (sub.plan_id if sub else "none")
        }

    # Default to the next scheduled slot if not provided
    if not slot_time:
        now = datetime.now()
        # Find nearest upcoming slot
        items = db.exec(select(ScheduleItem).where(ScheduleItem.status == "pending")).all()
        slot_time = items[0].time if items else "08:00 AM"

    if background_tasks:
        background_tasks.add_task(_trigger_reminders_for_slot, slot_time)
    else:
        _trigger_reminders_for_slot(slot_time)

    return {
        "status": "triggered",
        "slot_time": slot_time,
        "message": f"Reminders triggered for slot: {slot_time}. Check /api/reminder-logs for results."
    }


@app.post("/api/reminders/trigger-slot/{schedule_id}")
def trigger_single_reminder(
    schedule_id: str,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db)
):
    """
    Manually trigger a voice call + WhatsApp for a specific schedule item.
    Used by the frontend's 'AI Call' button per medicine row.
    """
    item = db.get(ScheduleItem, schedule_id)
    if not item:
        raise HTTPException(status_code=404, detail="Schedule item not found")

    patient = db.get(Patient, item.patient_id) if item.patient_id else None
    if not patient or not patient.whatsapp:
        return {"status": "skipped", "reason": "Patient has no phone number"}

    phone = patient.whatsapp.replace(" ", "").replace("-", "")

    # Trigger call in background
    background_tasks.add_task(
        VoiceCallService.make_voice_call,
        phone,
        patient.name,
        item.name,
        item.id,
        patient.id
    )

    # Send WhatsApp in background
    background_tasks.add_task(
        NotificationService.send_whatsapp_reminder,
        phone,
        patient.name,
        item.time,
        [{"name": item.name, "dosage": "", "condition": item.description}]
    )

    # Create log entry
    today = datetime.now().strftime("%Y-%m-%d")
    log_id = f"rl{uuid.uuid4().hex[:6]}"
    log = ReminderLog(
        id=log_id,
        schedule_item_id=item.id,
        patient_id=patient.id,
        patient_name=patient.name,
        medicine_name=item.name,
        slot_time=item.time,
        date=today,
        call_status="queued",
        whatsapp_status="queued",
    )
    db.add(log)
    db.commit()

    return {
        "status": "queued",
        "patient": patient.name,
        "medicine": item.name,
        "phone": phone,
        "log_id": log_id
    }


# ─── AI ACTION TRIGGERS ───────────────────────────────────────────────────────

@app.post("/api/actions/call")
def trigger_call(req: ActionCallRequest, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    """Manual AI voice call trigger from dashboard"""
    pat = db.exec(select(Patient).where(Patient.name == req.name)).first()
    schedule_id = None
    patient_id = pat.id if pat else None

    background_tasks.add_task(
        VoiceCallService.make_voice_call,
        req.phone,
        req.name,
        req.medicine,
        schedule_id,
        patient_id
    )
    return {"status": "success", "message": f"AI calling task queued for {req.name}"}


@app.post("/api/actions/whatsapp")
def trigger_whatsapp(req: ActionWhatsappRequest, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    """Manual WhatsApp escalation trigger"""
    message_content = (
        f"🚨 AdherenceAI Alert: {req.name} has missed taking their scheduled medication: "
        f"{req.medicine or 'Critical dose'} today. Please check in with them."
    )
    background_tasks.add_task(NotificationService.send_whatsapp, req.phone, message_content)

    contacts = db.exec(select(Contact)).all()
    for c in contacts:
        if c.role in ["Daughter", "Son", "Caretaker"]:
            background_tasks.add_task(
                NotificationService.send_sms,
                c.phone,
                f"AdherenceAI: Alert! {req.name} missed {req.medicine or 'their medicine'}."
            )
            background_tasks.add_task(
                NotificationService.send_email,
                "family@adherenceai.com",
                c.name,
                f"AdherenceAI Alert: {req.name} missed {req.medicine or 'medicine'}",
                f"<h2>AdherenceAI Care Alert</h2><p>Hello {c.name},</p>"
                f"<p><b>{req.name}</b> missed <b>{req.medicine or 'critical medicine'}</b>.</p>"
                f"<p>An automated voice call has been initiated. Please check on them.</p>"
                f"<br/><p>Best regards,<br/>AdherenceAI Family Care Team</p>"
            )

    return {"status": "success", "message": f"Escalations queued for {req.name}"}


# ─── PRESCRIPTION SCANNING ────────────────────────────────────────────────────

@app.post("/api/prescriptions/scan")
async def scan_prescription(file: UploadFile = File(...)):
    file_bytes = await file.read()
    parsed_medicines = GeminiParserService.scan_prescription(file_bytes, file.content_type)
    return parsed_medicines


# ─── SUBSCRIPTION ─────────────────────────────────────────────────────────────

@app.get("/api/subscription")
def get_subscription(db: Session = Depends(get_db)):
    sub = db.get(Subscription, "sub_active")
    if not sub:
        sub = Subscription(id="sub_active", plan_id="free", billing_period="monthly", trial_active=False)
        db.add(sub)
        db.commit()
        db.refresh(sub)
    return {
        "planId": sub.plan_id,
        "billingPeriod": sub.billing_period,
        "trialActive": sub.trial_active,
        "trialEndDate": sub.trial_end_date
    }


@app.post("/api/subscription/switch")
def switch_subscription(req: SubscriptionSwitchRequest, db: Session = Depends(get_db)):
    sub = db.get(Subscription, "sub_active")
    if not sub:
        sub = Subscription(id="sub_active")

    sub.plan_id = req.planId
    sub.billing_period = req.billingPeriod
    sub.trial_active = req.trialActive

    if req.trialActive:
        from datetime import datetime, timedelta
        end_date = (datetime.now() + timedelta(days=7)).strftime("%Y-%m-%d")
        sub.trial_end_date = end_date
    else:
        sub.trial_end_date = None

    db.add(sub)
    db.commit()
    db.refresh(sub)

    # If plan upgraded to aicare, refresh the scheduler
    if req.planId == "aicare":
        _refresh_scheduler()

    return {
        "status": "success",
        "subscription": {
            "planId": sub.plan_id,
            "billingPeriod": sub.billing_period,
            "trialActive": sub.trial_active,
            "trialEndDate": sub.trial_end_date
        }
    }


# ─── ELEVENLABS TTS & VOICE AGENT ──────────────────────────────────────────────

@app.post("/api/elevenlabs/tts")
def generate_elevenlabs_tts(req: ElevenLabsTtsRequest):
    """Generates an ElevenLabs TTS MP3 file and returns its public/relative URL"""
    result = ElevenLabsService.generate_tts(req.text, req.voice_id, req.language)
    
    # Construct absolute URL if public base URL is configured
    audio_url = result.get("audio_url", "")
    if TWILIO_PUBLIC_BASE_URL and audio_url:
        full_url = f"{TWILIO_PUBLIC_BASE_URL}{audio_url}"
    else:
        full_url = audio_url  # Relative path or fallback
        
    return {
        "status": result.get("status"),
        "audio_url": full_url,
        "filename": os.path.basename(result.get("filepath", ""))
    }


def _bg_elevenlabs_call(
    schedule_id: str,
    patient_id: str,
    patient_name: str,
    medicine_name: str,
    phone: str,
    voice_id: str,
    language: str
):
    """Background task helper to initiate ElevenLabs voice agent call & log it"""
    # 1. Trigger the call
    call_result = ElevenLabsService.make_voice_agent_call(
        schedule_id=schedule_id,
        patient_id=patient_id,
        patient_name=patient_name,
        medicine_name=medicine_name,
        phone=phone,
        voice_id=voice_id,
        language=language
    )
    
    # 2. Update/create ReminderLog for each schedule item in the call
    from sqlmodel import Session as SyncSession
    from database import engine, ReminderLog as RLog
    
    today = datetime.now().strftime("%Y-%m-%d")
    ids = schedule_id.split(",")
    names = medicine_name.split(" and ")
    
    with SyncSession(engine) as db:
        for idx, s_id in enumerate(ids):
            med_name = names[idx] if idx < len(names) else medicine_name
            log_id = f"rl{uuid.uuid4().hex[:6]}"
            log = RLog(
                id=log_id,
                schedule_item_id=s_id,
                patient_id=patient_id,
                patient_name=patient_name,
                medicine_name=med_name,
                slot_time=datetime.now().strftime("%I:%M %p"),  # Current slot
                date=today,
                call_status=call_result.get("status", "failed"),
                call_sid=call_result.get("sid"),
                whatsapp_status="not_triggered",  # Multilingual voice agent call only
                confirmed_via=None,
                confirmed_at=None
            )
            db.add(log)
        db.commit()


@app.post("/api/elevenlabs/voice-agent-call")
def trigger_elevenlabs_voice_agent_call(
    req: ElevenLabsCallRequest,
    background_tasks: BackgroundTasks
):
    """
    Triggers a Twilio IVR call playing ElevenLabs multilingual voice in a background task
    and logs the call immediately to the database.
    """
    background_tasks.add_task(
        _bg_elevenlabs_call,
        req.schedule_id,
        req.patient_id,
        req.patient_name,
        req.medicine_name,
        req.phone,
        req.voice_id,
        req.language
    )
    
    return {
        "status": "success",
        "message": f"ElevenLabs voice agent call queued for {req.patient_name} in {req.language}"
    }


# ─── PDF REPORT ───────────────────────────────────────────────────────────────

@app.get("/api/reports/pdf")
def get_pdf_report(
    patient_id: Optional[str] = "p1",
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    db: Session = Depends(get_db)
):
    patient = db.get(Patient, patient_id)
    if not patient:
        patient = Patient(id="p1", name="Mr. Rao", relation="Father", age=68,
                          initials="R", adherence=92, streak=12, status="all-taken")

    all_meds = db.exec(select(Medicine)).all()
    patient_meds = []
    for m in all_meds:
        try:
            p_ids = json.loads(m.patient_ids)
            if patient_id in p_ids:
                patient_meds.append({
                    "name": m.name,
                    "dosage": m.dosage,
                    "times": json.loads(m.times),
                    "condition": m.condition,
                    "remaining": m.remaining,
                    "total": m.total
                })
        except Exception:
            pass

    if not patient_meds:
        patient_meds = [{"name": "Amlodipine", "dosage": "5mg", "times": ["08:00 AM"],
                         "condition": "Hypertension", "remaining": 20, "total": 30}]

    all_missed = db.exec(select(MissedDose).where(MissedDose.patient == patient.name)).all()
    formatted_missed = [{"time": m.time, "medicine": m.medicine,
                          "escalated": m.escalated, "reason": m.reason} for m in all_missed]

    s_date = start_date or datetime.now().strftime("%Y-%m-01")
    e_date = end_date or datetime.now().strftime("%Y-%m-%d")

    pdf_filename = "/tmp/medicare-report.pdf"
    if not os.path.exists("/tmp"):
        pdf_filename = "medicare-report.pdf"

    PdfReportService.generate_adherence_report(
        filename=pdf_filename,
        patient_name=patient.name,
        relation=patient.relation,
        age=patient.age,
        adherence=patient.adherence,
        streak=patient.streak,
        start_date=s_date,
        end_date=e_date,
        medicines=patient_meds,
        missed_doses=formatted_missed
    )

    headers = {
        "Content-Disposition": f"attachment; filename=adherenceai-report-{patient.name.lower().replace(' ', '-')}.pdf"
    }
    return FileResponse(pdf_filename, media_type="application/pdf", headers=headers)


# ─── Scheduler Helper ─────────────────────────────────────────────────────────

def _refresh_scheduler():
    """Rebuilds scheduler jobs after new medicines/patients are added."""
    global _scheduler
    if _scheduler is None:
        return
    try:
        if _scheduler.running:
            _scheduler.shutdown(wait=False)
        _scheduler = _build_scheduler()
        if _scheduler:
            _scheduler.start()
    except Exception as e:
        import logging
        logging.getLogger("AdherenceAI-Services").warning(f"Scheduler refresh failed: {e}")
