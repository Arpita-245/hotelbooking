export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Aurelia Grand Hotel API',
    version: '1.0.0',
    description:
      'Local REST API powering Aurelia Grand Hotel room catalog, real-time availability, transactional double-booking-safe reservations, JWT access/refresh sessions, audit logging, SSE live updates, and admin operations. Booking statuses use lowercase snake_case (`confirmed`, `checked_in`, `checked_out`, `cancelled`) to preserve backwards compatibility. Only `status` and `sortDir` query filters are normalized case-insensitively; `roomType`, `entityType`, and `sortBy` are case-sensitive.',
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
      refreshCookieAuth: { type: 'apiKey', in: 'cookie', name: 'agh_refresh' },
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      bookingToken: { type: 'apiKey', in: 'header', name: 'X-Booking-Token' },
    },
    schemas: {
      ErrorResponse: {
        type: 'object',
        required: ['error'],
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
                  'INVALID_CREDENTIALS',
                  'FORBIDDEN',
                  'NOT_FOUND',
                  'ROOM_UNAVAILABLE',
                  'BOOKING_CONFLICT',
                  'ALREADY_CANCELLED',
                  'INVALID_STATUS_TRANSITION',
                  'EMAIL_EXISTS',
                  'ROOM_HAS_BOOKINGS',
                  'RATE_LIMITED',
                  'SERVICE_UNAVAILABLE',
                  'GATEWAY_TIMEOUT',
                  'INTERNAL_ERROR',
                ],
              },
              message: { type: 'string' },
              requestId: { type: 'string' },
              details: {
                type: 'object',
                additionalProperties: { type: 'array', items: { type: 'string' } },
              },
            },
          },
        },
      },
      ApiMeta: {
        type: 'object',
        properties: {
          count: { type: 'integer' },
          total: { type: 'integer' },
          page: { type: 'integer' },
          limit: { type: 'integer' },
          totalPages: { type: 'integer' },
          token: { type: 'string', description: 'Access JWT returned alongside HttpOnly cookie.' },
          bookingToken: { type: 'string', description: 'Scoped X-Booking-Token JWT for guest folio/cancel.' },
        },
      },
      AuthUser: {
        type: 'object',
        required: ['id', 'fullName', 'email', 'role'],
        properties: {
          id: { type: 'integer' },
          fullName: { type: 'string' },
          email: { type: 'string', format: 'email' },
          phone: { type: 'string', nullable: true },
          role: { type: 'string', enum: ['guest', 'admin'] },
        },
      },
      RegisterRequest: {
        type: 'object',
        required: ['fullName', 'email', 'password'],
        properties: {
          fullName: { type: 'string', minLength: 2, maxLength: 120 },
          email: { type: 'string', format: 'email', maxLength: 255 },
          password: {
            type: 'string',
            minLength: 8,
            maxLength: 128,
            description: 'Must be at least 8 characters, at most 128 characters, and at most 72 UTF-8 bytes.',
          },
          phone: { type: 'string', maxLength: 40, nullable: true },
        },
      },
      LoginRequest: {
        type: 'object',
        required: ['email', 'password'],
        properties: {
          email: { type: 'string', format: 'email', maxLength: 255 },
          password: { type: 'string', minLength: 1, maxLength: 128, description: 'At most 72 UTF-8 bytes.' },
        },
      },
      RefreshRequest: {
        type: 'object',
        properties: {
          refreshToken: { type: 'string', description: 'Optional fallback when `agh_refresh` cookie is not sent.' },
        },
      },
      UpdateProfileRequest: {
        type: 'object',
        minProperties: 1,
        properties: {
          fullName: { type: 'string', minLength: 2, maxLength: 120 },
          phone: { type: 'string', maxLength: 40, nullable: true },
        },
      },
      ChangePasswordRequest: {
        type: 'object',
        required: ['currentPassword', 'newPassword'],
        properties: {
          currentPassword: { type: 'string', minLength: 1, maxLength: 128 },
          newPassword: {
            type: 'string',
            minLength: 8,
            maxLength: 128,
            description: 'Must differ from currentPassword and be at most 72 UTF-8 bytes.',
          },
        },
      },
      Room: {
        type: 'object',
        required: ['id', 'name', 'roomType', 'pricePerNight', 'description', 'imageUrl', 'maxGuests', 'amenities', 'isAvailable'],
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
      CreateRoomRequest: {
        type: 'object',
        required: ['name', 'roomType', 'pricePerNight', 'description', 'imageUrl', 'maxGuests'],
        properties: {
          name: { type: 'string', minLength: 2, maxLength: 120 },
          roomType: { type: 'string', enum: ['Single', 'Double', 'Deluxe', 'Suite', 'Family'] },
          pricePerNight: { type: 'number', exclusiveMinimum: 0, maximum: 100000 },
          description: { type: 'string', minLength: 10, maxLength: 2000 },
          imageUrl: { type: 'string', maxLength: 500, description: 'Relative path starting with / or http(s) URL.' },
          maxGuests: { type: 'integer', minimum: 1, maximum: 12 },
          amenities: { type: 'array', maxItems: 20, items: { type: 'string', minLength: 1, maxLength: 60 } },
          isAvailable: { type: 'boolean', default: true },
        },
      },
      UpdateRoomRequest: {
        type: 'object',
        minProperties: 1,
        properties: {
          name: { type: 'string', minLength: 2, maxLength: 120 },
          roomType: { type: 'string', enum: ['Single', 'Double', 'Deluxe', 'Suite', 'Family'] },
          pricePerNight: { type: 'number', exclusiveMinimum: 0, maximum: 100000 },
          description: { type: 'string', minLength: 10, maxLength: 2000 },
          imageUrl: { type: 'string', maxLength: 500 },
          maxGuests: { type: 'integer', minimum: 1, maximum: 12 },
          amenities: { type: 'array', maxItems: 20, items: { type: 'string', minLength: 1, maxLength: 60 } },
          isAvailable: { type: 'boolean' },
        },
      },
      Booking: {
        type: 'object',
        required: ['id', 'referenceCode', 'roomId', 'customerName', 'customerEmail', 'checkInDate', 'checkOutDate', 'guests', 'nights', 'pricePerNightSnapshot', 'totalAmount', 'status'],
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
          roomId: { type: 'integer', minimum: 1, maximum: 2147483647 },
          customerName: { type: 'string', minLength: 2, maxLength: 120 },
          customerEmail: { type: 'string', format: 'email', maxLength: 255 },
          checkInDate: { type: 'string', format: 'date', description: 'UTC today or later; max 30 nights.' },
          checkOutDate: { type: 'string', format: 'date' },
          guests: { type: 'integer', minimum: 1, maximum: 32767 },
          specialRequests: { type: 'string', maxLength: 500, nullable: true },
        },
      },
      ModifyBookingRequest: {
        type: 'object',
        minProperties: 1,
        properties: {
          roomId: { type: 'integer', minimum: 1, maximum: 2147483647 },
          checkInDate: { type: 'string', format: 'date' },
          checkOutDate: { type: 'string', format: 'date' },
          guests: { type: 'integer', minimum: 1, maximum: 32767 },
          specialRequests: { type: 'string', maxLength: 500, nullable: true },
        },
      },
      LookupBookingRequest: {
        type: 'object',
        required: ['referenceCode', 'customerEmail'],
        properties: {
          referenceCode: { type: 'string', minLength: 6, maxLength: 24 },
          customerEmail: { type: 'string', format: 'email', maxLength: 255 },
        },
      },
      AdminStats: {
        type: 'object',
        properties: {
          totalRooms: { type: 'integer' },
          availableRooms: { type: 'integer', description: 'Count of active rooms (`is_available = TRUE`), including currently occupied rooms.' },
          inactiveRooms: { type: 'integer' },
          occupiedRooms: { type: 'integer', description: 'Distinct rooms with a `checked_in` reservation.' },
          totalBookings: { type: 'integer' },
          confirmedBookings: { type: 'integer' },
          checkedInBookings: { type: 'integer' },
          checkedOutBookings: { type: 'integer' },
          cancelledBookings: { type: 'integer' },
          totalRevenue: { type: 'number', description: 'Sum of `confirmed`, `checked_in`, and `checked_out` booking totals.' },
          confirmedValue: { type: 'number', description: 'Sum of `confirmed` booking totals only.' },
          cancelledValue: { type: 'number' },
          cancellationRate: { type: 'number' },
          totalCustomers: { type: 'integer', description: 'Registered guest accounts (`role = guest`).' },
          recentBookings: { type: 'array', items: { $ref: '#/components/schemas/Booking' } },
        },
      },
      AdminCustomer: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          fullName: { type: 'string' },
          email: { type: 'string', format: 'email' },
          phone: { type: 'string', nullable: true },
          bookingCount: { type: 'integer' },
          confirmedCount: { type: 'integer', description: 'Non-cancelled bookings (`confirmed`, `checked_in`, `checked_out`).' },
          cancelledCount: { type: 'integer' },
          totalSpent: { type: 'number' },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      AuditLogEntry: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          requestId: { type: 'string', nullable: true },
          actorUserId: { type: 'integer', nullable: true },
          actorEmail: { type: 'string', nullable: true },
          actorName: { type: 'string', nullable: true },
          actorRole: { type: 'string', nullable: true },
          action: { type: 'string' },
          entityType: { type: 'string' },
          entityId: { type: 'string', nullable: true },
          metadata: { type: 'object', additionalProperties: true },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
    },
  },
  paths: {
    '/api/health': {
      get: {
        tags: ['System'],
        summary: 'API & PostgreSQL health check',
        responses: {
          '200': {
            description: 'Healthy',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    data: {
                      type: 'object',
                      properties: { status: { type: 'string', example: 'ok' }, database: { type: 'string', example: 'connected' } },
                    },
                  },
                },
              },
            },
          },
          '503': { description: 'Database disconnected', content: { 'application/json': { schema: { type: 'object', properties: { data: { type: 'object', properties: { status: { type: 'string', example: 'error' }, database: { type: 'string', example: 'disconnected' } } } } } } } },
        },
      },
    },
    '/api/docs/': {
      get: {
        tags: ['System'],
        summary: 'Interactive Swagger UI documentation',
        responses: { '200': { description: 'HTML Swagger UI page' } },
      },
    },
    '/api/docs/openapi.json': {
      get: {
        tags: ['System'],
        summary: 'Raw OpenAPI 3.0.3 JSON specification',
        responses: { '200': { description: 'OpenAPI JSON document' } },
      },
    },
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register guest account',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/RegisterRequest' } } } },
        responses: {
          '201': { description: 'Registered; sets HttpOnly access (15m) & refresh (7d) cookies', content: { 'application/json': { schema: { type: 'object', properties: { data: { $ref: '#/components/schemas/AuthUser' }, meta: { $ref: '#/components/schemas/ApiMeta' } } } } } },
          '400': { description: 'VALIDATION_ERROR', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '409': { description: 'EMAIL_EXISTS', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '429': { description: 'RATE_LIMITED', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Authenticate user and issue access + refresh session',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/LoginRequest' } } } },
        responses: {
          '200': { description: 'Signed in', content: { 'application/json': { schema: { type: 'object', properties: { data: { $ref: '#/components/schemas/AuthUser' }, meta: { $ref: '#/components/schemas/ApiMeta' } } } } } },
          '400': { description: 'VALIDATION_ERROR', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '401': { description: 'Invalid credentials', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '429': { description: 'RATE_LIMITED', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },
    '/api/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Rotate refresh token atomically and issue fresh 15m access token',
        security: [{ refreshCookieAuth: [] }],
        requestBody: { required: false, content: { 'application/json': { schema: { $ref: '#/components/schemas/RefreshRequest' } } } },
        responses: {
          '200': { description: 'Refreshed session', content: { 'application/json': { schema: { type: 'object', properties: { data: { $ref: '#/components/schemas/AuthUser' }, meta: { $ref: '#/components/schemas/ApiMeta' } } } } } },
          '401': { description: 'Expired, revoked, or raced refresh token', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '429': { description: 'RATE_LIMITED', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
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
        responses: {
          '200': { description: 'All sessions revoked', content: { 'application/json': { schema: { type: 'object', properties: { data: { type: 'object', properties: { ok: { type: 'boolean' }, revokedSessions: { type: 'integer' } } } } } } } },
          '401': { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Get authenticated user profile',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        responses: {
          '200': { description: 'Current user', content: { 'application/json': { schema: { type: 'object', properties: { data: { $ref: '#/components/schemas/AuthUser' } } } } } },
          '401': { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },
    '/api/auth/profile': {
      patch: {
        tags: ['Auth'],
        summary: 'Update authenticated user fullName / phone',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/UpdateProfileRequest' } } } },
        responses: {
          '200': { description: 'Updated profile', content: { 'application/json': { schema: { type: 'object', properties: { data: { $ref: '#/components/schemas/AuthUser' } } } } } },
          '400': { description: 'VALIDATION_ERROR', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '401': { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '404': { description: 'Not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },
    '/api/auth/change-password': {
      post: {
        tags: ['Auth'],
        summary: 'Change password transactionally and revoke all prior sessions',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/ChangePasswordRequest' } } } },
        responses: {
          '200': { description: 'Password changed; fresh session issued', content: { 'application/json': { schema: { type: 'object', properties: { data: { $ref: '#/components/schemas/AuthUser' }, meta: { $ref: '#/components/schemas/ApiMeta' } } } } } },
          '400': { description: 'VALIDATION_ERROR', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '401': { description: 'INVALID_CREDENTIALS (wrong current password) or UNAUTHORIZED (session expired)', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '404': { description: 'Not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '429': { description: 'RATE_LIMITED', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },
    '/api/rooms': {
      get: {
        tags: ['Rooms'],
        summary: 'List rooms with filters & live date availability (zero PII)',
        description: 'When specifying `checkIn`, `checkOut` is also required (and vice versa). `checkIn` must be UTC today or later, and stays cannot exceed 30 nights.',
        parameters: [
          { name: 'roomType', in: 'query', schema: { type: 'string', enum: ['Single', 'Double', 'Deluxe', 'Suite', 'Family'] } },
          { name: 'minPrice', in: 'query', schema: { type: 'number', minimum: 0, maximum: 99999999.99 } },
          { name: 'maxPrice', in: 'query', schema: { type: 'number', minimum: 0, maximum: 99999999.99 } },
          { name: 'guests', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 12 } },
          { name: 'search', in: 'query', schema: { type: 'string', maxLength: 100 } },
          { name: 'checkIn', in: 'query', schema: { type: 'string', format: 'date' }, description: 'UTC today or later.' },
          { name: 'checkOut', in: 'query', schema: { type: 'string', format: 'date' }, description: 'After `checkIn`; maximum 30 nights.' },
          { name: 'includeUnavailable', in: 'query', schema: { type: 'string', enum: ['true', 'false'] }, description: 'Admin only' },
        ],
        responses: {
          '200': { description: 'Room list', content: { 'application/json': { schema: { type: 'object', properties: { data: { type: 'array', items: { $ref: '#/components/schemas/Room' } }, meta: { $ref: '#/components/schemas/ApiMeta' } } } } } },
          '400': { description: 'VALIDATION_ERROR', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
      post: {
        tags: ['Rooms'],
        summary: 'Create a new room (admin)',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/CreateRoomRequest' } } } },
        responses: {
          '201': { description: 'Room created', content: { 'application/json': { schema: { type: 'object', properties: { data: { $ref: '#/components/schemas/Room' } } } } } },
          '400': { description: 'VALIDATION_ERROR', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '401': { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '403': { description: 'Forbidden', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },
    '/api/rooms/{id}': {
      get: {
        tags: ['Rooms'],
        summary: 'Get room detail + non-PII upcoming occupied date windows',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer', minimum: 1, maximum: 2147483647 } }],
        responses: {
          '200': { description: 'Room detail', content: { 'application/json': { schema: { type: 'object', properties: { data: { $ref: '#/components/schemas/RoomDetail' } } } } } },
          '400': { description: 'VALIDATION_ERROR', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '404': { description: 'Not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
      patch: {
        tags: ['Rooms'],
        summary: 'Update room details, pricing, image URL, or availability (admin)',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer', minimum: 1, maximum: 2147483647 } }],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/UpdateRoomRequest' } } } },
        responses: {
          '200': { description: 'Room updated', content: { 'application/json': { schema: { type: 'object', properties: { data: { $ref: '#/components/schemas/Room' } } } } } },
          '400': { description: 'VALIDATION_ERROR', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '401': { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '403': { description: 'Forbidden', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '404': { description: 'Not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
      delete: {
        tags: ['Rooms'],
        summary: 'Delete an unbooked room (admin)',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer', minimum: 1, maximum: 2147483647 } }],
        responses: {
          '200': { description: 'Deleted' },
          '400': { description: 'VALIDATION_ERROR', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '401': { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '403': { description: 'Forbidden', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '404': { description: 'Not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '409': { description: 'ROOM_HAS_BOOKINGS', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },
    '/api/bookings': {
      post: {
        tags: ['Bookings'],
        summary: 'Create a booking atomically with server-side pricing & double-booking guard',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/CreateBookingRequest' } } } },
        responses: {
          '201': { description: 'Confirmed booking + scoped X-Booking-Token', content: { 'application/json': { schema: { type: 'object', properties: { data: { $ref: '#/components/schemas/Booking' }, meta: { $ref: '#/components/schemas/ApiMeta' } } } } } },
          '400': { description: 'VALIDATION_ERROR or CAPACITY_EXCEEDED', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '404': { description: 'Selected room not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '409': { description: 'BOOKING_CONFLICT or ROOM_UNAVAILABLE', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '429': { description: 'RATE_LIMITED', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
      get: {
        tags: ['Bookings'],
        summary: 'List all bookings with search, status filter, sort & pagination (admin)',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string', maxLength: 120 } },
          { name: 'email', in: 'query', schema: { type: 'string', maxLength: 255 } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['confirmed', 'checked_in', 'checked_out', 'cancelled'] }, description: 'Case-insensitive.' },
          { name: 'sortBy', in: 'query', schema: { type: 'string', enum: ['createdAt', 'checkInDate', 'totalAmount', 'status'], default: 'createdAt' } },
          { name: 'sortDir', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'], default: 'desc' }, description: 'Case-insensitive.' },
          { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 10000 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 5000 }, description: 'Values above 200 are clamped to 200 on list queries; defaults to 20 when `page` is supplied.' },
        ],
        responses: {
          '200': { description: 'Bookings list', content: { 'application/json': { schema: { type: 'object', properties: { data: { type: 'array', items: { $ref: '#/components/schemas/Booking' } }, meta: { $ref: '#/components/schemas/ApiMeta' } } } } } },
          '400': { description: 'VALIDATION_ERROR', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '401': { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '403': { description: 'Forbidden', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },
    '/api/bookings/lookup': {
      post: {
        tags: ['Bookings'],
        summary: 'Case-insensitive referenceCode + customerEmail lookup issuing X-Booking-Token',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/LookupBookingRequest' } } } },
        responses: {
          '200': { description: 'Booking + bookingToken', content: { 'application/json': { schema: { type: 'object', properties: { data: { $ref: '#/components/schemas/Booking' }, meta: { $ref: '#/components/schemas/ApiMeta' } } } } } },
          '400': { description: 'VALIDATION_ERROR', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '404': { description: 'Not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '429': { description: 'RATE_LIMITED', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },
    '/api/bookings/mine': {
      get: {
        tags: ['Bookings'],
        summary: 'List authenticated user reservations (strictly user_id ownership)',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        responses: {
          '200': { description: 'User bookings', content: { 'application/json': { schema: { type: 'object', properties: { data: { type: 'array', items: { $ref: '#/components/schemas/Booking' } }, meta: { $ref: '#/components/schemas/ApiMeta' } } } } } },
          '401': { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },
    '/api/bookings/{idOrRef}': {
      get: {
        tags: ['Bookings'],
        summary: 'Retrieve a booking by ID or reference code (admin, owner, or X-Booking-Token)',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }, { bookingToken: [] }],
        parameters: [{ name: 'idOrRef', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Booking detail', content: { 'application/json': { schema: { type: 'object', properties: { data: { $ref: '#/components/schemas/Booking' } } } } } },
          '400': { description: 'VALIDATION_ERROR', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '401': { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '403': { description: 'Forbidden', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '404': { description: 'Not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '429': { description: 'RATE_LIMITED', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
      patch: {
        tags: ['Bookings'],
        summary: 'Modify a confirmed booking inside a PostgreSQL transaction',
        description: 'Resulting `checkInDate` (whether updated or unchanged) must be UTC today or later; stays cannot exceed 30 nights.',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }, { bookingToken: [] }],
        parameters: [{ name: 'idOrRef', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/ModifyBookingRequest' } } } },
        responses: {
          '200': { description: 'Updated booking', content: { 'application/json': { schema: { type: 'object', properties: { data: { $ref: '#/components/schemas/Booking' } } } } } },
          '400': { description: 'VALIDATION_ERROR or CAPACITY_EXCEEDED', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '401': { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '403': { description: 'Forbidden', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '404': { description: 'Not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '409': { description: 'BOOKING_CONFLICT, ROOM_UNAVAILABLE, or INVALID_STATUS_TRANSITION', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '429': { description: 'RATE_LIMITED', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },
    '/api/bookings/{idOrRef}/check-in': {
      patch: {
        tags: ['Bookings'],
        summary: 'Check in a confirmed reservation during the reserved stay (admin: confirmed -> checked_in)',
        description: 'Validates booking status under a `FOR UPDATE` row lock and requires UTC today to fall within `[checkInDate, checkOutDate)`.',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        parameters: [{ name: 'idOrRef', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Checked in', content: { 'application/json': { schema: { type: 'object', properties: { data: { $ref: '#/components/schemas/Booking' } } } } } },
          '400': { description: 'VALIDATION_ERROR', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '401': { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '403': { description: 'Forbidden', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '404': { description: 'Not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '409': { description: 'INVALID_STATUS_TRANSITION (not confirmed, or UTC today is outside `[checkInDate, checkOutDate)`)', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },
    '/api/bookings/{idOrRef}/check-out': {
      patch: {
        tags: ['Bookings'],
        summary: 'Check out a checked-in reservation (admin: checked_in -> checked_out)',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        parameters: [{ name: 'idOrRef', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Checked out', content: { 'application/json': { schema: { type: 'object', properties: { data: { $ref: '#/components/schemas/Booking' } } } } } },
          '400': { description: 'VALIDATION_ERROR', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '401': { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '403': { description: 'Forbidden', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '404': { description: 'Not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '409': { description: 'INVALID_STATUS_TRANSITION', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },
    '/api/bookings/{idOrRef}/cancel': {
      patch: {
        tags: ['Bookings'],
        summary: 'Cancel a confirmed booking and release dates immediately',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }, { bookingToken: [] }],
        parameters: [{ name: 'idOrRef', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': { description: 'Cancelled', content: { 'application/json': { schema: { type: 'object', properties: { data: { $ref: '#/components/schemas/Booking' } } } } } },
          '400': { description: 'VALIDATION_ERROR', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '401': { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '403': { description: 'Forbidden', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '404': { description: 'Not found', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '409': { description: 'ALREADY_CANCELLED or INVALID_STATUS_TRANSITION', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '429': { description: 'RATE_LIMITED', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },
    '/api/admin/stats': {
      get: {
        tags: ['Admin'],
        summary: 'Live PostgreSQL KPI aggregates & 5 most recent reservations',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        responses: {
          '200': { description: 'Admin stats', content: { 'application/json': { schema: { type: 'object', properties: { data: { $ref: '#/components/schemas/AdminStats' } } } } } },
          '401': { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '403': { description: 'Forbidden', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },
    '/api/admin/customers': {
      get: {
        tags: ['Admin'],
        summary: 'Paginated guest accounts with live booking counts & spend',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string', maxLength: 120 } },
          { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 10000, default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 } },
        ],
        responses: {
          '200': { description: 'Customer list', content: { 'application/json': { schema: { type: 'object', properties: { data: { type: 'array', items: { $ref: '#/components/schemas/AdminCustomer' } }, meta: { $ref: '#/components/schemas/ApiMeta' } } } } } },
          '400': { description: 'VALIDATION_ERROR', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '401': { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '403': { description: 'Forbidden', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },
    '/api/admin/audit-logs': {
      get: {
        tags: ['Admin'],
        summary: 'Paginated immutable audit trail',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        parameters: [
          { name: 'action', in: 'query', schema: { type: 'string', maxLength: 80 } },
          { name: 'entityType', in: 'query', schema: { type: 'string', enum: ['booking', 'room', 'user', 'auth'] } },
          { name: 'search', in: 'query', schema: { type: 'string', maxLength: 120 } },
          { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 10000, default: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 25 } },
        ],
        responses: {
          '200': { description: 'Audit logs', content: { 'application/json': { schema: { type: 'object', properties: { data: { type: 'array', items: { $ref: '#/components/schemas/AuditLogEntry' } }, meta: { $ref: '#/components/schemas/ApiMeta' } } } } } },
          '400': { description: 'VALIDATION_ERROR', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '401': { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '403': { description: 'Forbidden', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },
    '/api/admin/bookings/export': {
      get: {
        tags: ['Admin'],
        summary: 'Download filtered bookings as formula-safe RFC 4180 CSV (max 5,000 rows)',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        parameters: [
          { name: 'search', in: 'query', schema: { type: 'string', maxLength: 120 } },
          { name: 'email', in: 'query', schema: { type: 'string', maxLength: 255 } },
          { name: 'status', in: 'query', schema: { type: 'string', enum: ['confirmed', 'checked_in', 'checked_out', 'cancelled'] } },
          { name: 'sortBy', in: 'query', schema: { type: 'string', enum: ['createdAt', 'checkInDate', 'totalAmount', 'status'], default: 'createdAt' } },
          { name: 'sortDir', in: 'query', schema: { type: 'string', enum: ['asc', 'desc'], default: 'desc' } },
        ],
        responses: {
          '200': {
            description: 'CSV download (`X-Export-Row-Count`, `X-Export-Truncated` headers included)',
            headers: {
              'Content-Disposition': { schema: { type: 'string', example: 'attachment; filename="aurelia-bookings.csv"' } },
              'X-Export-Row-Count': { schema: { type: 'string' } },
              'X-Export-Truncated': { schema: { type: 'string', enum: ['true', 'false'] } },
            },
            content: { 'text/csv': { schema: { type: 'string' } } },
          },
          '400': { description: 'VALIDATION_ERROR', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '401': { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '403': { description: 'Forbidden', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },
    '/api/events': {
      get: {
        tags: ['Events'],
        summary: 'Public SSE stream emitting zero-PII availability/room invalidation signals',
        description: 'Emits `connected`, `availability.changed`, and `rooms.changed` events.',
        responses: {
          '200': { description: 'text/event-stream', content: { 'text/event-stream': { schema: { type: 'string' } } } },
          '503': { description: 'Connection cap reached', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },
    '/api/admin/events': {
      get: {
        tags: ['Events'],
        summary: 'Admin-only SSE stream emitting bookings, stats, rooms & audit invalidation signals',
        description: 'Emits `connected`, `bookings.changed`, `stats.changed`, `rooms.changed`, and `audit.changed` events.',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
        responses: {
          '200': { description: 'text/event-stream', content: { 'text/event-stream': { schema: { type: 'string' } } } },
          '401': { description: 'Unauthorized', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '403': { description: 'Forbidden', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
          '503': { description: 'Connection cap reached', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } },
        },
      },
    },
  },
} as const;