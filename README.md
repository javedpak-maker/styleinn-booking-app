# StyleInn Booking — Multi-Tenant Clinic & Salon Appointment System

Built for **Style Inn (`styleinn.co.uk`)** using **React + Vite + TypeScript + Tailwind CSS + Supabase + Dexie (Offline-First PWA)**.

## Key Features
- **4 Modes in One App:**
  1. **1-Click Live Demo Mode (`/?demo=true`)** — Pre-loaded with *Al-Shifa Dental & Skin Clinic* (Gulberg III, Lahore), Owner PIN `1234`.
  2. **Public Self-Booking (`/book/:slug` & `/book/demo`)** — Shareable link with live slot availability, HD PNG Digital Token Card, and 1-click WhatsApp confirmation.
  3. **Multi-Tenant Client Mode** — Supabase Auth + strict Row-Level Security (`supabase-schema.sql`) with automatic suspension gate.
  4. **Super Admin Console (`/super-admin`)** — Provision tenants, 1-click Suspend/Activate, and WhatsApp clients.
- **Dual-Format Reporting & Slips:** 400px HD Mobile PNG cards (`html2canvas`), Official A4 PDF (`jsPDF`), 80mm Thermal Slips, and Excel/CSV exports.
- **Owner PIN Lock:** Instant `Owner Mode` <-> `Receptionist Mode` toggle.
- **Offline-First PWA + Android APK (Capacitor) + Windows `.exe` (Electron):** Ready with manual GitHub Actions workflows in `.github/workflows/`.

## Quick Start
```bash
npm install
cp .env.example .env
npm run dev
```
