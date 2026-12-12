# Dental Appointment Management System

Full-stack dental appointment management system built with React, Node.js, Express, MySQL, and Twilio.

## Local setup

1. Copy `server/.env.example` to `server/.env` and set your MySQL credentials. Set Twilio credentials to enable OTP and appointment SMS.
2. In `server`, run `npm install` and then `npm start`.
3. Copy `client/.env.example` to `client/.env`, then in `client` run `npm install` and `npm start`.

The server requires `DB_NAME`, `DB_USER`, `DB_PASSWORD`, and `DB_HOST`. `DB_PORT` defaults to `3306`; `PORT` defaults to `5000` for local use. Twilio credentials are optional for starting the server, but SMS features require all three `TWILIO_*` values.

## Deploying on Render

### Backend web service

- **Root Directory:** `server`
- **Build Command:** `npm install`
- **Start Command:** `npm start`
- **Environment:** Set `DB_NAME`, `DB_USER`, `DB_PASSWORD`, and `DB_HOST` from a reachable MySQL database. Set `DB_PORT` if it is not `3306`. Set `TWILIO_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_PHONE` to enable SMS.
- Render supplies `PORT`; the server listens on it.

### Frontend static site

- **Root Directory:** `client`
- **Build Command:** `npm install && npm run build`
- **Publish Directory:** `build`
- **Environment:** Set `REACT_APP_API_URL` to the deployed backend's public URL, without a trailing slash. This value is embedded at build time, so redeploy the static site after changing it.

The API currently permits cross-origin requests using Express CORS defaults. Keep the database and Twilio credentials in Render environment variables; do not commit `.env` files.
