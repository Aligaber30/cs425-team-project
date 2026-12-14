// Web addresses of every microservice. Each one is read from an environment variable
// (see .env.example). Locally every service runs on its own port.
export const SERVICE_URLS = {
  auth: process.env.NEXT_PUBLIC_AUTH_SERVICE_URL || 'http://localhost:4001',
  registration: process.env.NEXT_PUBLIC_REGISTRATION_SERVICE_URL || 'http://localhost:4011',
  users: process.env.NEXT_PUBLIC_USERS_SERVICE_URL || 'http://localhost:4002',
  children: process.env.NEXT_PUBLIC_CHILDREN_SERVICE_URL || 'http://localhost:4003',
  attendance: process.env.NEXT_PUBLIC_ATTENDANCE_SERVICE_URL || 'http://localhost:4004',
  meals: process.env.NEXT_PUBLIC_MEALS_SERVICE_URL || 'http://localhost:4005',
  naps: process.env.NEXT_PUBLIC_NAPS_SERVICE_URL || 'http://localhost:4006',
  messaging: process.env.NEXT_PUBLIC_MESSAGING_SERVICE_URL || 'http://localhost:4007',
  reports: process.env.NEXT_PUBLIC_REPORTS_SERVICE_URL || 'http://localhost:4008',
  activities: process.env.NEXT_PUBLIC_ACTIVITIES_SERVICE_URL || 'http://localhost:4009',
  learning: process.env.NEXT_PUBLIC_LEARNING_SERVICE_URL || 'http://localhost:4010',
};
