const { z } = require('zod');
const { AppError } = require('./errorHandler');

function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source] || {});
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || source,
        message: issue.message,
      }));
      return next(
        new AppError(
          400,
          details[0]?.message || 'Validation failed',
          'VALIDATION_ERROR',
          details
        )
      );
    }
    req[source] = result.data;
    return next();
  };
}

const phoneSchema = z
  .string({ required_error: 'Phone number is required' })
  .trim()
  .regex(/^(\+?\d{10,15})$/, 'Phone number must be 10 to 15 digits');

const schemas = {
  sendOtp: z.object({
    phone: phoneSchema,
    name: z.string().trim().max(100).optional(),
  }),

  verifyOtp: z.object({
    phone: phoneSchema,
    otp: z
      .union([z.string(), z.number()])
      .transform((val) => String(val).trim())
      .refine((val) => /^\d{6}$/.test(val), 'OTP must be a 6-digit code'),
  }),

  register: z.object({
    username: z.string({ required_error: 'Username is required' }).trim().min(2, 'Username must be at least 2 characters').max(100),
    phone: phoneSchema,
    secret: z.string().optional().default(''),
    password: z.string().min(6, 'Password must be at least 6 characters').max(128).optional(),
    verificationToken: z.string().optional(),
  }),

  login: z.object({
    username: z.string().trim().min(2).max(100).optional(),
    phone: phoneSchema.optional(),
    secret: z.string().optional(),
    password: z.string().optional(),
    verificationToken: z.string().optional(),
  }).refine((data) => Boolean(data.phone || (data.username && (data.secret || data.password))), {
    message: 'Phone or doctor credentials are required',
  }),

  refreshToken: z.object({
    refreshToken: z.string({ required_error: 'refreshToken is required' }).min(1),
  }),

  bookAppointment: z.object({
    date: z.string({ required_error: 'Appointment date is required' }).trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'),
    service: z.string({ required_error: 'Service is required' }).trim().min(2).max(120),
    UserId: z.coerce.number({ required_error: 'UserId is required' }).int().positive(),
    totalSittings: z.coerce.number().int().min(1).max(50).optional().default(1),
  }),

  acceptAppointment: z.object({
    time: z.string({ required_error: 'Appointment time is required' }).trim().min(1).max(20),
  }),

  completeSitting: z.object({
    nextDate: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'nextDate must be YYYY-MM-DD').nullable().optional(),
    nextTime: z.string().trim().min(1).max(20).nullable().optional(),
  }),

  updateClinicInfo: z.object({
    openTime: z.string().trim().min(1).max(30).optional(),
    closeTime: z.string().trim().min(1).max(30).optional(),
    days: z.string().trim().min(1).max(60).optional(),
    address: z.string().trim().min(1).max(255).optional(),
    contactPhone: z.string().trim().min(1).max(30).optional(),
    contactEmail: z.string().trim().email('Invalid contact email').optional(),
  }),

  updateUser: z.object({
    username: z.string().trim().min(2).max(100).optional(),
    email: z.union([z.literal(''), z.string().trim().email('Invalid email address')]).optional(),
    age: z.union([z.string().trim().max(10), z.number().transform(String)]).optional(),
  }),

  submitFeedback: z.object({
    rating: z.coerce.number().int().min(1, 'Rating must be between 1 and 5').max(5, 'Rating must be between 1 and 5'),
    review: z.string().trim().max(1000).optional().default(''),
  }),

  feedbackVisibility: z.object({
    isVisible: z.boolean({ required_error: 'isVisible boolean is required' }),
  }),
};

module.exports = {
  validate,
  schemas,
};
