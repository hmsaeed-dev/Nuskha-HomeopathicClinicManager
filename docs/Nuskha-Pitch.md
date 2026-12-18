### 1. The Research & Market Context
* **The Underserved Niche:** Most clinic management software (EHR/EMR) is built for allopathic hospitals or general practitioners. Homoeopathic clinics have fundamentally different workflows—constitutional case-taking, potency/dosage tracking, repeat prescriptions, and high-volume OPD follow-ups.
* **The Infrastructure Reality:** In South Asia and emerging markets where homoeopathy thrives, clinics often face unreliable internet, strict cost sensitivity against recurring per-doctor SaaS fees, and strong reluctance to upload sensitive patient histories to third-party clouds.
* **The Speed Bottleneck:** During peak OPD hours, a doctor sees dozens of patients back-to-back. Mouse-heavy web forms slow down consultations, forcing doctors back to paper registers (*nuskha* pads).

---

### 2. The Problem Statement
> *"Homoeopathic practitioners are stuck between two broken options: **paper registers** that lose longitudinal patient history and billing clarity, or **generic cloud EHRs** that are slow, internet-dependent, expensive every month, and built for the wrong medical system."*

* **For Customers (Doctors):** Wasted minutes per patient clicking through generic forms, fear of internet outages halting the clinic, and recurring SaaS subscriptions.
* **For Investors:** A massive, fragmented, and loyal market of independent clinics still running on pen-and-paper because existing digital tools fail their daily reality.

---

### 3. The Ideal User (Target Persona)
* **Primary:** Independent homoeopathic practitioners and busy single-doctor OPD clinics (seeing 20–80+ patients/day) who value speed, privacy, and one-time/low-friction software ownership.
* **Secondary:** Multi-doctor homoeopathic clinics and teaching/trust dispensaries that need standardized patient records, dues tracking, and reliable local backups without IT overhead.

---

### 4. The What, Why, and How
* **WHAT:** **Nuskha** is a **local-first, keyboard-driven desktop workspace** purpose-built for homoeopathic clinics.
* **WHY:** Doctors shouldn't need an internet connection or 15 mouse clicks to prescribe a remedy. Their patient data belongs on their own machine, backed up locally, and accessible in milliseconds.
* **HOW:** Built as a self-contained Windows desktop app (Electron + Next.js + local MS SQL Server `NuskhaDB`) that runs entirely on `127.0.0.1`. It pairs a zero-latency local database with a keyboard-first OPD interface.

---

### 5. All Current Features (What You Have Built Today)
1. **Keyboard-First OPD Workspace:**
   * `Ctrl+Enter` to save a consultation and immediately refocus patient search for the next patient.
   * `Alt+R` to repeat a previous prescription in one keystroke.
   * `Alt+A` to add a medicine row; `Esc` to dismiss modals/drawers; `?` for the shortcut sheet.
2. **Patient Registration & Longitudinal History:**
   * Fast patient onboarding (`register`), instant search, and complete visit history (`history`, `archive`).
3. **Prescription & Medicine Macros:**
   * Reusable prescription/medicine macros (`settings/macros`) so common formulations and potencies take seconds to enter.
4. **Dues & Billing Settlement:**
   * Built-in tracking and settlement of patient dues (`/api/patients/[id]/settle-dues`).
5. **Local-First Data & One-Click Backups:**
   * Runs 100% offline with zero cloud dependency.
   * `Ctrl+Shift+B` (or via the **Clinic** menu / system tray) triggers instant `.bak` database backups to `%APPDATA%\nuskha\backups\`.
   * Self-contained Windows installer (`NSIS`) and portable `.exe` with a first-run SQL Server setup screen.

---

### 6. Future Implications & Possible Upgrades (The Roadmap)
When pitching **investors**, this is your expansion story (how a desktop tool becomes an ecosystem). When pitching **customers**, this is your *"it grows with your clinic"* promise:

* **Near-Term Upgrades (High-Value Clinic Features):**
  * **Dispensary & Inventory Management:** Track mother tinctures, dilutions, globules, and low-stock alerts tied directly to prescriptions.
  * **Thermal/A4 Prescription & Receipt Printing:** One-click branded *Nuskha* slips and fee receipts.
  * **WhatsApp / SMS Follow-up Reminders:** Automated appointment reminders and chronic-case follow-up nudges (optional cloud bridge).
* **Mid-Term Upgrades (Clinical Intelligence):**
  * **Homoeopathic Repertory & Materia Medica Search:** Instant side-by-side lookup inside the OPD screen.
  * **AI-Assisted Case-Taking & Remedy Suggestions:** Local or hybrid AI that summarizes longitudinal symptoms and highlights matching remedies/potencies without replacing the doctor's judgment.
* **Long-Term Implications (Platform & Scale):**
  * **Encrypted Multi-Branch / Doctor-Assistant Sync:** Optional peer-to-peer or encrypted cloud sync for clinics with a front-desk receptionist and multiple consultation rooms.
  * **Anonymized Clinical Outcomes Research:** Opt-in, privacy-preserving analytics on remedy efficacy across chronic conditions—a massive data moat in homoeopathy.

---

### 7. How to Tailor the Pitch

| Audience | Opening Hook | Core Proof | Call to Action |
| :--- | :--- | :--- | :--- |
| **Potential Customers (Doctors)** | *"Finish your OPD 30 minutes faster every day—without needing Wi-Fi."* | Live demo of `Ctrl+Enter`, `Alt+R` (repeat Rx), macros, and instant `.bak` backup. | *"Try it on your clinic PC for a week—your data never leaves your desk."* |
| **Investors** | *"We're digitizing the massive, underserved homoeopathic clinic market with a local-firstwedge."* | Working Windows desktop product, zero-CAC/low-support architecture, clear path from OPD tool → Dispensary → AI Repertory → B2B SaaS/Ecosystem. | *"We're raising to expand clinical features (inventory + AI repertory) and onboard our first 500 clinics."* |
