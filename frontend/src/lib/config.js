// Web addresses of every microservice.
//
// With NEXT_PUBLIC_API_URL set, EVERY call goes through the API Gateway (services/api-gateway), which forwards it
// to the right service. Without it, each service is called directly on its own port (handy for working on one service).
const API_URL = process.env.NEXT_PUBLIC_API_URL;
const pick = (direct, local) => API_URL || direct || local;

export const SERVICE_URLS = {
  auth: pick(process.env.NEXT_PUBLIC_AUTH_SERVICE_URL, 'http://localhost:4001'),
  registration: pick(process.env.NEXT_PUBLIC_REGISTRATION_SERVICE_URL, 'http://localhost:4011'),
  notifications: pick(process.env.NEXT_PUBLIC_NOTIFICATIONS_SERVICE_URL, 'http://localhost:4012'),
  users: pick(process.env.NEXT_PUBLIC_USERS_SERVICE_URL, 'http://localhost:4002'),
  children: pick(process.env.NEXT_PUBLIC_CHILDREN_SERVICE_URL, 'http://localhost:4003'),
  attendance: pick(process.env.NEXT_PUBLIC_ATTENDANCE_SERVICE_URL, 'http://localhost:4004'),
  meals: pick(process.env.NEXT_PUBLIC_MEALS_SERVICE_URL, 'http://localhost:4005'),
  naps: pick(process.env.NEXT_PUBLIC_NAPS_SERVICE_URL, 'http://localhost:4006'),
  messaging: pick(process.env.NEXT_PUBLIC_MESSAGING_SERVICE_URL, 'http://localhost:4007'),
  reports: pick(process.env.NEXT_PUBLIC_REPORTS_SERVICE_URL, 'http://localhost:4008'),
  activities: pick(process.env.NEXT_PUBLIC_ACTIVITIES_SERVICE_URL, 'http://localhost:4009'),
  learning: pick(process.env.NEXT_PUBLIC_LEARNING_SERVICE_URL, 'http://localhost:4010'),
};
