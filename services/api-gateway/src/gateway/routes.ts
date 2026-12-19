// The ONE place that says which service answers which address.
//
// A request to  <gateway>/children/123  is forwarded, unchanged, to  <CHILDREN_SERVICE_URL>/children/123.
// To plug in your own service: add a line here with the first part of your URLs ("prefixes")
// and the name of the environment variable that holds your service's address.
export interface GatewayRoute {
  /** Name shown in /health and in error messages. */
  service: string;
  /** First part of the address, for example "/children". */
  prefixes: string[];
  /** Environment variable with the service address. */
  envVar: string;
  /** Address to use on a laptop when the variable is not set. */
  defaultUrl: string;
  /** If true, the gateway reports "degraded" when this service is down. */
  required: boolean;
  /** Prefixes whose requests stay open a long time (Socket.IO). No time limit, no rate limit, and WebSocket upgrades are forwarded too. */
  longLivedPrefixes?: string[];
}

export const GATEWAY_ROUTES: GatewayRoute[] = [
  { service: 'auth-service', prefixes: ['/auth'], envVar: 'AUTH_SERVICE_URL', defaultUrl: 'http://localhost:4001', required: true },
  { service: 'users-service', prefixes: ['/users'], envVar: 'USERS_SERVICE_URL', defaultUrl: 'http://localhost:4002', required: true },
  { service: 'registration-service', prefixes: ['/registrations'], envVar: 'REGISTRATION_SERVICE_URL', defaultUrl: 'http://localhost:4011', required: true },
  // notifications-service also serves the live admin alert (Server-Sent Events) at /notifications/stream.
  { service: 'notifications-service', prefixes: ['/notifications'], envVar: 'NOTIFICATIONS_SERVICE_URL', defaultUrl: 'http://localhost:4012', required: false },
  { service: 'children-service', prefixes: ['/children'], envVar: 'CHILDREN_SERVICE_URL', defaultUrl: 'http://localhost:4003', required: true },
  // Teammates: change the prefixes below to the paths your service really uses.
  // attendance-service also serves the live attendance feed (Socket.IO) at /socket.io.
  { service: 'attendance-service', prefixes: ['/attendance', '/socket.io'], longLivedPrefixes: ['/socket.io'], envVar: 'ATTENDANCE_SERVICE_URL', defaultUrl: 'http://localhost:4004', required: false },
  { service: 'meals-service', prefixes: ['/meals'], envVar: 'MEALS_SERVICE_URL', defaultUrl: 'http://localhost:4005', required: false },
  { service: 'naps-service', prefixes: ['/naps'], envVar: 'NAPS_SERVICE_URL', defaultUrl: 'http://localhost:4006', required: false },
  // messaging-service also serves the live chat (Socket.IO) at /messages/socket.io.
  { service: 'messaging-service', prefixes: ['/messages'], longLivedPrefixes: ['/messages/socket.io'], envVar: 'MESSAGING_SERVICE_URL', defaultUrl: 'http://localhost:4007', required: false },
  { service: 'reports-service', prefixes: ['/reports', '/announcements'], envVar: 'REPORTS_SERVICE_URL', defaultUrl: 'http://localhost:4008', required: false },
  { service: 'activities-service', prefixes: ['/activities'], envVar: 'ACTIVITIES_SERVICE_URL', defaultUrl: 'http://localhost:4009', required: false },
  { service: 'learning-service', prefixes: ['/lessons', '/grades'], envVar: 'LEARNING_SERVICE_URL', defaultUrl: 'http://localhost:4010', required: false },
];
