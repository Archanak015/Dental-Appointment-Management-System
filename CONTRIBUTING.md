# Contributing Guide

Thank you for contributing to the **Dental Appointment Management System**!

## Development Workflow

1. **Fork & Clone** the repository:
   ```bash
   git clone https://github.com/Archanak015/Dental-Appointment-Management-System.git
   cd Dental-Appointment-Management-System
   ```
2. **Create a Feature Branch:**
   ```bash
   git checkout -b feat/your-feature-name
   ```
3. **Install Dependencies:**
   ```bash
   cd server && npm install
   cd ../client && npm install
   ```
4. **Configure Environment Variables:**
   - Copy `server/.env.example` to `server/.env`
   - Copy `client/.env.example` to `client/.env`
   - **Never commit `.env`, `node_modules/`, or `build/`**.
5. **Verify Tests & Production Build Before Opening a PR:**
   ```bash
   # Backend tests
   cd server && npm test

   # Frontend tests & production build
   cd ../client && CI=true npm test -- --watchAll=false && CI=true npm run build
   ```
6. **Commit & Push:**
   - Write clear, descriptive commit messages.
   - Open a Pull Request targeting `main`.
