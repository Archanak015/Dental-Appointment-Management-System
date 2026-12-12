# Dental Appointment Management System (Amrutha Dental Clinic)

Full-stack dental clinic appointment and patient management system built with **React**, **Node.js**, **Express**, **Sequelize**, **MySQL**, and optional **Twilio** SMS notifications.

## Project Overview

- **Patient Portal:**
  - Mobile OTP login (live **Twilio SMS** when configured, or automatic **Demo OTP `123456`** when Twilio credentials are omitted)
  - Dental services catalog with pricing and estimated sittings
  - Appointment booking (Sundays automatically blocked) & history tracking
  - Star-rating feedback submission & public clinic testimonials
  - Patient profile management, clinic timings, and clinic location map
- **Doctor / Admin Portal:**
  - Search and filter appointments by patient/service name, date range, and time of day
  - Approve requests with clinic-hour & slot-conflict validation, or decline/delete appointments
  - Multi-sitting treatment progress tracking & next-sitting scheduling
  - Toggle patient review visibility (`Public` / `Hidden`)
  - Update clinic working hours and days

## Project Structure

```text
dental_final_course_project/
├── client/                 # React frontend (Create React App, Vercel-ready)
│   ├── public/             # Static assets & icons
│   ├── src/                # React components, styles, tests
│   ├── .env.example        # Frontend environment variable template
│   ├── package.json
│   └── vercel.json         # SPA rewrite rules for Vercel
├── server/                 # Node.js + Express + Sequelize REST API (Render-ready)
│   ├── .env.example        # Backend environment variable template
│   ├── index.js            # Express app, Sequelize models, routes, startup sequence
│   └── package.json
├── .gitignore
└── README.md
```

## Installation (Local Development)

### Prerequisites
- Node.js `>= 18`
- MySQL server running locally (or a cloud MySQL URL from Railway / Aiven)

### 1. Backend Setup
```bash
cd server
npm install
```
Copy `server/.env.example` to `server/.env` and configure your MySQL credentials (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, or `DATABASE_URL`) and `ADMIN_SECRET`.

Start the backend:
```bash
npm start
# or for auto-reload in development:
npm run dev
```
The server authenticates with MySQL, syncs Sequelize tables, seeds default clinic info if missing, and listens on `http://localhost:5000` (`GET /` and `GET /health`).

### 2. Frontend Setup
```bash
cd client
npm install
```
Copy `client/.env.example` to `client/.env`:
```env
REACT_APP_API_URL=http://localhost:5000
```
Start the frontend:
```bash
npm start
```
The React app opens at `http://localhost:3000`.

## Environment Variables

### Backend (`server/.env`)
| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No | Server port (Render sets this automatically; defaults to `5000` locally) |
| `DATABASE_URL` | Conditional | Full MySQL URI (`mysql://user:pass@host:port/db`); overrides individual `DB_*` vars |
| `DB_HOST` | Yes (if no URL) | MySQL hostname |
| `DB_PORT` | No | MySQL port (defaults to `3306`) |
| `DB_NAME` | Yes (if no URL) | MySQL database name |
| `DB_USER` | Yes (if no URL) | MySQL username |
| `DB_PASSWORD` | Yes (if no URL) | MySQL password |
| `DB_SSL` | No | Set `true` for SSL-enforced cloud MySQL (auto-enabled for `?ssl-mode=REQUIRED`) |
| `DB_SSL_REJECT_UNAUTHORIZED` | No | Set `false` for self-signed cloud CA certs, `true` for strict verification |
| `DB_SYNC_ALTER` | No | Set `true` only when altering existing tables; defaults to `false` |
| `CORS_ORIGINS` | Yes (prod) | Comma-separated allowed frontend origins (no trailing slash), e.g. `https://your-app.vercel.app` |
| `ADMIN_SECRET` | Yes | Secret code used for Doctor Portal login |
| `JWT_SECRET` | No | Secret reserved for token-based authentication extensions |
| `TWILIO_SID` | No | Twilio Account SID (optional; SMS disabled if omitted) |
| `TWILIO_AUTH_TOKEN` | No | Twilio Auth Token (optional) |
| `TWILIO_PHONE` | No | Twilio sender phone number (optional) |

### Frontend (`client/.env`)
| Variable | Required | Description |
| --- | --- | --- |
| `REACT_APP_API_URL` | Yes (prod) | Deployed backend URL without trailing slash (falls back to `http://localhost:5000` in dev) |

## Database Setup (Railway / Aiven MySQL)

- **Railway:** Create a **MySQL** service in your Railway project and copy `MYSQL_PUBLIC_URL` into `DATABASE_URL` on Render.
- **Aiven:** Create a MySQL service and copy the **Service URI** (`mysql://...?ssl-mode=REQUIRED`) into `DATABASE_URL` on Render and set `DB_SSL=true`, `DB_SSL_REJECT_UNAUTHORIZED=false`.

## Twilio Setup (Optional)

SMS notifications (OTP login + appointment confirmation/sitting/completion/cancellation alerts) use the `twilio` Node SDK in `server/index.js`. **Never hardcode Twilio credentials in code.**

### Step-by-Step Setup
1. **Create a Twilio Account:** Sign up at [twilio.com/try-twilio](https://www.twilio.com/try-twilio) and verify your email and personal phone number.
2. **Locate Account SID:** In the **Twilio Console** dashboard → **Account Info**, copy your **Account SID** (starts with `AC...`).
3. **Locate Auth Token:** Directly below Account SID in **Account Info**, click **Show** and copy your **Auth Token**.
4. **Obtain a Twilio Phone Number:** In the Console → **Phone Numbers → Manage → Buy a number** (or click **Get a Twilio phone number** on the dashboard), choose a number with **SMS** capability, e.g. `+1XXXXXXXXXX`.
5. **Trial Account Limitations:**
   - Twilio Trial accounts can **only send SMS to Verified Caller IDs** (numbers you manually verify in **Phone Numbers → Verified Caller IDs**).
   - Messages include a `"Sent from your Twilio trial account"` prefix.
   - Sending to unverified patient numbers fails with Twilio error `21608` until you upgrade to a paid account.
6. **India Compliance / Profile Requirements (`+91` Recipients):**
   - International SMS from a US Twilio number to India (`+91`) may be restricted or filtered by carriers.
   - For reliable production SMS delivery in India, **TRAI DLT registration** (Entity ID, Sender ID / Header, and approved OTP/notification message templates) and Twilio Regulatory Bundle / Business Profile verification are required, along with enabling **India (IN)** under **Messaging → Settings → Geo Permissions**.
7. **Configure Environment Variables (Never Hardcode):**
   - **Local (`server/.env`):**
     ```env
     TWILIO_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
     TWILIO_AUTH_TOKEN=your_auth_token_here
     TWILIO_PHONE=+1xxxxxxxxxx
     ```
   - **Production (Render → Environment):** Add the same three keys (`TWILIO_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE`) in the Render dashboard.
8. **How to Test SMS:**
   - Start the backend (`npm start` in `server/`) and verify startup logs show `📱 Twilio SMS enabled.` and `GET /health` returns `"otpMode": "twilio"`.
   - On a Trial account, add your test `+91` phone number under **Verified Caller IDs** in Twilio Console, then enter that 10-digit number in Patient Login → **Get OTP** and verify the SMS arrives.
   - If Twilio rejects a send (e.g., unverified Trial number), `/send-otp` returns HTTP `500` (`Failed to send SMS`) without crashing the server, and appointment status updates still succeed (`Confirmed (SMS Failed)`).
9. **Fallback Behavior When No Twilio Number / Credentials Are Available:**
   - If any of `TWILIO_SID`, `TWILIO_AUTH_TOKEN`, or `TWILIO_PHONE` is missing (or invalid), the server **boots normally** with SMS disabled (`otpMode: "demo"`).
   - `POST /send-otp` automatically stores and announces **Demo OTP `123456`** (`{ success: true, message: "Demo Mode: Use OTP 123456", demoMode: true }`) so patient login and all other APIs continue working without Twilio.
   - Appointment confirmation/completion/cancellation routes skip SMS and still save updates in MySQL.

### Optional Production SMS Alternatives (Especially for India)
If Twilio international/DLT setup is inconvenient for production in India, you can replace the `sendSms(to, body)` helper in `server/index.js` with an India-first SMS provider such as:
- **MSG91** or **Fast2SMS** (built-in DLT OTP flows and straightforward `+91` delivery)
- **2Factor.in** (simple REST API for Indian OTP SMS)
- **AWS SNS** (pay-as-you-go transactional SMS with DLT support)

## Backend Deployment (Render)

Create a **Web Service** on [Render](https://render.com) connected to this GitHub repository:

- **Root Directory:** `server`
- **Environment:** `Node`
- **Build Command:** `npm install`
- **Start Command:** `npm start`
- **Health Check Path:** `/health`

Add your environment variables (`NODE_ENV=production`, `DATABASE_URL` or `DB_*`, `DB_SSL`, `CORS_ORIGINS`, `ADMIN_SECRET`, and optional `TWILIO_*`). Verify `https://<your-render-url>/` returns:
```json
{ "message": "Dental Appointment API is running successfully!" }
```

## Frontend Deployment (Vercel)

Import this GitHub repository on [Vercel](https://vercel.com):

- **Root Directory:** `client`
- **Framework Preset:** `Create React App`
- **Build Command:** `npm run build`
- **Output Directory:** `build`

Add Environment Variable:
- `REACT_APP_API_URL=https://<your-render-url>` *(no trailing slash)*

After Vercel finishes deploying, add your `https://<your-vercel-url>` to `CORS_ORIGINS` in Render.

## Production Checklist

- [ ] Cloud MySQL database provisioned and reachable (`DATABASE_URL` / `DB_*` set)
- [ ] Render Web Service deployed from `server/` with `/health` returning `200 OK`
- [ ] `ADMIN_SECRET` set in Render environment variables (no secrets in code)
- [ ] `CORS_ORIGINS` set on Render to the live Vercel URL
- [ ] Vercel project deployed from `client/` with `REACT_APP_API_URL` pointing to Render
- [ ] Tested patient login (Twilio or Demo OTP `123456`), booking, doctor login, approval, feedback, and clinic timings
