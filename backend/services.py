import os
import json
import logging
import requests
from datetime import datetime, timedelta
from typing import Optional, List, Dict

try:
    import google.generativeai as genai
    _genai_available = True
except ImportError:
    _genai_available = False

try:
    from twilio.rest import Client as TwilioClient
    _twilio_available = True
except ImportError:
    _twilio_available = False

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("AdherenceAI-Services")

# Load credentials from environment
BREVO_API_KEY = os.getenv("BREVO_API_KEY", "")
BREVO_SENDER_EMAIL = os.getenv("BREVO_SENDER_EMAIL", "alerts@adherenceai.com")
BREVO_SENDER_NAME = os.getenv("BREVO_SENDER_NAME", "AdherenceAI Alert")

TWILIO_ACCOUNT_SID = os.getenv("TWILIO_ACCOUNT_SID", "")
TWILIO_AUTH_TOKEN = os.getenv("TWILIO_AUTH_TOKEN", "")
TWILIO_PHONE_NUMBER = os.getenv("TWILIO_PHONE_NUMBER", "")

# Public-facing base URL for Twilio IVR webhook callbacks
# Set this to your ngrok URL in development or your production domain
TWILIO_PUBLIC_BASE_URL = os.getenv("TWILIO_PUBLIC_BASE_URL", "").rstrip("/")

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")

# Configure Gemini if key is present
if GEMINI_API_KEY and _genai_available:
    genai.configure(api_key=GEMINI_API_KEY)


# ─── Notification Service ─────────────────────────────────────────────────────

class NotificationService:

    @staticmethod
    def send_email(to_email: str, to_name: str, subject: str, html_content: str) -> Dict:
        """Sends transactional email via Brevo API"""
        if not BREVO_API_KEY:
            logger.info(f"[SIMULATED EMAIL] To: {to_email} ({to_name}), Subject: {subject}")
            return {"status": "simulated", "message": "Email simulation success"}

        url = "https://api.brevo.com/v3/smtp/email"
        headers = {
            "accept": "application/json",
            "api-key": BREVO_API_KEY,
            "content-type": "application/json"
        }
        payload = {
            "sender": {"name": BREVO_SENDER_NAME, "email": BREVO_SENDER_EMAIL},
            "to": [{"email": to_email, "name": to_name}],
            "subject": subject,
            "htmlContent": html_content
        }
        try:
            response = requests.post(url, headers=headers, json=payload)
            if response.status_code in [200, 201, 202]:
                logger.info(f"Brevo email sent to {to_email}")
                return {"status": "success", "data": response.json()}
            else:
                logger.error(f"Brevo email failed: {response.text}")
                return {"status": "error", "error": response.text}
        except Exception as e:
            logger.error(f"Error sending Brevo email: {str(e)}")
            return {"status": "error", "error": str(e)}

    @staticmethod
    def send_sms(to_phone: str, message: str) -> Dict:
        """Sends transactional SMS via Brevo API"""
        if not BREVO_API_KEY:
            logger.info(f"[SIMULATED SMS] To: {to_phone}, Message: {message}")
            return {"status": "simulated", "message": "SMS simulation success"}

        url = "https://api.brevo.com/v3/transactionalSMS/sms"
        headers = {
            "accept": "application/json",
            "api-key": BREVO_API_KEY,
            "content-type": "application/json"
        }
        cleaned_phone = to_phone.replace(" ", "").replace("-", "")
        payload = {
            "sender": "AdherenceAI",
            "recipient": cleaned_phone,
            "content": message
        }
        try:
            response = requests.post(url, headers=headers, json=payload)
            if response.status_code in [200, 201, 202]:
                logger.info(f"Brevo SMS sent to {cleaned_phone}")
                return {"status": "success", "data": response.json()}
            else:
                logger.error(f"Brevo SMS failed: {response.text}")
                return {"status": "error", "error": response.text}
        except Exception as e:
            logger.error(f"Error sending Brevo SMS: {str(e)}")
            return {"status": "error", "error": str(e)}

    @staticmethod
    def send_whatsapp_reminder(
        to_phone: str,
        patient_name: str,
        slot_time: str,
        medicines: List[Dict]   # list of {name, dosage, condition}
    ) -> Dict:
        """
        Sends a structured WhatsApp/SMS dose reminder at each slot time.
        Format mirrors Twilio / Brevo WhatsApp template conventions.
        """
        # Determine greeting based on time
        hour_str = slot_time.split(":")[0]
        meridiem = slot_time.split(" ")[-1] if " " in slot_time else "AM"
        hour = int(hour_str)
        if meridiem == "AM" and hour < 12:
            greeting = "🌅 Good Morning"
        elif meridiem == "PM" and hour == 12:
            greeting = "☀️ Good Afternoon"
        elif meridiem == "PM" and hour < 6:
            greeting = "🌤 Good Afternoon"
        else:
            greeting = "🌙 Good Evening"

        # Build medicine list
        med_lines = "\n".join(
            [f"• {m['name']} {m['dosage']} — {m['condition']}" for m in medicines]
        )

        message = (
            f"{greeting}, {patient_name}!\n\n"
            f"📋 Your {slot_time} medicines:\n"
            f"{med_lines}\n\n"
            f"✅ Please take them now.\n"
            f"Reply YES once done, or open the AdherenceAI app to confirm.\n\n"
            f"— AdherenceAI Family Care 💊"
        )

        if not BREVO_API_KEY:
            logger.info(f"[SIMULATED WHATSAPP] To: {to_phone}\n{message}")
            return {"status": "simulated", "message": "WhatsApp simulation success"}

        # Try Brevo WhatsApp API first
        wa_url = "https://api.brevo.com/v3/whatsapp/sendMessage"
        headers = {
            "accept": "application/json",
            "api-key": BREVO_API_KEY,
            "content-type": "application/json"
        }
        cleaned_phone = to_phone.replace(" ", "").replace("-", "").replace("+", "")
        sender_number = os.getenv("BREVO_WHATSAPP_NUMBER", "")

        if sender_number:
            payload = {
                "senderNumber": sender_number,
                "recipient": cleaned_phone,
                "text": message
            }
            try:
                response = requests.post(wa_url, headers=headers, json=payload)
                if response.status_code in [200, 201, 202]:
                    logger.info(f"Brevo WhatsApp sent to {cleaned_phone}")
                    return {"status": "success", "data": response.json()}
            except Exception:
                pass

        # Fallback: send as SMS
        logger.info("Falling back to SMS for WhatsApp delivery")
        return NotificationService.send_sms(to_phone, message)

    @staticmethod
    def send_whatsapp(to_phone: str, message: str) -> Dict:
        """Generic WhatsApp/SMS send used for escalations"""
        if not BREVO_API_KEY:
            logger.info(f"[SIMULATED WHATSAPP] To: {to_phone}, Text: {message}")
            return {"status": "simulated", "message": "WhatsApp simulation success"}
        return NotificationService.send_sms(to_phone, message)


# ─── Voice Call Service (Twilio IVR) ─────────────────────────────────────────

class VoiceCallService:

    @staticmethod
    def _build_twiml_gather(
        patient_name: str,
        medicine_name: str,
        schedule_id: str,
        patient_id: str,
        language: str = "english",
        remaining_ids: Optional[str] = None,
        remaining_meds: Optional[str] = None
    ) -> str:
        """
        Builds TwiML with <Gather> verb for IVR keypress confirmation.
        Following the Twilio API pattern:
          - Reads medicine name to patient
          - Waits for keypress: 1 = taken, 2 = missed
          - POSTs digit to our webhook endpoint
        """
        callback_url = (
            f"{TWILIO_PUBLIC_BASE_URL}/api/twilio/ivr-response"
            f"?schedule_id={schedule_id}&patient_id={patient_id}"
            f"&lang={language}"
        ) if TWILIO_PUBLIC_BASE_URL else None

        if callback_url:
            if remaining_ids:
                callback_url += f"&remaining_ids={remaining_ids}"
            if remaining_meds:
                callback_url += f"&remaining_meds={remaining_meds}"

        # ── Language → (native_script_prompt, lang_tag, voice_name) ──────────
        # IMPORTANT: Polly.Aditi only supports hi-IN / en-IN.
        # Telugu/Tamil/Kannada/Bengali/Marathi/Gujarati need Google TTS voices.
        prompts = {
            "hindi": (
                f"नमस्ते {patient_name}। यह AdherenceAI से दवाई का अनुस्मारक है। क्या आपने अपनी दवाई {medicine_name} ली है? अगर हाँ, तो 1 दबाइए। अगर नहीं, तो 2 दबाइए।",
                "hi-IN", "Polly.Aditi"
            ),
            "telugu": (
                f"నమస్కారం {patient_name}. ఇది AdherenceAI నుండి మీ మందుల రిమైండర్. మీరు మీ మందు {medicine_name} వేసుకున్నారా? అవును అయితే 1 నొక్కండి. లేదు అయితే 2 నొక్కండి.",
                "te-IN", "Google.te-IN-Standard-B"
            ),
            "tamil": (
                f"வணக்கம் {patient_name}. இது AdherenceAI இலிருந்து மருந்து நினைவூட்டல். நீங்கள் உங்கள் மருந்தான {medicine_name} சாப்பிட்டீர்களா? ஆம் என்றால் 1 அழுத்தவும். இல்லை என்றால் 2 அழுத்தவும்.",
                "ta-IN", "Google.ta-IN-Standard-C"
            ),
            "kannada": (
                f"ನಮಸ್ಕಾರ {patient_name}. ಇದು AdherenceAI ನಿಂದ ನಿಮ್ಮ ಔಷಧ ರಿಮೈಂಡರ್. ನೀವು ನಿಮ್ಮ ಔಷಧ {medicine_name} ತೆಗೆದುಕೊಂಡಿದ್ದೀರಾ? ಹೌದು ಎಂದಾದರೆ 1 ಒತ್ತಿ. ಇಲ್ಲ ಎಂದಾದರೆ 2 ಒತ್ತಿ.",
                "kn-IN", "Google.kn-IN-Standard-C"
            ),
            "bengali": (
                f"নমস্কার {patient_name}। এটি AdherenceAI থেকে আপনার ওষুধের রিমাইন্ডার। আপনি কি আপনার ওষুধ {medicine_name} খেয়েছেন? হ্যাঁ হলে 1 টিপুন। না হলে 2 টিপুন।",
                "bn-IN", "Google.bn-IN-Standard-A"
            ),
            "marathi": (
                f"नमस्कार {patient_name}। हे AdherenceAI कडून तुमच्या औषधाचे स्मरणपत्र आहे. तुम्ही तुमचे औषध {medicine_name} घेतले आहे का? होय असल्यास 1 दाबा. नसल्यास 2 दाबा.",
                "mr-IN", "Google.mr-IN-Standard-C"
            ),
            "gujarati": (
                f"નમસ્તે {patient_name}. આ AdherenceAI તરફથી તમારી દવાની રીમાઇન્ડર છે. શું તમે તમારી દવા {medicine_name} લીધી છે? જો હા, તો 1 દબાવો. જો ના, તો 2 દબાવો.",
                "gu-IN", "Google.gu-IN-Standard-C"
            ),
            "english": (
                f"Hello {patient_name}. This is AdherenceAI. Have you taken your medicine {medicine_name}? Press 1 if you have taken it. Press 2 if you have not.",
                "en-IN", "Polly.Kajal"
            )
        }

        lang_code = language.lower() if language else "english"
        selected_prompt, lang_tag, voice_name = prompts.get(lang_code, prompts["english"])

        # Construct the Say verb with ONLY the correct native voice — no mixed-language fallback
        # (mixing voices from different engines causes Twilio errors)
        say_block = f'<Say voice="{voice_name}" language="{lang_tag}">{selected_prompt}</Say>'

        if callback_url:
            twiml = f"""<?xml version="1.0" encoding="UTF-8"?>
<Response>
    <Gather numDigits="1" action="{callback_url.replace('&', '&amp;')}" method="POST" timeout="10">
        {say_block}
    </Gather>
    <Say voice="Polly.Kajal" language="en-IN">We did not receive your response. Please open the AdherenceAI app to confirm. Goodbye.</Say>
</Response>"""
        else:
            twiml = f"""<?xml version="1.0" encoding="UTF-8"?>
<Response>
    {say_block}
    <Say voice="Polly.Kajal" language="en-IN">Please open the AdherenceAI app to confirm your dose. Thank you.</Say>
</Response>"""

        return twiml

    @staticmethod
    def make_voice_call(
        to_phone: str,
        patient_name: str,
        medicine_name: Optional[str] = None,
        schedule_id: Optional[str] = None,
        patient_id: Optional[str] = None,
        remaining_ids: Optional[str] = None,
        remaining_meds: Optional[str] = None,
        language: Optional[str] = None
    ) -> Dict:
        """
        Initiates a Twilio IVR voice call following the official Twilio Python SDK pattern.
        """
        meds = [m.strip() for m in medicine_name.split(",") if m.strip()] if medicine_name else []
        if len(meds) > 1 and not remaining_meds:
            med = meds[0]
            remaining_meds = ",".join(meds[1:])
        else:
            med = medicine_name or "scheduled medicine"

        s_id = schedule_id or "unknown"
        p_id = patient_id or "unknown"

        # Look up contact's language from DB (if not explicitly passed)
        if not language:
            language = "english"
            try:
                from sqlmodel import Session, select
                from database import engine, Contact
                with Session(engine) as session:
                    clean_to = to_phone.replace(" ", "").replace("-", "").replace("+", "")
                    contacts = session.exec(select(Contact)).all()
                    for c in contacts:
                        clean_c = c.phone.replace(" ", "").replace("-", "").replace("+", "")
                        if clean_to == clean_c:
                            language = c.language or "english"
                            break
            except Exception as e:
                logger.error(f"Error looking up contact language: {e}")

        # Embed language in callback URL so the IVR webhook knows which language to use
        if TWILIO_PUBLIC_BASE_URL and remaining_ids is not None:
            # remaining_ids may already be included — handled inside _build_twiml_gather
            pass

        # Build IVR TwiML for selected language
        twiml_content = VoiceCallService._build_twiml_gather(
            patient_name=patient_name,
            medicine_name=med,
            schedule_id=s_id,
            patient_id=p_id,
            language=language,
            remaining_ids=remaining_ids,
            remaining_meds=remaining_meds
        )
        # ── Simulation mode (no Twilio credentials) ──────────────────────────
        is_simulated = (
            not TWILIO_ACCOUNT_SID 
            or TWILIO_ACCOUNT_SID.startswith("YOUR_")
            or not TWILIO_AUTH_TOKEN
            or TWILIO_AUTH_TOKEN.startswith("YOUR_")
            or "XXXX" in TWILIO_PHONE_NUMBER
        )

        if is_simulated:
            logger.info(
                f"[SIMULATED VOICE CALL] → {to_phone} | Patient: {patient_name} | "
                f"Medicine: {med} | ScheduleID: {s_id}"
            )
            logger.info(f"[TwiML Preview]:\n{twiml_content}")
            return {
                "status": "simulated",
                "sid": f"SIM_{s_id}_{p_id}",
                "message": f"Voice call simulated for {patient_name} re: {med}",
                "twiml": twiml_content
            }

        if not _twilio_available:
            logger.warning("Twilio package not installed. Voice call simulated.")
            return {"status": "simulated", "message": "Twilio not installed — call simulated"}

        # ── Real Twilio API call ──────────────────────────────────────────────
        # Pattern: client.calls.create(twiml=..., to=..., from_=...)
        cleaned_phone = to_phone.replace(" ", "").replace("-", "")
        try:
            client = TwilioClient(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)

            call = client.calls.create(
                twiml=twiml_content,
                to=cleaned_phone,
                from_=TWILIO_PHONE_NUMBER,
            )

            logger.info(
                f"Twilio call created | SID: {call.sid} | To: {cleaned_phone} | "
                f"Patient: {patient_name} | Medicine: {med}"
            )
            return {
                "status": "success",
                "sid": call.sid,
                "to": cleaned_phone,
                "from": TWILIO_PHONE_NUMBER
            }
        except Exception as e:
            logger.error(f"Twilio call failed for {cleaned_phone}: {str(e)}")
            return {"status": "error", "error": str(e)}

    @staticmethod
    def handle_ivr_response(
        digits: str,
        language: str = "english",
        next_item_name: Optional[str] = None,
        next_callback_url: Optional[str] = None
    ) -> str:
        """
        Generates TwiML response after patient presses a key.
        Called by our /api/twilio/ivr-response webhook.
        Returns TwiML string to be served back to Twilio.
        """
        lang_code = language.lower() if language else "english"
        
        # ── Confirmations in native scripts with CORRECT voices per language ──
        # Polly.Aditi = hi-IN ONLY. Other Indian languages need Google TTS.
        confirmations = {
            "hindi": {
                "taken": "शुक्रिया! दवाई confirmed है। स्वस्थ रहिए।",
                "missed": "ठीक है। हम परिवार को सूचित करेंगे।",
                "lang_tag": "hi-IN",
                "voice": "Polly.Aditi"
            },
            "telugu": {
                "taken": "ధన్యవాదాలు! మందు నిర్ధారించబడింది. ఆరోగ్యంగా ఉండండి.",
                "missed": "సరే. మేము కుటుంబానికి తెలియజేస్తాము.",
                "lang_tag": "te-IN",
                "voice": "Google.te-IN-Standard-B"
            },
            "tamil": {
                "taken": "நன்றி! மருந்து உறுதிப்படுத்தப்பட்டது. ஆரோக்கியமாக இருங்கள்.",
                "missed": "சரி. குடும்பத்தினருக்கு தெரிவிக்கிறோம்.",
                "lang_tag": "ta-IN",
                "voice": "Google.ta-IN-Standard-C"
            },
            "kannada": {
                "taken": "ಧನ್ಯವಾದಗಳು! ಔಷಧ ದೃಢಪಡಿಸಲಾಗಿದೆ. ಆರೋಗ್ಯವಾಗಿರಿ.",
                "missed": "ಸರಿ. ನಾವು ಕುಟುಂಬಕ್ಕೆ ತಿಳಿಸುತ್ತೇವೆ.",
                "lang_tag": "kn-IN",
                "voice": "Google.kn-IN-Standard-C"
            },
            "bengali": {
                "taken": "ধন্যবাদ! ওষুধ নিশ্চিত হয়েছে। সুস্থ থাকুন।",
                "missed": "ঠিক আছে। আমরা পরিবারকে জানাব।",
                "lang_tag": "bn-IN",
                "voice": "Google.bn-IN-Standard-A"
            },
            "marathi": {
                "taken": "धन्यवाद! औषध confirmed आहे. स्वस्थ राहा.",
                "missed": "ठीक आहे. आम्ही कुटुंबाला कळवू.",
                "lang_tag": "mr-IN",
                "voice": "Google.mr-IN-Standard-C"
            },
            "gujarati": {
                "taken": "આભાર! દવા confirmed છે. સ્વસ્થ રહો.",
                "missed": "ઠીક છે. અમે પરિવારને જણાવીશું.",
                "lang_tag": "gu-IN",
                "voice": "Google.gu-IN-Standard-C"
            },
            "english": {
                "taken": "Thank you! Dose confirmed. Stay healthy.",
                "missed": "Understood. We will notify your family.",
                "lang_tag": "en-IN",
                "voice": "Polly.Kajal"
            }
        }
        
        conf = confirmations.get(lang_code, confirmations["english"])
        conf_msg = conf["taken"] if digits == "1" else conf["missed"]
        conf_voice = conf["voice"]
        conf_lang = conf["lang_tag"]

        if next_item_name and next_callback_url:
            # We have another medicine to confirm — build next Gather prompt
            next_prompts = {
                "hindi": (
                    f"क्या आपने अपनी अगली दवाई {next_item_name} ली है? अगर हाँ, तो 1 दबाइए। अगर नहीं, तो 2 दबाइए।",
                    "hi-IN", "Polly.Aditi"
                ),
                "telugu": (
                    f"మీరు మీ తదుపరి మందు {next_item_name} వేసుకున్నారా? అవును అయితే 1 నొక్కండి. లేదు అయితే 2 నొక్కండి.",
                    "te-IN", "Google.te-IN-Standard-B"
                ),
                "tamil": (
                    f"நீங்கள் உங்கள் அடுத்த மருந்தான {next_item_name} சாப்பிட்டீர்களா? ஆம் என்றால் 1 அழுத்தவும். இல்லை என்றால் 2 அழுத்தவும்.",
                    "ta-IN", "Google.ta-IN-Standard-C"
                ),
                "kannada": (
                    f"ನೀವು ನಿಮ್ಮ ಮುಂದಿನ ಔಷಧ {next_item_name} ತೆಗೆದುಕೊಂಡಿದ್ದೀರಾ? ಹೌದು ಎಂದಾದರೆ 1 ಒತ್ತಿ. ಇಲ್ಲ ಎಂದಾದರೆ 2 ಒತ್ತಿ.",
                    "kn-IN", "Google.kn-IN-Standard-C"
                ),
                "bengali": (
                    f"আপনি কি আপনার পরবর্তী ওষুধ {next_item_name} খেয়েছেন? হ্যাঁ হলে 1 টিপুন। না হলে 2 টিপুন।",
                    "bn-IN", "Google.bn-IN-Standard-A"
                ),
                "marathi": (
                    f"तुम्ही तुमचे पुढील औषध {next_item_name} घेतले आहे का? होय असल्यास 1 दाबा. नसल्यास 2 दाबा.",
                    "mr-IN", "Google.mr-IN-Standard-C"
                ),
                "gujarati": (
                    f"શું તમે તમારી આગળની દવા {next_item_name} લીધી છે? જો હા, તો 1 દબાવો. જો ના, તો 2 દબાવો.",
                    "gu-IN", "Google.gu-IN-Standard-C"
                ),
                "english": (
                    f"Have you taken your next medicine {next_item_name}? Press 1 if yes. Press 2 if no.",
                    "en-IN", "Polly.Kajal"
                )
            }
            next_prompt, next_lang_tag, next_voice_name = next_prompts.get(lang_code, next_prompts["english"])
            say_block = f'<Say voice="{next_voice_name}" language="{next_lang_tag}">{next_prompt}</Say>'

            return f"""<?xml version="1.0" encoding="UTF-8"?>
<Response>
    <Say voice="{conf_voice}" language="{conf_lang}">{conf_msg}</Say>
    <Pause length="1"/>
    <Gather numDigits="1" action="{next_callback_url.replace('&', '&amp;')}" method="POST" timeout="10">
        {say_block}
    </Gather>
    <Say voice="Polly.Kajal" language="en-IN">We did not receive your response. Please open the AdherenceAI app to confirm. Goodbye.</Say>
</Response>"""
        else:
            # All medicines confirmed — say goodbye in native language
            goodbyes = {
                "hindi": ("शुक्रिया! आपकी सभी दवाइयां confirmed हैं। स्वस्थ रहिए।", "hi-IN", "Polly.Aditi"),
                "telugu": ("ధన్యవాదాలు! మీ అన్ని మందులు నిర్ధారించబడ్డాయి. ఆరోగ్యంగా ఉండండి.", "te-IN", "Google.te-IN-Standard-B"),
                "tamil": ("நன்றி! உங்கள் அனைத்து மருந்துகளும் உறுதிப்படுத்தப்பட்டன. ஆரோக்கியமாக இருங்கள்.", "ta-IN", "Google.ta-IN-Standard-C"),
                "kannada": ("ಧನ್ಯವಾದಗಳು! ನಿಮ್ಮ ಎಲ್ಲ ಔಷಧಗಳು ದೃಢಪಡಿಸಲಾಗಿದೆ. ಆರೋಗ್ಯವಾಗಿರಿ.", "kn-IN", "Google.kn-IN-Standard-C"),
                "bengali": ("ধন্যবাদ! আপনার সমস্ত ওষুধ নিশ্চিত হয়েছে। সুস্থ থাকুন।", "bn-IN", "Google.bn-IN-Standard-A"),
                "marathi": ("धन्यवाद! तुमची सर्व औषधे confirmed आहेत. स्वस्थ राहा.", "mr-IN", "Google.mr-IN-Standard-C"),
                "gujarati": ("આભાર! તમારી બધી દવાઓ confirmed છે. સ્વસ્થ રહો.", "gu-IN", "Google.gu-IN-Standard-C"),
                "english": ("Thank you! All your medicines have been confirmed. Stay healthy!", "en-IN", "Polly.Kajal"),
            }
            goodbye_msg, goodbye_lang, goodbye_voice = goodbyes.get(lang_code, goodbyes["english"])

            return f"""<?xml version="1.0" encoding="UTF-8"?>
<Response>
    <Say voice="{conf_voice}" language="{conf_lang}">{conf_msg}</Say>
    <Pause length="1"/>
    <Say voice="{goodbye_voice}" language="{goodbye_lang}">{goodbye_msg}</Say>
    <Hangup/>
</Response>"""


# ─── ElevenLabs Multilingual TTS Service ──────────────────────────────────────

class ElevenLabsService:

    @staticmethod
    def generate_tts(text: str, voice_id: str, language: str) -> Dict:
        """
        Generates TTS audio using ElevenLabs API and saves it to static/audio folder.
        If key is missing or API fails, returns a silent/beep placeholder audio.
        """
        import hashlib
        
        # Create unique filename based on text, voice, and language
        text_hash = hashlib.md5(f"{text}_{voice_id}_{language}".encode("utf-8")).hexdigest()
        filename = f"tts_{text_hash}.mp3"
        static_dir = "static/audio"
        os.makedirs(static_dir, exist_ok=True)
        filepath = os.path.join(static_dir, filename)
        
        relative_url = f"/static/audio/{filename}"
        
        # 1. Check if file already exists (caching)
        if os.path.exists(filepath):
            logger.info(f"Using cached ElevenLabs audio: {filename}")
            return {"status": "cached", "audio_url": relative_url, "filepath": filepath}
            
        # Load ElevenLabs API key
        eleven_api_key = os.getenv("ELEVENLABS_API_KEY", "")
        is_simulated = not eleven_api_key or eleven_api_key.startswith("YOUR_") or "mock" in eleven_api_key.lower()
        
        if is_simulated:
            logger.info(f"[SIMULATED ELEVENLABS TTS] Text: {text} | Voice: {voice_id} | Language: {language}")
            # Write tiny 1-second silence MP3 bytes
            silent_mp3 = b'\xff\xf3\x44\xc4\x00\x00\x00\x03\x48\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00'
            try:
                with open(filepath, "wb") as f:
                    f.write(silent_mp3)
            except Exception as e:
                logger.error(f"Failed to write simulated MP3: {e}")
            return {"status": "simulated", "audio_url": relative_url, "filepath": filepath}
            
        # 2. Real ElevenLabs API Request
        url = f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}"
        headers = {
            "xi-api-key": eleven_api_key,
            "content-type": "application/json"
        }
        payload = {
            "text": text,
            "model_id": "eleven_multilingual_v2",
            "voice_settings": {
                "stability": 0.5,
                "similarity_boost": 0.75
            }
        }
        
        try:
            response = requests.post(url, json=payload, headers=headers, timeout=15)
            if response.status_code == 200:
                with open(filepath, "wb") as f:
                    f.write(response.content)
                logger.info(f"Successfully generated ElevenLabs TTS: {filename}")
                return {"status": "success", "audio_url": relative_url, "filepath": filepath}
            else:
                logger.error(f"ElevenLabs API failed with status {response.status_code}: {response.text}")
                # Fallback to simulation
                silent_mp3 = b'\xff\xf3\x44\xc4\x00\x00\x00\x03\x48\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00'
                with open(filepath, "wb") as f:
                    f.write(silent_mp3)
                return {"status": "api_failed_fallback", "audio_url": relative_url, "filepath": filepath}
        except Exception as e:
            logger.error(f"Error calling ElevenLabs API: {str(e)}")
            # Fallback to simulation
            silent_mp3 = b'\xff\xf3\x44\xc4\x00\x00\x00\x03\x48\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00'
            try:
                with open(filepath, "wb") as f:
                    f.write(silent_mp3)
            except Exception:
                pass
            return {"status": "api_error_fallback", "audio_url": relative_url, "filepath": filepath}

    @staticmethod
    def make_voice_agent_call(
        schedule_id: str,
        patient_id: str,
        patient_name: str,
        medicine_name: str,
        phone: str,
        voice_id: str,
        language: str
    ) -> Dict:
        """
        Triggers a Twilio IVR call that plays ElevenLabs generated multilingual audio
        and prompts the patient to confirm whether they've taken their medicine.
        """
        prompts = {
            "hindi": f"नमस्ते {patient_name}। यह एडहेरेंस एआई से रिमाइंडर है। क्या आपने अपनी दवाई {medicine_name} ली है? अगर हाँ, तो १ दबाइए। अगर नहीं, तो २ दबाइए।",
            "tamil": f"வணக்கம் {patient_name}. இது அதியரென்ஸ் ஏஐ நினைவூட்டல். நீங்கள் உங்கள் மருந்தான {medicine_name}-ஐ உட்கொண்டீர்களா? ஆம் எனில், 1-ஐ அழுத்தவும். இல்லை எனில், 2-ஐ அழுத்தவும்.",
            "telugu": f"నమస్కారం {patient_name}. ఇది అడ్హెరన్స్ ఏఐ నుండి రిమైండర్. మీరు మీ మందు {medicine_name} వేసుకున్నారా? అవును అయితే, 1 నొక్కండి. లేదు అయితే, 2 నొక్కండి.",
            "kannada": f"ನಮಸ್ಕಾರ {patient_name}. ಇದು ಅಡ್ಹೆರೆನ್ಸ್ ಏಐ ನಿಂದ ರಿಮೈಂಡರ್. ನೀವು ನಿಮ್ಮ ಔಷಧ {medicine_name} ತೆಗೆದುಕೊಂಡಿದ್ದೀರಾ? ಹೌದು ಎಂದಾದರೆ, 1 ಒತ್ತಿ. ಇಲ್ಲ ಎಂದಾದರೆ, 2 ಒತ್ತಿ.",
            "bengali": f"নমস্কার {patient_name}। এটি অ্যাডহেরেন্স এআই থেকে রিমাইন্ডার। আপনি কি আপনার ওষুধ {medicine_name} খেয়েছেন? হ্যাঁ হলে, ১ টিপুন। না হলে, ২ টিপুন।",
            "marathi": f"नमस्कार {patient_name}। हे ॲडहेरन्स एआय कडून स्मरणपत्र आहे. तुम्ही तुमचे औषध {medicine_name} घेतले आहे का? होय असल्यास, १ दाबा। नसल्यास, २ दाबा।",
            "gujarati": f"નમસ્તે {patient_name}. આ એડહેરેન્સ એઆઈ તરફથી રીમાઇન્ડર છે. શું તમે તમારી દવા {medicine_name} લીધી છે? જો હા, તો ૧ દબાવો. જો ના, તો ૨ દબાવો.",
            "english": f"Hello {patient_name}. This is AdherenceAI. Have you taken your medicine {medicine_name}? Press 1 if you have taken it. Press 2 if you have not."
        }
        
        prompt_text = prompts.get(language.lower(), prompts["english"])
        
        # Generate ElevenLabs audio file
        tts_result = ElevenLabsService.generate_tts(prompt_text, voice_id, language)
        audio_url = tts_result.get("audio_url", "")
        
        # Build TwiML
        callback_url = (
            f"{TWILIO_PUBLIC_BASE_URL}/api/twilio/ivr-response"
            f"?schedule_id={schedule_id}&patient_id={patient_id}"
        ) if TWILIO_PUBLIC_BASE_URL else None
        
        absolute_audio_url = f"{TWILIO_PUBLIC_BASE_URL}{audio_url}" if TWILIO_PUBLIC_BASE_URL and audio_url else None
        
        if absolute_audio_url:
            play_or_say = f"<Play>{absolute_audio_url}</Play>"
        else:
            # Local fallback to Polly TTS
            if language.lower() == "hindi":
                play_or_say = f'<Say voice="Polly.Aditi" language="hi-IN">{prompt_text}</Say>'
            elif language.lower() in ["tamil", "telugu", "kannada", "bengali", "marathi", "gujarati"]:
                play_or_say = f'<Say voice="Polly.Aditi" language="hi-IN">{prompt_text}</Say>'
            else:
                play_or_say = f'<Say voice="Polly.Kajal" language="en-IN">{prompt_text}</Say>'
                
        if callback_url:
            twiml = f"""<?xml version="1.0" encoding="UTF-8"?>
<Response>
    <Gather numDigits="1" action="{callback_url.replace('&', '&amp;')}" method="POST" timeout="10">
        {play_or_say}
    </Gather>
    <Say voice="Polly.Kajal" language="en-IN">We did not receive your response. Please open the AdherenceAI app to confirm. Goodbye.</Say>
</Response>"""
        else:
            twiml = f"""<?xml version="1.0" encoding="UTF-8"?>
<Response>
    {play_or_say}
    <Say voice="Polly.Kajal" language="en-IN">Please open the AdherenceAI app to confirm your dose. Thank you.</Say>
</Response>"""

        # ── Simulation mode (no Twilio credentials) ──────────────────────────
        is_simulated = (
            not TWILIO_ACCOUNT_SID 
            or TWILIO_ACCOUNT_SID.startswith("YOUR_")
            or not TWILIO_AUTH_TOKEN
            or TWILIO_AUTH_TOKEN.startswith("YOUR_")
            or "XXXX" in TWILIO_PHONE_NUMBER
        )

        if is_simulated:
            logger.info(
                f"[SIMULATED VOICE AGENT CALL] → {phone} | Patient: {patient_name} | "
                f"Medicine: {medicine_name} | Language: {language} | Voice: {voice_id}"
            )
            logger.info(f"[TwiML Preview]:\n{twiml}")
            return {
                "status": "simulated",
                "sid": f"SIM_EL_{schedule_id}",
                "message": f"ElevenLabs voice agent call simulated in {language}",
                "twiml": twiml
            }

        if not _twilio_available:
            logger.warning("Twilio package not installed. Voice agent call simulated.")
            return {"status": "simulated", "message": "Twilio not installed — call simulated"}

        # ── Real Twilio Call with ElevenLabs TwiML ────────────────────────────
        cleaned_phone = phone.replace(" ", "").replace("-", "")
        try:
            client = TwilioClient(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)
            call = client.calls.create(
                twiml=twiml,
                to=cleaned_phone,
                from_=TWILIO_PHONE_NUMBER,
            )
            logger.info(
                f"ElevenLabs voice agent call created | SID: {call.sid} | To: {cleaned_phone} | "
                f"Language: {language} | Voice: {voice_id}"
            )
            return {
                "status": "success",
                "sid": call.sid,
                "to": cleaned_phone,
                "from": TWILIO_PHONE_NUMBER
            }
        except Exception as e:
            logger.error(f"ElevenLabs Twilio call failed for {cleaned_phone}: {str(e)}")
            return {"status": "error", "error": str(e)}


# ─── Gemini Prescription Parser ───────────────────────────────────────────────

class GeminiParserService:

    @staticmethod
    def scan_prescription(image_bytes: bytes, mime_type: str) -> List[Dict]:
        """Parses a prescription image using Gemini Vision, returns structured JSON of medicines"""

        prompt = """
        You are a highly professional medical transcription AI.
        Analyze this doctor's handwritten or printed prescription image.
        Extract all listed medicines and convert them into a structured JSON array.
        Each medicine object in the array MUST contain:
        - "name": (string, name of the medicine, capitalized)
        - "dosage": (string, e.g., "500mg", "1 Tablet", "1 Capsule", "5ml")
        - "condition": (string, condition treated, e.g., "Diabetes", "Hypertension", "Cough")
        - "times": (array of strings, e.g. ["08:00 AM"], ["08:00 AM", "08:00 PM"])
        - "remaining": (integer, default to 30)
        - "total": (integer, default to 30)

        Provide ONLY the raw JSON block without markdown formatting or conversational text.
        """

        if not GEMINI_API_KEY:
            logger.info("Gemini API key missing. Returning mocked parse results.")
            return [
                {"name": "Pantoprazole", "dosage": "40mg", "condition": "Acidity", "times": ["08:00 AM"], "remaining": 15, "total": 15},
                {"name": "Paracetamol", "dosage": "650mg", "condition": "Fever", "times": ["08:00 AM", "08:00 PM"], "remaining": 20, "total": 20}
            ]

        if not _genai_available:
            logger.warning("google-generativeai not installed. Returning mock data.")
            return [
                {"name": "Pantoprazole", "dosage": "40mg", "condition": "Acidity", "times": ["08:00 AM"], "remaining": 15, "total": 15},
                {"name": "Paracetamol", "dosage": "650mg", "condition": "Fever", "times": ["08:00 AM", "08:00 PM"], "remaining": 20, "total": 20}
            ]

        try:
            model = genai.GenerativeModel("gemini-1.5-flash")
            image_part = {"mime_type": mime_type, "data": image_bytes}
            response = model.generate_content([prompt, image_part])

            cleaned_text = response.text.strip()
            if cleaned_text.startswith("```"):
                lines = cleaned_text.splitlines()
                cleaned_text = "\n".join(lines[1:-1])
                if cleaned_text.startswith("json"):
                    cleaned_text = cleaned_text[4:].strip()

            return json.loads(cleaned_text)
        except Exception as e:
            logger.error(f"Gemini parsing failed: {str(e)}")
            return [
                {"name": "Amoxicillin", "dosage": "250mg", "condition": "Bacterial Infection",
                 "times": ["08:00 AM", "02:00 PM", "08:00 PM"], "remaining": 10, "total": 10}
            ]


# ─── PDF Report Service ────────────────────────────────────────────────────────

class PdfReportService:

    @staticmethod
    def generate_adherence_report(
        filename: str,
        patient_name: str,
        relation: str,
        age: int,
        adherence: float,
        streak: int,
        start_date: str,
        end_date: str,
        medicines: List[Dict],
        missed_doses: List[Dict]
    ):
        """Generates a beautifully styled medical adherence report in PDF format"""
        from reportlab.lib.pagesizes import letter
        from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
        from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
        from reportlab.lib import colors

        doc = SimpleDocTemplate(
            filename,
            pagesize=letter,
            rightMargin=40,
            leftMargin=40,
            topMargin=40,
            bottomMargin=40
        )

        styles = getSampleStyleSheet()
        story = []

        title_style = ParagraphStyle(
            "ReportTitle", parent=styles["Title"],
            fontSize=22, leading=26,
            textColor=colors.HexColor("#4F46E5"),
            alignment=0, spaceAfter=15
        )
        h2_style = ParagraphStyle(
            "SectionHeader", parent=styles["Heading2"],
            fontSize=14, leading=18,
            textColor=colors.HexColor("#1E293B"),
            spaceBefore=15, spaceAfter=10
        )
        body_style = ParagraphStyle(
            "ReportBody", parent=styles["BodyText"],
            fontSize=10, leading=14,
            textColor=colors.HexColor("#334155")
        )
        bold_body_style = ParagraphStyle(
            "ReportBodyBold", parent=body_style,
            fontName="Helvetica-Bold"
        )
        meta_label_style = ParagraphStyle(
            "MetaLabel", parent=body_style,
            fontName="Helvetica-Bold",
            textColor=colors.HexColor("#475569")
        )

        # Header
        story.append(Paragraph("AdherenceAI Care Report", title_style))
        story.append(Paragraph("Family Health Companion & Medication Adherence Dashboard", body_style))
        story.append(Spacer(1, 15))

        # Patient Meta
        meta_data = [
            [Paragraph("Patient Name:", meta_label_style), Paragraph(patient_name, body_style),
             Paragraph("Adherence Score:", meta_label_style), Paragraph(f"{adherence}%", bold_body_style)],
            [Paragraph("Relationship:", meta_label_style), Paragraph(relation, body_style),
             Paragraph("Current Streak:", meta_label_style), Paragraph(f"{streak} days", body_style)],
            [Paragraph("Age:", meta_label_style), Paragraph(f"{age} years old", body_style),
             Paragraph("Date Range:", meta_label_style), Paragraph(f"{start_date} to {end_date}", body_style)]
        ]
        meta_table = Table(meta_data, colWidths=[100, 160, 110, 160])
        meta_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#F8FAFC")),
            ('PADDING', (0, 0), (-1, -1), 8),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('LINEBELOW', (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
            ('BOX', (0, 0), (-1, -1), 1, colors.HexColor("#CBD5E1")),
        ]))
        story.append(meta_table)
        story.append(Spacer(1, 20))

        # Medicines
        story.append(Paragraph("Active Prescriptions", h2_style))
        meds_data = [[
            Paragraph("Medicine Name", meta_label_style),
            Paragraph("Dosage", meta_label_style),
            Paragraph("Schedule Times", meta_label_style),
            Paragraph("Condition", meta_label_style),
            Paragraph("Stock", meta_label_style)
        ]]
        for med in medicines:
            meds_data.append([
                Paragraph(med["name"], bold_body_style),
                Paragraph(med["dosage"], body_style),
                Paragraph(", ".join(med["times"]), body_style),
                Paragraph(med["condition"], body_style),
                Paragraph(f"{med['remaining']}/{med['total']}", body_style)
            ])
        meds_table = Table(meds_data, colWidths=[130, 80, 140, 110, 70])
        meds_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#EEF2FF")),
            ('PADDING', (0, 0), (-1, -1), 6),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('LINEBELOW', (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
            ('BOX', (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
        ]))
        story.append(meds_table)
        story.append(Spacer(1, 20))

        # Missed Doses
        story.append(Paragraph("Missed Doses & Care Escalations", h2_style))
        if not missed_doses:
            story.append(Paragraph("No missed doses recorded in the selected period. Excellent job!", body_style))
        else:
            missed_data = [[
                Paragraph("Time", meta_label_style),
                Paragraph("Medicine", meta_label_style),
                Paragraph("Escalated", meta_label_style),
                Paragraph("Reason / Note", meta_label_style)
            ]]
            for md in missed_doses:
                missed_data.append([
                    Paragraph(md["time"], body_style),
                    Paragraph(md["medicine"], bold_body_style),
                    Paragraph("Yes" if md["escalated"] else "No", body_style),
                    Paragraph(md["reason"], body_style)
                ])
            missed_table = Table(missed_data, colWidths=[130, 130, 110, 160])
            missed_table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#FEF2F2")),
                ('PADDING', (0, 0), (-1, -1), 6),
                ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
                ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
                ('LINEBELOW', (0, 0), (-1, -1), 0.5, colors.HexColor("#E2E8F0")),
                ('BOX', (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
            ]))
            story.append(missed_table)

        story.append(Spacer(1, 30))
        story.append(Paragraph(
            "Generated by AdherenceAI Family Portal. This is a computer generated document.",
            ParagraphStyle("Footer", parent=body_style, fontSize=8,
                           textColor=colors.HexColor("#94A3B8"), alignment=1)
        ))
        doc.build(story)
