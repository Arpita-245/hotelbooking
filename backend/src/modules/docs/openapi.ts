export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Aurelia Grand Hotel API',
    version: '1.0.0',
    description:
      'Local REST API powering Aurelia Grand Hotel room catalog, real-time availability, transactional double-booking-safe reservations, JWT access/refresh sessions, audit logging, SSE live updates, and admin operations. Note: booking statuses use lowercase snake_case (`confirmed`, `checked_in`, `checked_out`, `cancelled`) to preserve backwards compatibility with existing records; query filters accept case-insensitive values.',
  },
  servers: [{ url: 'http://localhost:4000', description: 'Local Development Server' }],
  tags: [
    { name: 'System', description: 'Health and documentation endpoints' },
    { name: 'Auth', description: 'Registration, login, refresh token rotation, session revocation, profile & password management' },
    { name: 'Rooms', description: 'Public catalog with zero PII and admin inventory CRUD' },
    { name: 'Bookings', description: 'Booking creation, lookup, modification, check-in/out lifecycle, and cancellation' },
    { name: 'Admin', description: 'Protected statistics, customer management, audit logs, and CSV export' },
    { name: 'Events', description: 'Server-Sent Events (SSE) real-time invalidation streams' },
  ],
  components: {
    securitySchemes: {
      cookieAuth: { type: 'apiKey', in: 'cookie', name: 'agh_session' },
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      bookingToken: { type: 'apiKey', in: 'header', name: 'X-Booking-Token' },
    },
    schemas: {
      ErrorResponse: {
        type: 'object',
        properties: {
          error: {
            type: 'object',
            required: ['code', 'message'],
            properties: {
              code: {
                type: 'string',
                enum: [
                  'VALIDATION_ERROR',
                  'CAPACITY_EXCEEDED',
                  'UNAUTHORIZED',
                  'FORBIDDEN',
                  'NOT_FOUND',
                  'ROOM_UNAVAILABLE',
                  'BOOKING_CONFLICT',
                  'ALREADY_CANCELLED',
                  'INVALID_STATUS_TRANSITION',
                  'EMAIL_EXISTS',
                  'ROOM_HAS_BOOKINGS',
                  'RATE_LIMITED',
                  'INTERNAL_ERROR',
                ],
              },
              message: { type: 'string' },
              details: {
                type: 'object',
                additionalProperties: { type: 'array', items: { type: 'string' } },
              },
            },
          },
        },
      },
      AuthUser: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          fullName: { type: 'string' },
          email: { type: 'string', format: 'email' },
          phone: { type: 'string', nullable: true },
          role: { type: 'string', enum: ['guest', 'admin'] },
        },
      },
      Room: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          name: { type: 'string' },
          roomType: { type: 'string', enum: ['Single', 'Double', 'Deluxe', 'Suite', 'Family'] },
          pricePerNight: { type: 'number' },
          description: { type: 'string' },
          imageUrl: { type: 'string' },
          maxGuests: { type: 'integer', minimum: 1, maximum: 12 },
          amenities: { type: 'array', items: { type: 'string' } },
          isAvailable: { type: 'boolean' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      RoomDetail: {
        allOf: [
          { $ref: '#/components/schemas/Room' },
          {
            type: 'object',
            properties: {
              bookedRanges: {
                type: 'array',
                description: 'Non-PII occupied half-open [checkInDate, checkOutDate) windows (confirmed & checked_in).',
                items: {
                  type: 'object',
                  properties: {
                    checkInDate: { type: 'string', format: 'date' },
                    checkOutDate: { type: 'string', format: 'date' },
                  },
                },
              },
            },
          },
        ],
      },
      Booking: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          referenceCode: { type: 'string', example: 'AGH-2027-AB12CD' },
          roomId: { type: 'integer' },
          roomName: { type: 'string' },
          roomType: { type: 'string', enum: ['Single', 'Double', 'Deluxe', 'Suite', 'Family'] },
          roomImageUrl: { type: 'string' },
          customerName: { type: 'string' },
          customerEmail: { type: 'string', format: 'email' },
          checkInDate: { type: 'string', format: 'date' },
          checkOutDate: { type: 'string', format: 'date' },
          guests: { type: 'integer' },
          nights: { type: 'integer' },
          pricePerNightSnapshot: { type: 'number' },
          totalAmount: { type: 'number' },
          status: { type: 'string', enum: ['confirmed', 'checked_in', 'checked_out', 'cancelled'] },
          specialRequests: { type: 'string', nullable: true },
          checkedInAt: { type: 'string', format: 'date-time', nullable: true },
          checkedOutAt: { type: 'string', format: 'date-time', nullable: true },
          cancelledAt: { type: 'string', format: 'date-time', nullable: true },
          modifiedAt: { type: 'string', format: 'date-time', nullable: true },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      CreateBookingRequest: {
        type: 'object',
        required: ['roomId', 'customerName', 'customerEmail', 'checkInDate', 'checkOutDate', 'guests'],
        properties: {
          roomId: { type: 'integer', minimum: 1 },
          customerName: { type: 'string', minLength: 2, maxLength: 120 },
          customerEmail: { type: 'string', format: 'email' },
          checkInDate: { type: 'string', format: 'date' },
          checkOutDate: { type: 'string', format: 'date' },
          guests: { type: 'integer', minimum: 1 },
          specialRequests: { type: 'string', maxLength: 500, nullable: true },
        },
      },
      ModifyBookingRequest: {
        type: 'object',
        properties: {
          roomId: { type: 'integer', minimum: 1 },
          checkInDate: { type: 'string', format: 'date' },
          checkOutDate: { type: 'string', format: 'date' },
          guests: { type: 'integer', minimum: 1 },
          specialRequests: { type: 'string', maxLength: 500, nullable: true },
        },
      },
    },
  },
  paths: {
    '/api/health': {
      get: {
        tags: ['System'],
        summary: 'API & PostgreSQL health check',
        responses: { '200': { description: 'Healthy' } },
      },
    },
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register guest account',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['fullName', 'email', 'password'],
                properties: {
                  fullName: { type: 'string' },
                  email: { type: 'string', format: 'email' },
                  password: { type: 'string', minLength: 8, maxLength: 72 },
                  phone: { type: 'string', nullable: true },
                },
              },
            },
          },
        },
        responses: {
          '201': { description: 'Registered; sets HttpOnly access (15m) & refresh (7d) cookies' },
          '409': { description: 'Email already registered' },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Authenticate user and issue access + refresh session',
        responses: {
          '200': { description: 'Signed in' },
          '401': { description: 'Invalid credentials' },
        },
      },
    },
    '/api/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Rotate refresh token and issue fresh 15m access token',
        responses: {
          '200': { description: 'Refreshed session' },
          '401': { description: 'Expired or revoked refresh token' },
        },
      },
    },
    '/api/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Revoke current refresh session and clear cookies',
        responses: { '200': { description: 'Logged out' } },
      },
    },
    '/api/auth/logout-all': {
      post: {
        tags: ['Auth'],
        summary: 'Revoke all active sessions for the current user',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        responses: { '200': { description: 'All sessions revoked' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Get authenticated user profile',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        responses: { '200': { description: 'Current user' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/auth/profile': {
      patch: {
        tags: ['Auth'],
        summary: 'Update authenticated user fullName / phone',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        responses: { '200': { description: 'Updated profile' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/auth/change-password': {
      post: {
        tags: ['Auth'],
        summary: 'Change password and revoke all prior sessions',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        responses: {
          '200': { description: 'Password changed; fresh session issued' },
          '401': { description: 'Current password incorrect or unauthenticated' },
        },
      },
    },
    '/api/rooms': {
      get: {
        tags: ['Rooms'],
        summary: 'List rooms with filters & live date availability (zero PII)',
        parameters: [
          { name: 'roomType', in: 'query', schema: { type: 'string' } },
          { name: 'minPrice', in: 'query', schema: { type: 'number' } },
          { name: 'maxPrice', in: 'query', schema: { type: 'number' } },
          { name: 'guests', in: 'query', schema: { type: 'integer' } },
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'checkIn', in: 'query', schema: { type: 'string', format: 'date' } },
          { name: 'checkOut', in: 'query', schema: { type: 'string', format: 'date' } },
          { name: 'includeUnavailable', in: 'query', schema: { type: 'boolean' }, description: 'Admin only' },
        ],
        responses: { '200': { description: 'Room list' } },
      },
      post: {
        tags: ['Rooms'],
        summary: 'Create a new room (admin)',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        responses: { '201': { description: 'Room created' }, '403': { description: 'Forbidden' } },
      },
    },
    '/api/rooms/{id}': {
      get: {
        tags: ['Rooms'],
        summary: 'Get room detail + non-PII upcoming occupied date windows',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { '200': { description: 'Room detail' }, '404': { description: 'Not found' } },
      },
      patch: {
        tags: ['Rooms'],
        summary: 'Update room details, pricing, image URL, or availability (admin)',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { '200': { description: 'Room updated' } },
      },
      delete: {
        tags: ['Rooms'],
        summary: 'Delete an unbooked room (admin)',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { '200': { description: 'Deleted' }, '409': { description: 'ROOM_HAS_BOOKINGS' } },
      },
    },
    '/api/bookings': {
      post: {
        tags: ['Bookings'],
        summary: 'Create a booking atomically with server-side pricing & double-booking guard',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/CreateBookingRequest' } } },
        },
        responses: {
          '201': { description: 'Confirmed booking + scoped X-Booking-Token' },
          '400': { description: 'VALIDATION_ERROR or CAPACITY_EXCEEDED' },
          '409': { description: 'BOOKING_CONFLICT or ROOM_UNAVAILABLE' },
        },
      },
      get: {
        tags: ['Bookings'],
        summary: 'List all bookings with search, status filter, sort & pagination (admin)',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string' } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['confirmed', 'checked_in', 'checked_out', 'cancelled'] } },
          { name: 'sortBy', in: 'query', schema: { type: 'string', enum: ['createdAt', 'checkInDate', 'totalAmount', 'status'] } },
          { name: 'sortDir', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'] } },
          { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 200 } },
        ],
        responses: { '200': { description: 'Bookings list' }, '403': { description: 'Forbidden' } },
      },
    },
    '/api/bookings/lookup': {
      post: {
        tags: ['Bookings'],
        summary: 'Case-insensitive referenceCode + customerEmail lookup issuing X-Booking-Token',
        responses: { '200': { description: 'Booking + bookingToken' }, '404': { description: 'Not found' } },
      },
    },
    '/api/bookings/mine': {
      get: {
        tags: ['Bookings'],
        summary: 'List authenticated user reservations (strictly user_id ownership)',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        responses: { '200': { description: 'User bookings' }, '401': { description: 'Unauthorized' } },
      },
    },
    '/api/bookings/{idOrRef}': {
      get: {
        tags: ['Bookings'],
        summary: 'Retrieve a booking by ID or reference code (admin, owner, or X-Booking-Token)',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }, { bookingToken: [] }],
        parameters: [{ name: 'idOrRef', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Booking detail' }, '401': { description: 'Unauthorized' }, '403': { description: 'Forbidden' } },
      },
      patch: {
        tags: ['Bookings'],
        summary: 'Modify a confirmed booking inside a PostgreSQL transaction',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }, { bookingToken: [] }],
        parameters: [{ name: 'idOrRef', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { $ref: '#/components/schemas/ModifyBookingRequest' } } },
        },
        responses: {
          '200': { description: 'Updated booking' },
          '409': { description: 'BOOKING_CONFLICT or INVALID_STATUS_TRANSITION' },
        },
      },
    },
    '/api/bookings/{idOrRef}/check-in': {
      patch: {
        tags: ['Bookings'],
        summary: 'Check in a confirmed reservation (admin: confirmed -> checked_in)',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        parameters: [{ name: 'idOrRef', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Checked in' }, '409': { description: 'INVALID_STATUS_TRANSITION' } },
      },
    },
    '/api/bookings/{idOrRef}/check-out': {
      patch: {
        tags: ['Bookings'],
        summary: 'Check out a checked-in reservation (admin: checked_in -> checked_out)',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        parameters: [{ name: 'idOrRef', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Checked out' }, '409': { description: 'INVALID_STATUS_TRANSITION' } },
      },
    },
    '/api/bookings/{idOrRef}/cancel': {
      patch: {
        tags: ['Bookings'],
        summary: 'Cancel a confirmed booking and release dates immediately',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }, { bookingToken: [] }],
        parameters: [{ name: 'idOrRef', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { '200': { description: 'Cancelled' }, '409': { description: 'ALREADY_CANCELLED or INVALID_STATUS_TRANSITION' } },
      },
    },
    '/api/admin/stats': {
      get: {
        tags: ['Admin'],
        summary: 'Live PostgreSQL KPI aggregates & 5 most recent reservations',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        responses: { '200': { description: 'Admin stats' } },
      },
    },
    '/api/admin/customers': {
      get: {
        tags: ['Admin'],
        summary: 'Paginated guest accounts with live booking counts & spend',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        responses: { '200': { description: 'Customer list' } },
      },
    },
    '/api/admin/audit-logs': {
      get: {
        tags: ['Admin'],
        summary: 'Paginated immutable audit trail',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        responses: { '200': { description: 'Audit logs' } },
      },
    },
    '/api/admin/bookings/export': {
      get: {
        tags: ['Admin'],
        summary: 'Download filtered bookings as formula-safe RFC 4180 CSV',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        responses: { '200': { description: 'text/csv download' } },
      },
    },
    '/api/events': {
      get: {
        tags: ['Events'],
        summary: 'Public SSE stream emitting zero-PII availability/room invalidation signals',
        responses: { '200': { description: 'text/event-stream' } },
      },
    },
    '/api/admin/events': {
      get: {
        tags: ['Events'],
        summary: 'Admin-only SSE stream emitting bookings, stats, rooms & audit invalidation signals',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        responses: { '200': { description: 'text/event-stream' } },
      },
    },
  },
} as const;
