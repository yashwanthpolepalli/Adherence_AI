# 🏗️ System Architecture

```text
                               +----------------------+
                               |    Mobile App        |
                               | (React Native Expo)  |
                               +----------+-----------+
                                          |
                                          |
                               HTTPS REST APIs
                                          |
                                          v
                    +--------------------------------------+
                    |         FastAPI Backend              |
                    |--------------------------------------|
                    | JWT Authentication                   |
                    | User Management                      |
                    | Family & Caregiver Management        |
                    | Medication Management                |
                    | Reminder Scheduler                   |
                    | AI Services                          |
                    | Notification Services                |
                    | Analytics                            |
                    +---------+--------------+-------------+
                              |              |
             -----------------              -----------------
             |                                    |
             |                                    |
             v                                    v
+----------------------------+      +------------------------------+
|       PostgreSQL           |      |        AI Services           |
|----------------------------|      |------------------------------|
| Users                      |      | Google Gemini API            |
| Family Members             |      | Sentence Transformers        |
| Medications                |      | ChromaDB Vector Database     |
| Reminder Logs              |      | AI Insights                  |
| Call History               |      | Health Recommendations       |
| Notification Status        |      +------------------------------+
+----------------------------+
             |
             |
             v
+---------------------------------------------+
|      Communication Services                  |
|---------------------------------------------|
| Twilio Voice Calls                          |
| SMS Notifications                           |
| WhatsApp Messaging                          |
| Firebase Push Notifications                 |
| Email Notifications                         |
+---------------------------------------------+
             |
             |
             v
+---------------------------------------------+
|      Patients & Caregivers                  |
+---------------------------------------------+
```

---

# 🔄 Application Workflow

```text
User Registration
        │
        ▼
Login (JWT Authentication)
        │
        ▼
Create User Profile
        │
        ▼
Add Family Members
        │
        ▼
Assign Caregiver
        │
        ▼
Add Medication Schedule
        │
        ▼
Reminder Scheduler
        │
        ├────────► Push Notification
        │
        ├────────► SMS
        │
        ├────────► WhatsApp
        │
        └────────► Voice Call (Twilio)
                           │
                           ▼
                 Patient Response
             ┌─────────┴─────────┐
             │                   │
          Press 1             Press 2
       Medicine Taken      Medicine Missed
             │                   │
             ▼                   ▼
       Update Database     Notify Caregiver
             │                   │
             └─────────┬─────────┘
                       ▼
             AI Analytics Engine
                       │
                       ▼
              Dashboard & Reports
```

---

# ☁️ Deployment Architecture

```text
                    GitHub Repository
                           │
                GitHub Actions (Optional)
                           │
        ┌──────────────────┴──────────────────┐
        │                                     │
        ▼                                     ▼
 React Native App                     FastAPI Backend
    (Expo Build)                           (Render)
        │                                     │
        │                                     │
        ▼                                     ▼
 Android / iOS Users                 PostgreSQL Database
                                             │
                                             │
                     ┌───────────────────────┴──────────────────────┐
                     │                                              │
                     ▼                                              ▼
             Twilio Voice API                            Google Gemini API
                     │                                              │
                     ▼                                              ▼
            Voice / SMS / WhatsApp                      AI Recommendations
```

---

# 📦 High-Level Architecture

```text
Presentation Layer
────────────────────────────────────────────
• React Native (Expo)
• Mobile UI
• Authentication Screens
• Dashboard
• Reports

↓

API Layer
────────────────────────────────────────────
• FastAPI
• REST APIs
• JWT Authentication
• Middleware
• Validation

↓

Business Layer
────────────────────────────────────────────
• Medication Service
• Reminder Service
• Caregiver Service
• Notification Service
• AI Service

↓

Data Layer
────────────────────────────────────────────
• PostgreSQL
• SQLAlchemy ORM
• ChromaDB
• File Storage

↓

External Services
────────────────────────────────────────────
• Twilio
• Firebase Cloud Messaging
• Google Gemini API
• Email Service
```

---

# 🔐 Security Architecture

- JWT Authentication
- Refresh Tokens
- Password Hashing (bcrypt)
- Role-Based Access Control (RBAC)
- HTTPS Communication
- Input Validation
- SQL Injection Protection
- CORS Protection
- Rate Limiting
- Secure Environment Variables
- API Authentication Middleware
