process.env.NODE_ENV = 'test';
process.env.ADMIN_SECRET = 'test-doctor-secret';
process.env.JWT_SECRET = 'test-jwt-secret-key-for-unit-tests';

const request = require('supertest');

// In-memory store mocking Sequelize models for deterministic API & security testing
const mockStore = {
  users: [],
  appointments: [],
  clinicInfo: {
    id: 1,
    openTime: '09:00 AM',
    closeTime: '06:00 PM',
    days: 'Mon - Sat',
    address: 'Vidyanagara extension, Chitradurga, Karnataka 577502',
    contactPhone: '+91 85537 67320',
    contactEmail: 'contact@amruthadental.com',
    async update(fields) {
      Object.assign(this, fields);
      return this;
    },
  },
  nextUserId: 1,
  nextApptId: 1,
};

function mockWrapUser(raw) {
  return {
    ...raw,
    async save() {
      const idx = mockStore.users.findIndex((u) => u.id === this.id);
      if (idx >= 0) mockStore.users[idx] = { ...this };
      return this;
    },
    toJSON() {
      const copy = { ...this };
      delete copy.passwordHash;
      delete copy.save;
      delete copy.toJSON;
      return copy;
    },
  };
}

function mockWrapAppt(raw) {
  return {
    ...raw,
    async save() {
      const idx = mockStore.appointments.findIndex((a) => a.id === this.id);
      if (idx >= 0) mockStore.appointments[idx] = { ...this };
      return this;
    },
    async destroy() {
      mockStore.appointments = mockStore.appointments.filter((a) => a.id !== this.id);
    },
  };
}

jest.mock('../src/models', () => ({
  sequelize: {
    authenticate: jest.fn(async () => true),
    sync: jest.fn(async () => true),
  },
  User: {
    findOne: jest.fn(async ({ where }) => {
      const found = mockStore.users.find((u) =>
        Object.entries(where).every(([key, value]) => u[key] === value)
      );
      return found ? mockWrapUser(found) : null;
    }),
    findByPk: jest.fn(async (id) => {
      const found = mockStore.users.find((u) => u.id === Number(id));
      return found ? mockWrapUser(found) : null;
    }),
    create: jest.fn(async (data) => {
      if (!data.passwordHash) {
        const dbErr = new Error("Column 'passwordHash' cannot be null");
        dbErr.name = 'SequelizeDatabaseError';
        dbErr.parent = { code: 'ER_BAD_NULL_ERROR', sqlMessage: "Column 'passwordHash' cannot be null" };
        throw dbErr;
      }
      const record = {
        id: mockStore.nextUserId++,
        email: null,
        age: null,
        role: 'patient',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        ...data,
      };
      mockStore.users.push(record);
      return mockWrapUser(record);
    }),
  },
  Appointment: {
    create: jest.fn(async (data) => {
      const record = {
        id: mockStore.nextApptId++,
        time: null,
        status: 'pending',
        rating: 0,
        review: '',
        isVisible: false,
        totalSittings: 1,
        currentSitting: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        ...data,
      };
      mockStore.appointments.push(record);
      return mockWrapAppt(record);
    }),
    findOne: jest.fn(async ({ where } = {}) => {
      const found = mockStore.appointments.find((a) =>
        Object.entries(where || {}).every(([key, value]) => a[key] === value)
      );
      return found ? mockWrapAppt(found) : null;
    }),
    findAll: jest.fn(async ({ where } = {}) => {
      let list = [...mockStore.appointments];
      if (where?.UserId !== undefined) {
        list = list.filter((a) => Number(a.UserId) === Number(where.UserId));
      }
      if (where?.isVisible !== undefined) {
        list = list.filter((a) => a.isVisible === where.isVisible);
      }
      if (where?.status !== undefined) {
        list = list.filter((a) => a.status === where.status);
      }
      return list.map((a) => {
        const u = mockStore.users.find((user) => user.id === Number(a.UserId));
        return {
          ...a,
          User: u ? { username: u.username, phone: u.phone } : null,
        };
      });
    }),
    findByPk: jest.fn(async (id) => {
      const found = mockStore.appointments.find((a) => a.id === Number(id));
      if (!found) return null;
      const u = mockStore.users.find((user) => user.id === Number(found.UserId));
      return mockWrapAppt({
        ...found,
        User: u ? { username: u.username, phone: u.phone } : null,
      });
    }),
  },
  ClinicInfo: {
    findOne: jest.fn(async () => mockStore.clinicInfo),
    create: jest.fn(async (data) => {
      mockStore.clinicInfo = { ...mockStore.clinicInfo, ...data };
      return mockStore.clinicInfo;
    }),
  },
}));

const app = require('../src/app');

describe('Dental Appointment API (Production Engineering Suite)', () => {
  let patientUser;
  let patientToken;
  let adminToken;
  let refreshToken;
  let appointmentId;

  test('GET / and GET /health return expected JSON and security headers', async () => {
    const rootRes = await request(app).get('/');
    expect(rootRes.status).toBe(200);
    expect(rootRes.body.message).toBe('Dental Appointment API is running successfully!');
    expect(rootRes.headers['x-powered-by']).toBeUndefined();
    expect(rootRes.headers['x-content-type-options']).toBe('nosniff');

    const healthRes = await request(app).get('/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.status).toBe('ok');
    expect(healthRes.body.otpMode).toBe('demo');
  });

  test('GET /api-docs/ serves Swagger UI documentation', async () => {
    const res = await request(app).get('/api-docs/');
    expect(res.status).toBe(200);
    expect(res.text).toContain('Swagger UI');
  });

  test('OTP flow works in demo mode, returns verificationToken, and blocks auth bypass', async () => {
    const invalidPhone = await request(app).post('/send-otp').send({ phone: '123' });
    expect(invalidPhone.status).toBe(400);
    expect(invalidPhone.body.success).toBe(false);
    expect(invalidPhone.body.errorCode).toBe('VALIDATION_ERROR');

    // SQL injection attempt on phone is rejected cleanly by Zod validation
    const sqliPhone = await request(app).post('/send-otp').send({ phone: "' OR 1=1 --" });
    expect(sqliPhone.status).toBe(400);

    // Skipping /verify-otp must be rejected on /register
    const unverifiedRegister = await request(app)
      .post('/register')
      .send({ username: 'BypassAttempt', phone: '9876543210', secret: '' });
    expect(unverifiedRegister.status).toBe(401);
    expect(unverifiedRegister.body.errorCode).toBe('OTP_VERIFICATION_REQUIRED');

    const sendRes = await request(app)
      .post('/send-otp')
      .send({ phone: '9876543210', name: 'Archana' });
    expect(sendRes.status).toBe(200);
    expect(sendRes.body.success).toBe(true);
    expect(sendRes.body.demoMode).toBe(true);

    const badOtp = await request(app)
      .post('/verify-otp')
      .send({ phone: '9876543210', otp: '000000' });
    expect(badOtp.status).toBe(400);
    expect(badOtp.body.errorCode).toBe('INVALID_OTP');

    const goodOtp = await request(app)
      .post('/verify-otp')
      .send({ phone: '9876543210', otp: '123456' });
    expect(goodOtp.status).toBe(200);
    expect(goodOtp.body.success).toBe(true);
    expect(goodOtp.body.verificationToken).toBeTruthy();
  });

  test('Patient and Doctor authentication issue JWTs and enforce role security', async () => {
    const regPatient = await request(app)
      .post('/register')
      .send({ username: 'Archana', phone: '9876543210', secret: '' });
    expect(regPatient.status).toBe(201);
    expect(regPatient.body.role).toBe('patient');
    expect(regPatient.body.token).toBeTruthy();
    expect(regPatient.body.passwordHash).toBeUndefined();
    expect(mockStore.users[0].passwordHash).toMatch(/^\$2[aby]\$/);
    patientUser = regPatient.body;
    patientToken = regPatient.body.token;
    refreshToken = regPatient.body.refreshToken;

    // Existing OTP patient re-logging in with fresh verificationToken returns 200 without duplicate error
    await request(app).post('/send-otp').send({ phone: '9876543210', name: 'Archana' });
    const reVerify = await request(app).post('/verify-otp').send({ phone: '9876543210', otp: '123456' });
    const existingOtpPatient = await request(app)
      .post('/register')
      .send({
        username: 'Archana',
        phone: '9876543210',
        secret: '',
        verificationToken: reVerify.body.verificationToken,
      });
    expect(existingOtpPatient.status).toBe(200);
    expect(existingOtpPatient.body.id).toBe(patientUser.id);
    expect(existingOtpPatient.body.token).toBeTruthy();

    // Password-based duplicate phone registration returns 409 Conflict
    const dupPasswordReg = await request(app)
      .post('/register')
      .send({ username: 'Archana', phone: '9876543210', password: 'Password123!' });
    expect(dupPasswordReg.status).toBe(409);
    expect(dupPasswordReg.body.errorCode).toBe('DUPLICATE_PHONE');

    const badDoctor = await request(app)
      .post('/login')
      .send({ username: 'admin', secret: 'wrong-secret' });
    expect(badDoctor.status).toBe(401);
    expect(badDoctor.body.errorCode).toBe('INVALID_ADMIN_SECRET');

    // Default seeded doctor account (admin / admin123) works even without ADMIN_SECRET env var
    const savedAdminSecret = process.env.ADMIN_SECRET;
    delete process.env.ADMIN_SECRET;
    const defaultDoctor = await request(app)
      .post('/login')
      .send({ username: 'admin', secret: 'admin123' });
    expect(defaultDoctor.status).toBe(200);
    expect(defaultDoctor.body.role).toBe('admin');
    expect(defaultDoctor.body.username).toBe('admin');
    expect(defaultDoctor.body.token).toBeTruthy();
    process.env.ADMIN_SECRET = savedAdminSecret;

    const goodDoctor = await request(app)
      .post('/login')
      .send({ username: 'Dr. Radha', phone: '9999999999', secret: 'test-doctor-secret' });
    expect(goodDoctor.status).toBe(200);
    expect(goodDoctor.body.role).toBe('admin');
    expect(goodDoctor.body.token).toBeTruthy();
    expect(goodDoctor.body.passwordHash).toBeUndefined();
    adminToken = goodDoctor.body.token;

    const refreshRes = await request(app)
      .post('/refresh-token')
      .send({ refreshToken });
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.token).toBeTruthy();
  });

  test('Appointment booking, validation, conflict check, approval, sitting, and RBAC work end-to-end', async () => {
    const unauthBook = await request(app)
      .post('/book')
      .send({ date: '2026-12-21', service: 'General Checkup', UserId: patientUser.id });
    expect(unauthBook.status).toBe(401);

    // Past date & Sunday validation
    const pastBook = await request(app)
      .post('/book')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ date: '2020-01-01', service: 'General Checkup', UserId: patientUser.id });
    expect(pastBook.status).toBe(400);

    const sundayBook = await request(app)
      .post('/book')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ date: '2026-12-20', service: 'General Checkup', UserId: patientUser.id });
    expect(sundayBook.status).toBe(400);

    const bookRes = await request(app)
      .post('/book')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        date: '2026-12-21',
        service: 'General Checkup',
        UserId: patientUser.id,
        totalSittings: 1,
      });
    expect(bookRes.status).toBe(200);
    appointmentId = bookRes.body.id;

    // Second booking on same date to verify slot conflict protection
    const bookSecond = await request(app)
      .post('/book')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({
        date: '2026-12-21',
        service: 'Dental Cleaning',
        UserId: patientUser.id,
        totalSittings: 1,
      });
    expect(bookSecond.status).toBe(200);
    const secondApptId = bookSecond.body.id;

    // Patient cannot access admin appointments list
    const forbiddenAppts = await request(app)
      .get('/appointments')
      .set('Authorization', `Bearer ${patientToken}`);
    expect(forbiddenAppts.status).toBe(403);

    const adminAppts = await request(app)
      .get('/appointments')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminAppts.status).toBe(200);
    expect(adminAppts.body.length).toBe(2);

    // Feedback rejected before completion
    const prematureFeedback = await request(app)
      .put(`/feedback/${appointmentId}`)
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ rating: 5, review: 'Too early' });
    expect(prematureFeedback.status).toBe(409);

    const acceptRes = await request(app)
      .put(`/accept/${appointmentId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ time: '10:30 AM' });
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.message).toBe('Confirmed');

    // Slot conflict blocked on server
    const conflictAccept = await request(app)
      .put(`/accept/${secondApptId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ time: '10:30 AM' });
    expect(conflictAccept.status).toBe(409);
    expect(conflictAccept.body.errorCode).toBe('SLOT_CONFLICT');

    // Patient cancels and deletes second appointment
    const cancelRes = await request(app)
      .put(`/decline/${secondApptId}`)
      .set('Authorization', `Bearer ${patientToken}`);
    expect(cancelRes.status).toBe(200);
    const deleteRes = await request(app)
      .delete(`/appointment/${secondApptId}`)
      .set('Authorization', `Bearer ${patientToken}`);
    expect(deleteRes.status).toBe(200);

    const completeRes = await request(app)
      .put(`/complete/${appointmentId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.message).toBe('Completed');

    // Re-completing completed appointment returns 409
    const reComplete = await request(app)
      .put(`/complete/${appointmentId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(reComplete.status).toBe(409);
  });

  test('Feedback submission, moderation, and clinic info updates enforce auth and validation', async () => {
    const badFeedback = await request(app)
      .put(`/feedback/${appointmentId}`)
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ rating: 9, review: 'Great' });
    expect(badFeedback.status).toBe(400);

    const feedbackRes = await request(app)
      .put(`/feedback/${appointmentId}`)
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ rating: 5, review: '<script>alert(1)</script>Very painless!' });
    expect(feedbackRes.status).toBe(200);
    expect(feedbackRes.body.message).toBe('Feedback Submitted');

    const visRes = await request(app)
      .put(`/feedback-visibility/${appointmentId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isVisible: true });
    expect(visRes.status).toBe(200);

    const reviewsRes = await request(app).get('/reviews');
    expect(reviewsRes.status).toBe(200);
    expect(reviewsRes.body.length).toBe(1);
    expect(reviewsRes.body[0].review).not.toContain('<script>');

    const infoGet = await request(app).get('/info');
    expect(infoGet.status).toBe(200);
    expect(infoGet.body.days).toBe('Mon - Sat');

    const patientInfoPut = await request(app)
      .put('/info')
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ days: 'Mon - Fri' });
    expect(patientInfoPut.status).toBe(403);

    const adminInfoPut = await request(app)
      .put('/info')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ days: 'Mon - Fri', openTime: '08:30 AM' });
    expect(adminInfoPut.status).toBe(200);
    expect(adminInfoPut.body.days).toBe('Mon - Fri');
    expect(adminInfoPut.body.openTime).toBe('08:30 AM');
  });

  test('Unknown routes return consistent 404 JSON structure', async () => {
    const res = await request(app).get('/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      success: false,
      message: 'Route GET /does-not-exist not found',
      errorCode: 'ROUTE_NOT_FOUND',
    });
  });
});
