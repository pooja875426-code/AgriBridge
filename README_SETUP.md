# AgriBridge — Setup, Environment & Testing Guide

## 1. Architecture Overview
AgriBridge is a full-stack B2B direct agricultural marketplace connecting farmers directly with bulk organizations (rice mills, wholesalers, food processors, supermarkets).

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide React, Bilingual UI (English & Tamil `தமிழ்`).
- **Backend**: Express.js (`server.ts`) with Zod input validation, Role-Based Access Control, and `@google/genai` server-side Gemini integration.
- **Database & Auth**: Supabase PostgreSQL, Supabase Auth, Supabase Storage (`product-images` bucket), and Row Level Security (RLS).
- **AI Voice Pipeline**:
  1. Browser Web Speech API (`ta-IN`) for real-time Tamil voice capture.
  2. Server-side Gemini audio transcription (`gemini-3.5-transcribe`) fallback when browser speech recognition is unsupported.
  3. Server-side Gemini structured data extraction (`gemini-4-hydrogen` with JSON Schema `response_format`) converting Tamil / Tanglish spoken numbers and crop vocabulary into verified form fields.

---

## 2. Environment Variables
Configure the following variables in your environment (or **Settings > Secrets** in AI Studio):

| Variable | Scope | Description |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | Server only | Google Gemini API key for Tamil transcription & structured JSON extraction |
| `SUPABASE_URL` | Server | Your Supabase project URL (`https://xxxx.supabase.co`) |
| `SUPABASE_ANON_KEY` | Server | Your Supabase project `anon` public key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Your Supabase `service_role` key (never expose to client!) |
| `VITE_SUPABASE_URL` | Client | Same Supabase project URL for client session initialization |
| `VITE_SUPABASE_ANON_KEY` | Client | Same Supabase `anon` key |
| `ADMIN_EMAILS` | Server only | Optional comma-separated list of emails authorized for admin bootstrap |

---

## 3. Supabase Database Setup
1. Create a new Supabase project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in your Supabase Dashboard.
3. Run the entire migration script in `supabase/migrations/001_agribridge_schema.sql`.
   - Creates 8 relational tables (`profiles`, `farmers`, `organizations`, `products`, `organization_requirements`, `purchase_requests`, `orders`, `voice_registration_sessions`).
   - Creates the atomic PostgreSQL function `accept_purchase_request(p_request_id, p_farmer_profile_id)` to prevent inventory overbooking.
   - Enables Row Level Security (RLS) so farmer contact information is only disclosed to organizations after request acceptance.
   - Provisions the `product-images` Storage bucket.

---

## 4. End-to-End Test Checklist
- **TEST A (Farmer Registration & Tamil Voice)**:
  - Normal registration via `/register/farmer`.
  - Tamil voice registration via `/register/farmer` (Voice tab) speaking: *"என் பெயர் குமார். நான் விழுப்புரம் மாவட்டத்தில் இருக்கிறேன். நான் நெல் பயிர் செய்திருக்கிறேன். என்னிடம் ஆயிரம் கிலோ நெல் இருக்கிறது. ஒரு கிலோ இருபத்தைந்து ரூபாய்."*
  - Review extracted JSON fields, confirm consent, and save.
- **TEST B (Product Listing)**:
  - Log in as Farmer, open **Add Agricultural Product**, upload a crop image, or use Tamil Voice Entry. Confirm and publish to Supabase.
- **TEST C (Organization Requirements)**:
  - Register via `/register/organization`, log in, and post an agricultural requirement (e.g. `500 Kg Paddy`).
- **TEST D (Marketplace & Purchase Request)**:
  - Browse `/marketplace`, search/filter by crop, district, or price, compare products, open a product detail view, and submit a **Request to Purchase**.
- **TEST E (Atomic Farmer Approval)**:
  - Log in as Farmer, review incoming request, click **Accept** — verifies inventory deduction and order creation inside an atomic PostgreSQL transaction.
- **TEST F (Self-Arranged Transport & Collection)**:
  - Organization views farmer contact details after acceptance, schedules its own transport, and both parties update collection status (`Accepted` → `Collection Scheduled` → `Collected` → `Completed`).
- **TEST G (Security & Admin)**:
  - Attempt cross-role dashboard access (blocked by role guards + server verification). Public registration never allows self-selecting `admin`.
