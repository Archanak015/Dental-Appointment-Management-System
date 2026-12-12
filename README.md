# Dental Appointment Management System (Amrutha Dental Clinic)

Full-stack dental clinic appointment and patient management system built with **React**, **Node.js**, **Express**, **Sequelize**, **MySQL**, and optional **Twilio** SMS notifications.

## Architecture

- **Frontend (`client/`):** Single-page React application (`Create React App`) communicating over HTTPS REST APIs using `axios` and JWT Bearer authentication.
- **Backend (`server/`):** Modular Express 5 REST API layered into `config/`, `models/`, `services/`, `controllers/`, `routes/`, and `middlewares/`, backed by Sequelize ORM and MySQL.
- **Database:** MySQL (local MySQL or cloud Railway / Aiven MySQL with optional SSL).
- **SMS Gateway (Optional):** Twilio SDK with automatic fallback to Demo OTP (`123456`) when Twilio credentials are omitted.

## Folder Structure

```text
dental_final_course_project/
├── client/                         # React frontend (Vercel-ready)
│   ├── public/                     # Static assets, manifest, icons
│   ├── src/
│   │   ├── App.js                  # Application views, auth, booking & admin workflows
│   │   ├── App.css                 # Responsive styling
│   │   └── App.test.js             # Jest + React Testing Library suite
│   ├── .env.example
│   ├── package.json
│   └── vercel.json                 # SPA rewrite rules
├── server/                         # Express + Sequelize backend (Render-ready)
│   ├── src/
│   │   ├── config/                 # Database, env, Winston logger, Swagger OpenAPI spec
│   │   ├── controllers/            # Route handlers
│   │   ├── middlewares/            # Auth/RBAC, Zod validation, rate limits, XSS sanitize, errors
│   │   ├── models/                 # Sequelize models (User, Appointment, ClinicInfo)
│   │   ├── routes/                 # Modular Express routers
│   │   ├── services/               # Token/bcrypt, OTP, Twilio SMS services
│   │   └── app.js                  # Express app wiring
│   ├── tests/
│   │   └── api.test.js             # Jest + Supertest API & security tests
│   ├── .env.example
│   ├── index.js                    # Startup sequence (authenticate -> sync -> listen)
│   └── package.json
├── .gitignore
├── CONTRIBUTING.md
├── LICENSE                         # MIT License
└── README.md
```

## Authentication & Security

- **Password & Secret Hashing:** `bcryptjs` hashes stored passwords and verifies doctor portal credentials (`ADMIN_SECRET` / `ADMIN_PASSWORD_HASH`).
- **JWT & RBAC:** `POST /register` and `POST /login` issue signed access (`token`) and refresh (`refreshToken`) JWTs (`POST /refresh-token`). Role-based middleware (`authenticate`, `requireRole('admin')`, `requireSelfOrAdmin`) protects admin and user-owned endpoints.
- **Input Validation:** Every request body is validated via **Zod** schemas returning structured JSON errors (`{ success: false, message, errorCode }`).
- **Rate Limiting:** `express-rate-limit` protects `/send-otp`, `/verify-otp`, `/login`, `/register`, `/refresh-token`, and general API traffic against brute-force attacks.
- **HTTP Hardening:** Configured with `helmet`, `compression`, `hpp`, Express 5-safe recursive `xss` body sanitization, strict `CORS_ORIGINS` allowlisting, and Winston structured logging (secrets redacted).

## API Documentation

Interactive Swagger / OpenAPI 3.0 documentation is served at:
- **Local:** `http://localhost:5000/api-docs`
- **Production:** `https://<your-render-url>/api-docs`

## Installation (Local Development)

### 1. Backend (`server/`)
```bash
cd server
npm install
```
Copy `server/.env.example` to `server/.env` and set your MySQL credentials, `ADMIN_SECRET`, and `JWT_SECRET`.
```bash
npm start
# or auto-reload:
npm run dev
```
Startup sequence: `sequelize.authenticate()` → `sequelize.sync()` → seed default `ClinicInfo` → `app.listen(PORT)`. Exits with code `1` if database connection fails.

### 2. Frontend (`client/`)
```bash
cd client
npm install
```
Copy `client/.env.example` to `client/.env`, then start:
```bash
npm start
```

## Environment Variables

### Backend (`server/.env`)
| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No | Server port (Render sets this automatically; defaults to `5000`) |
| `DATABASE_URL` | Conditional | Full MySQL URI (`mysql://user:pass@host:port/db`); overrides `DB_*` vars |
| `DB_HOST` | Yes (if no URL) | MySQL hostname |
| `DB_PORT` | No | MySQL port (defaults to `3306`) |
| `DB_NAME` | Yes (if no URL) | MySQL database name |
| `DB_USER` | Yes (if no URL) | MySQL username |
| `DB_PASSWORD` | Yes (if no URL) | MySQL password |
| `DB_SSL` | No | Set `true` for SSL-enforced cloud MySQL (auto-enabled for `?ssl-mode=REQUIRED`) |
| `DB_SSL_REJECT_UNAUTHORIZED` | No | Set `false` for self-signed cloud CA certs |
| `DB_SYNC_ALTER` | No | Ignored in production; `true` runs `{ alter: true }` locally only |
| `CORS_ORIGINS` | Yes (prod) | Comma-separated allowed frontend origins (no trailing slash) |
| `ADMIN_SECRET` | Yes | Doctor Portal secret code (never hardcoded) |
| `JWT_SECRET` | Yes (prod) | Secret key for signing JWT access tokens |
| `TWILIO_SID` | No | Twilio Account SID (optional; SMS disabled if omitted) |
| `TWILIO_AUTH_TOKEN` | No | Twilio Auth Token (optional) |
| `TWILIO_PHONE` | No | Twilio sender phone number (optional) |

### Frontend (`client/.env`)
| Variable | Required | Description |
| --- | --- | --- |
| `REACT_APP_API_URL` | Yes (prod) | Deployed Render backend URL without trailing slash |

## Testing

```bash
# Backend API & security test suite (Jest + Supertest)
cd server
npm test

# Frontend unit & workflow tests + CI production build
cd ../client
CI=true npm test -- --watchAll=false
CI=true npm run build
```

## Deployment (Railway MySQL + Render + Vercel)

### 1. Database (Railway / Aiven MySQL)
- **Railway:** Add a **MySQL** service and copy `MYSQL_PUBLIC_URL` into `DATABASE_URL`.
- **Aiven:** Create a MySQL service, copy the Service URI (`mysql://...?ssl-mode=REQUIRED`), and set `DB_SSL=true`, `DB_SSL_REJECT_UNAUTHORIZED=false`.

### 2. Backend (Render Web Service)
- **Root Directory:** `server`
- **Build Command:** `npm install`
- **Start Command:** `npm start`
- **Health Check Path:** `/health`
- **Environment Variables:** `NODE_ENV=production`, `DATABASE_URL`, `DB_SSL`, `DB_SSL_REJECT_UNAUTHORIZED`, `CORS_ORIGINS`, `ADMIN_SECRET`, `JWT_SECRET`, and optional `TWILIO_*`.

### 3. Frontend (Vercel)
- **Root Directory:** `client`
- **Framework Preset:** `Create React App`
- **Build Command:** `npm run build`
- **Output Directory:** `build`
- **Environment Variable:** `REACT_APP_API_URL=https://<your-render-service>.onrender.com`
- Update `CORS_ORIGINS` on Render to your deployed `https://<your-vercel-app>.vercel.app` URL.

## Twilio Setup (Optional)

1. Create an account at [twilio.com/try-twilio](https://www.twilio.com/try-twilio).
2. Copy **Account SID** (`AC...`) and **Auth Token** from Twilio Console → **Account Info**.
3. Buy or claim an SMS-capable **Twilio Phone Number** (`+1...`).
4. **Trial Limits:** Trial accounts can only send SMS to **Verified Caller IDs** and prepend a trial notice.
5. **India (`+91`) Compliance:** Production delivery to India requires TRAI DLT registration (Entity ID, Header, Templates), Regulatory Bundle verification, and enabling **India (IN)** in Geo Permissions.
6. Set `TWILIO_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_PHONE` in environment variables (never hardcode).
7. **Fallback:** When credentials are absent, the server boots cleanly in Demo OTP mode (`123456`) and all non-SMS features continue working.
8. **Optional India Alternatives:** Swap `sendSms()` in `server/src/services/smsService.js` for **MSG91**, **Fast2SMS**, **2Factor.in**, or **AWS SNS**.

## Production Checklist

- [ ] Cloud MySQL provisioned (`DATABASE_URL` set)
- [ ] Strong `JWT_SECRET` and `ADMIN_SECRET` set in Render
- [ ] `CORS_ORIGINS` restricted to the live Vercel URL
- [ ] Backend `/health` returns `200 OK` and `/api-docs` loads
- [ ] Vercel frontend built with `REACT_APP_API_URL` pointing to Render
- [ ] `npm test` (client & server) and `CI=true npm run build` passing

## License

Licensed under the [MIT License](LICENSE).
