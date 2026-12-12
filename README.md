# Dental Appointment Management System (Amrutha Dental Clinic)

Full-stack dental clinic appointment and patient management web application built with **React**, **Node.js**, **Express**, **Sequelize**, **MySQL**, and optional **Twilio** SMS notifications.

## Features

- **Patient Portal**
  - Mobile OTP login (supports **Twilio SMS** when configured, or automatic **Demo OTP `123456`** when Twilio credentials are omitted)
  - Service catalog with pricing and expected sittings
  - Appointment booking (excludes Sundays) and appointment history tracking
  - Star-rating feedback submission & public clinic reviews
  - Patient profile management, clinic hours, and embedded clinic location map
- **Doctor / Admin Portal**
  - Search and filter appointments by patient/service name, date range, and time period
  - Approve requests with time-slot conflict checking, or decline/delete appointments
  - Multi-sitting treatment progress tracking and next-sitting scheduling
  - Toggle patient feedback visibility (Public / Hidden)
  - Update clinic working hours and days

## Project Structure

- `client/` — React frontend (Vercel-ready, includes `client/vercel.json` SPA rewrites)
- `server/` — Express + Sequelize REST API (Render-ready, includes `/health` check & cloud MySQL SSL support)

## Local Setup

### 1. Backend (`server/`)
1. Copy `server/.env.example` to `server/.env` and configure your MySQL credentials (either `DATABASE_URL` or `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`).
   - Twilio credentials (`TWILIO_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE`) are optional. If omitted, the backend runs in Demo OTP mode (`123456`).
2. Ensure the MySQL database (e.g., `dental_db`) exists, then run:
   ```bash
   cd server
   npm install
   npm start
   ```
   The API listens on `http://localhost:5000` by default (health check at `/health`).

### 2. Frontend (`client/`)
1. Copy `client/.env.example` to `client/.env` (defaults to `REACT_APP_API_URL=http://localhost:5000`).
2. Run:
   ```bash
   cd client
   npm install
   npm start
   ```
   The React app runs at `http://localhost:3000`.

## Production Deployment

### 1. Database (Railway MySQL or Aiven)
1. Provision a MySQL database on **Railway** (or **Aiven**).
2. Copy the public MySQL connection string (`DATABASE_URL` / `MYSQL_PUBLIC_URL`), e.g.:
   `mysql://user:password@host:port/database`

### 2. Backend (Render)
1. Create a **Web Service** on [Render](https://render.com) connected to this GitHub repository:
   - **Root Directory:** `server`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/health`
2. Set the following **Environment Variables** on Render:
   - `NODE_ENV=production`
   - `DATABASE_URL=<your-railway-or-aiven-mysql-url>`
   - `DB_SSL=true` *(recommended for cloud MySQL / required for Aiven)*
   - `DB_SSL_REJECT_UNAUTHORIZED=false`
   - `CORS_ORIGINS=<your-vercel-url>` *(comma-separated, no trailing slash)*
   - `ADMIN_SECRET=<your-doctor-portal-secret>` *(optional; defaults to `xwan@5847` if unset)*
   - Optional SMS OTP: `TWILIO_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE`

### 3. Frontend (Vercel)
1. Import this GitHub repository on [Vercel](https://vercel.com):
   - **Root Directory:** `client`
   - **Framework Preset:** `Create React App`
   - **Build Command:** `npm run build`
   - **Output Directory:** `build`
2. Set **Environment Variable** on Vercel:
   - `REACT_APP_API_URL=https://<your-render-service>.onrender.com` *(no trailing slash)*
3. Deploy, then add your live Vercel URL to `CORS_ORIGINS` on Render.
