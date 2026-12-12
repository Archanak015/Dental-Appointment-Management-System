const swaggerDocument = {
  openapi: '3.0.3',
  info: {
    title: 'Dental Appointment Management System API',
    version: '1.0.0',
    description:
      'REST API for Amrutha Dental Clinic supporting OTP & Doctor authentication, appointment booking, multi-sitting workflow, feedback moderation, and clinic configuration.',
  },
  servers: [
    { url: '/', description: 'Current server' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    schemas: {
      ErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: { type: 'string' },
          errorCode: { type: 'string' },
        },
      },
    },
  },
  paths: {
    '/': {
      get: {
        tags: ['Health'],
        summary: 'API root status',
        responses: { 200: { description: 'API running status' } },
      },
    },
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Health check endpoint',
        responses: { 200: { description: 'Service health status' } },
      },
    },
    '/send-otp': {
      post: {
        tags: ['Auth'],
        summary: 'Send 6-digit OTP via Twilio (or Demo OTP 123456 if unconfigured)',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['phone'],
                properties: {
                  phone: { type: 'string', example: '9876543210' },
                  name: { type: 'string', example: 'Archana' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'OTP sent or demo mode active' },
          400: { description: 'Validation error' },
          429: { description: 'Rate limit exceeded' },
        },
      },
    },
    '/verify-otp': {
      post: {
        tags: ['Auth'],
        summary: 'Verify 6-digit OTP',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['phone', 'otp'],
                properties: {
                  phone: { type: 'string', example: '9876543210' },
                  otp: { type: 'string', example: '123456' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Verification successful' },
          400: { description: 'Invalid or expired OTP' },
        },
      },
    },
    '/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register or authenticate patient or doctor and issue JWT',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['username', 'phone'],
                properties: {
                  username: { type: 'string', example: 'Archana' },
                  phone: { type: 'string', example: '9876543210' },
                  secret: { type: 'string', description: 'Admin secret for doctor role' },
                  password: { type: 'string', description: 'Optional password' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Authenticated user with JWT and refreshToken' },
          401: { description: 'Invalid doctor secret' },
        },
      },
    },
    '/login': {
      post: {
        tags: ['Auth'],
        summary: 'Login user (doctor secret or patient phone/password) and issue JWT',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  username: { type: 'string' },
                  phone: { type: 'string' },
                  secret: { type: 'string' },
                  password: { type: 'string' },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'Login successful with JWT' },
          401: { description: 'Invalid credentials' },
        },
      },
    },
    '/refresh-token': {
      post: {
        tags: ['Auth'],
        summary: 'Refresh access JWT using refreshToken',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['refreshToken'],
                properties: { refreshToken: { type: 'string' } },
              },
            },
          },
        },
        responses: { 200: { description: 'New token pair' } },
      },
    },
    '/user/{id}': {
      put: {
        tags: ['Users'],
        summary: 'Update user profile (owner or admin)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  username: { type: 'string' },
                  email: { type: 'string' },
                  age: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Updated user' }, 401: { description: 'Unauthorized' } },
      },
    },
    '/book': {
      post: {
        tags: ['Appointments'],
        summary: 'Book a new dental appointment',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['date', 'service', 'UserId'],
                properties: {
                  date: { type: 'string', example: '2026-12-15' },
                  service: { type: 'string', example: 'General Checkup' },
                  UserId: { type: 'integer', example: 1 },
                  totalSittings: { type: 'integer', example: 1 },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Appointment created' } },
      },
    },
    '/my-appointments/{userId}': {
      get: {
        tags: ['Appointments'],
        summary: 'List appointments for a specific patient',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'userId', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Patient appointment list' } },
      },
    },
    '/appointments': {
      get: {
        tags: ['Appointments'],
        summary: 'List all appointments (admin only)',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'All appointments' }, 403: { description: 'Admin required' } },
      },
    },
    '/accept/{id}': {
      put: {
        tags: ['Appointments'],
        summary: 'Approve pending appointment and assign time (admin only)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object', required: ['time'], properties: { time: { type: 'string', example: '10:30 AM' } } },
            },
          },
        },
        responses: { 200: { description: 'Confirmed' } },
      },
    },
    '/complete/{id}': {
      put: {
        tags: ['Appointments'],
        summary: 'Mark appointment completed (admin only)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Completed' } },
      },
    },
    '/complete-sitting/{id}': {
      put: {
        tags: ['Appointments'],
        summary: 'Advance multi-sitting treatment or complete treatment (admin only)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  nextDate: { type: 'string', nullable: true },
                  nextTime: { type: 'string', nullable: true },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Sitting updated or treatment completed' } },
      },
    },
    '/decline/{id}': {
      put: {
        tags: ['Appointments'],
        summary: 'Cancel appointment (owner or admin)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Cancelled' } },
      },
    },
    '/appointment/{id}': {
      delete: {
        tags: ['Appointments'],
        summary: 'Delete appointment record (owner or admin)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { 200: { description: 'Deleted' } },
      },
    },
    '/feedback/{id}': {
      put: {
        tags: ['Feedback'],
        summary: 'Submit star rating and review for appointment (owner or admin)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['rating'],
                properties: {
                  rating: { type: 'integer', minimum: 1, maximum: 5 },
                  review: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Feedback submitted' } },
      },
    },
    '/feedback-visibility/{id}': {
      put: {
        tags: ['Feedback'],
        summary: 'Toggle public review visibility (admin only)',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object', required: ['isVisible'], properties: { isVisible: { type: 'boolean' } } },
            },
          },
        },
        responses: { 200: { description: 'Visibility updated' } },
      },
    },
    '/reviews': {
      get: {
        tags: ['Clinic'],
        summary: 'Get public patient reviews',
        responses: { 200: { description: 'List of public reviews' } },
      },
    },
    '/info': {
      get: {
        tags: ['Clinic'],
        summary: 'Get clinic working hours and contact info',
        responses: { 200: { description: 'Clinic info object' } },
      },
      put: {
        tags: ['Clinic'],
        summary: 'Update clinic info (admin only)',
        security: [{ bearerAuth: [] }],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  openTime: { type: 'string' },
                  closeTime: { type: 'string' },
                  days: { type: 'string' },
                  address: { type: 'string' },
                  contactPhone: { type: 'string' },
                  contactEmail: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'Updated clinic info' } },
      },
    },
  },
};

module.exports = swaggerDocument;
