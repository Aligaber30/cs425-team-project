// Integration check through the API Gateway: children-service, gateway routing and the shared JWT.
// Needs the whole stack running, the demo accounts from docs/ali/README.md and JWT_SECRET in the environment.
// It stops and starts children-service and meals-service (Windows: netstat and taskkill), so run it on a test machine.
import { execSync, spawn } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { check, sleep, results } from './lib.mjs';
const GW = process.env.GATEWAY_URL || 'http://localhost:4000';
const SECRET = process.env.JWT_SECRET; // the same secret as in every service's .env
if (!SECRET) throw new Error('Set JWT_SECRET to the secret the services use');
const ROOT = fileURLToPath(new URL('../../../services', import.meta.url));
const killPort = (port) => { const out = execSync(`netstat -ano | findstr :${port} | findstr LISTENING`, { encoding: 'utf8' }); execSync(`taskkill /PID ${out.trim().split(/\s+/).pop()} /F`, { stdio: 'ignore' }); };
const startSvc = (dir) => spawn('node', ['dist/main'], { cwd: `${ROOT}/${dir}`, detached: true, stdio: 'ignore' }).unref();
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const sign = (payload, secret = SECRET) => { const h = b64({ alg: 'HS256', typ: 'JWT' }), p = b64(payload); return `${h}.${p}.${createHmac('sha256', secret).update(`${h}.${p}`).digest('base64url')}`; };
const call = async (method, path, { token, body, headers = {}, base = GW } = {}) => {
  const res = await fetch(`${base}${path}`, { method, headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
  let json = null; try { json = await res.json(); } catch {}
  return { status: res.status, body: json, headers: res.headers };
};
const login = async (email, password) => (await call('POST', '/auth/login', { body: { email, password } })).body.token;
const T = await login('noor@demo.local', 'Demo-Teacher-123'), MONA = await login('mona@demo.local', 'Demo-Parent-123'), SARA = await login('sara@demo.local', 'Demo-Parent-123'), ADMIN = await login('admin@demo.local', 'Demo-Admin-123');
const kids = (await call('GET', '/children', { token: T })).body;
const LINA = kids.find((c) => c.name === 'Lina')._id, YARA = kids.find((c) => c.name === 'Yara')._id, GHOST = 'ffffffffffffffffffffffff';
const meal = (childId) => ({ childId, mealType: 'lunch', food: 'Integration lunch', amount: 'all' });

console.log('\n== A. Children Service integration (through the gateway)');
let r = await call('POST', '/meals', { token: T, body: meal(LINA) });
check('A1 meals-service accepts an existing child (201)', r.status === 201 && r.body.childId === LINA, `status ${r.status}`);
const mealId = r.body._id;
r = await call('POST', '/naps', { token: T, body: { childId: LINA } });
check('A2 naps-service accepts an existing child (201)', r.status === 201 && r.body.endedAt === null, `status ${r.status}`);
const napId = r.body._id;
r = await call('POST', '/meals', { token: T, body: meal(GHOST) });
check('A3 meals-service: nonexistent child is 404 "Child not found"', r.status === 404 && r.body.message === 'Child not found', `${r.status} ${r.body?.message}`);
r = await call('POST', '/naps', { token: T, body: { childId: GHOST } });
check('A4 naps-service: nonexistent child is 404 "Child not found"', r.status === 404 && r.body.message === 'Child not found', `${r.status} ${r.body?.message}`);
r = await call('POST', '/meals', { token: T, body: meal('abc') });
check('A5 a child id that is not an id is refused with a clear 400 (not a 500)', r.status === 400, `${r.status} ${r.body?.message}`);
r = await call('GET', `/meals/child/${YARA}`, { token: MONA });
check("A6 meals-service: a parent asking for another family's child gets 403 (decided by children-service)", r.status === 403, `${r.status} ${r.body?.message}`);
r = await call('GET', `/naps/child/${YARA}`, { token: MONA });
check("A7 naps-service: a parent asking for another family's child gets 403", r.status === 403, `${r.status} ${r.body?.message}`);
r = await call('GET', `/meals/child/${GHOST}`, { token: MONA });
check('A8 a parent asking for a child that does not exist gets 404', r.status === 404, `${r.status}`);

console.log('\n== A9-A12. children-service unavailable');
killPort(4003); await sleep(1500);
r = await call('POST', '/meals', { token: T, body: meal(LINA) });
check('A9 meals-service answers 503 (not a crash or a hang) when children-service is down', r.status === 503 && /not reachable/.test(r.body?.message), `${r.status} ${r.body?.message}`);
r = await call('POST', '/naps', { token: T, body: { childId: YARA } });
check('A10 naps-service answers 503 when children-service is down', r.status === 503, `${r.status}`);
r = await call('GET', '/meals?date=today', { token: T });
check('A11 reads that need no children-service still work (teacher list = 200)', r.status === 200 && Array.isArray(r.body), `${r.status}`);
r = await call('GET', '/meals/summary');
const h = await call('GET', '/health', { base: 'http://localhost:4005' });
check('A12 meals-service stays healthy and keeps serving', r.status === 200 && h.status === 200);
startSvc('children-service'); await sleep(7000);
r = await call('POST', '/meals', { token: T, body: meal(LINA) });
check('A13 after children-service is back, the next request works again (201)', r.status === 201, `${r.status}`);
if (r.body?._id) await call('DELETE', `/meals/${r.body._id}`, { token: T });

console.log('\n== B. API Gateway');
const direct = await call('GET', '/meals?date=today', { token: T, base: 'http://localhost:4005' });
const viaGw = await call('GET', '/meals?date=today', { token: T });
check('B1 the same call through the gateway and directly gives the same body', JSON.stringify(direct.body) === JSON.stringify(viaGw.body) && direct.status === viaGw.status);
r = await call('GET', '/meals/summary');
check('B2 GET /meals/summary routed and public through the gateway', r.status === 200 && 'lunch' in r.body);
r = await call('PATCH', `/meals/${mealId}`, { token: T, body: { amount: 'some' } });
check('B3 PATCH is forwarded with its body', r.status === 200 && r.body.amount === 'some', `${r.status}`);
r = await call('PATCH', `/naps/${napId}/end`, { token: T, body: { quality: 'restful' } });
check('B4 PATCH /naps/:id/end is routed to naps-service', r.status === 200 && r.body.endedAt && r.body.quality === 'restful', `${r.status}`);
r = await call('GET', `/naps/child/${LINA}?since=${encodeURIComponent(new Date(Date.now() - 60000).toISOString())}&status=finished`, { token: MONA });
{
  // A nap deleted a moment ago (by an earlier run) is sent once more with deletedAt set, on purpose: that is how the
  // parent's page learns about deletions. So only the records that are not deleted are counted here.
  const live = Array.isArray(r.body) ? r.body.filter((n) => !n.deletedAt) : [];
  check('B5 query strings (since, status) pass through the gateway', r.status === 200 && live.length === 1 && live.every((n) => n.endedAt), `${r.status}, ${live.length} live nap(s) of ${r.body?.length}`);
}
r = await call('POST', '/meals', { token: T, body: { childId: LINA, mealType: 'dinner', amount: 'lots' } });
check('B6 a 400 with the list of validation messages reaches the client unchanged', r.status === 400 && Array.isArray(r.body.details) && r.body.details.length >= 2 && r.body.requestId, `${r.status} details=${r.body?.details?.length}`);
r = await call('GET', '/meals', {});
check('B7 a 401 from the service reaches the client unchanged', r.status === 401 && r.body.message === 'Please log in first');
r = await call('GET', '/meals', { token: T, headers: { 'x-request-id': 'integration-req-0001' } });
check('B8 the X-Request-Id travels through the gateway', r.headers.get('x-request-id') === 'integration-req-0001', r.headers.get('x-request-id'));
r = await call('GET', '/meals/nothing/here', { token: T });
check('B9 an unknown path under /meals gets the service\'s 404 JSON', r.status === 404 && r.body?.statusCode === 404, `${r.status}`);
const pre = await Promise.all([call('GET', '/children', { token: T }), call('GET', '/auth/me', { token: T }), call('GET', '/users/public/teachers')]);
check('B10 no endpoint conflicts: /children, /auth and /users still answer normally', pre.every((x) => x.status === 200), pre.map((x) => x.status).join(','));
r = await call('GET', '/mealsfoo', { token: T });
check('B11 a path that only starts with the letters "/meals" is not sent to meals-service (404)', r.status === 404, `${r.status}`);

console.log('\n== B12-B14. meals-service down: the gateway and the other services');
killPort(4005); await sleep(1500);
r = await call('GET', '/meals?date=today', { token: T });
check('B12 gateway answers 502/503 with a JSON error when meals-service is down', [502, 503, 504].includes(r.status) && r.body?.message, `${r.status} ${r.body?.message}`);
r = await call('GET', '/naps?date=today', { token: T });
check('B13 naps-service and children-service are not affected', r.status === 200 && (await call('GET', '/children', { token: T })).status === 200);
const gh = await call('GET', '/health');
const mealsRow = gh.body.services.find((s) => s.service === 'meals-service');
check('B14 gateway /health reports meals-service as down and everything else as before', mealsRow.status === 'down' && gh.body.services.find((s) => s.service === 'naps-service').status === 'up', JSON.stringify(mealsRow));
startSvc('meals-service'); await sleep(7000);
check('B15 after restart the gateway routes to meals-service again', (await call('GET', '/meals?date=today', { token: T })).status === 200);

console.log('\n== C. Authentication and roles (shared JWT with auth-service)');
const now = Math.floor(Date.now() / 1000);
const decode = (t) => JSON.parse(Buffer.from(t.split('.')[1], 'base64url').toString());
const claims = decode(T);
check('C0 the token from auth-service carries { sub, role, name }', claims.sub && claims.role === 'teacher' && claims.name === 'Miss Noor');
check('C1 a token issued by auth-service is accepted by meals-service and naps-service', (await call('GET', '/meals', { token: T })).status === 200 && (await call('GET', '/naps', { token: T })).status === 200);
const expired = sign({ ...claims, iat: now - 7200, exp: now - 3600 });
r = await call('GET', '/meals', { token: expired });
check('C2 an expired token is rejected (401)', r.status === 401 && /expired/i.test(r.body.message), `${r.status} ${r.body?.message}`);
r = await call('GET', '/naps', { token: sign({ ...claims, exp: now + 3600 }, 'not-the-team-secret') });
check('C3 a token signed with another secret is rejected (401)', r.status === 401, `${r.status}`);
const [h0, p0, s0] = T.split('.');
const admin = b64({ ...claims, role: 'admin' });
r = await call('GET', '/meals', { token: `${h0}.${admin}.${s0}`, headers: {} });
check('C4 a token whose role was edited by hand is rejected (signature no longer matches)', r.status === 401, `${r.status}`);
r = await call('GET', '/meals', { token: 'not.a.jwt' });
check('C5 a garbage token is rejected (401)', r.status === 401);
r = await call('GET', '/meals', { headers: { Authorization: T } });
check('C6 a token without the "Bearer " prefix is rejected (401)', r.status === 401);
r = await call('GET', '/meals', { token: ADMIN });
check('C7 admin may list meals (200)', r.status === 200);
r = await call('POST', '/meals', { token: MONA, body: meal(LINA) });
check('C8 a parent cannot record a meal (403)', r.status === 403, `${r.status}`);
r = await call('POST', '/naps', { token: MONA, body: { childId: LINA } });
check('C9 a parent cannot start a nap (403)', r.status === 403);
r = await call('GET', '/meals', { token: MONA });
check('C10 a parent cannot list every meal (403)', r.status === 403);
r = await call('DELETE', `/meals/${mealId}`, { token: MONA });
check('C11 a parent cannot delete a meal (403)', r.status === 403);
r = await call('GET', `/meals/child/${LINA}`, { token: MONA });
check('C12 a parent can read their own child\'s meals (200)', r.status === 200 && r.body.length >= 1, `${r.status}`);
r = await call('GET', `/naps/child/${LINA}`, { token: SARA });
check("C13 another parent cannot read that child's naps (403)", r.status === 403);
r = await call('GET', `/meals/child/${YARA}`, { token: T });
check('C14 a teacher may read any child (200)', r.status === 200);
r = await call('GET', `/meals/child/${YARA}`, { token: SARA });
check('C15 a parent reads their own other child (200)', r.status === 200);

await call('DELETE', `/meals/${mealId}`, { token: T }); await call('DELETE', `/naps/${napId}`, { token: T });
console.log('\nRESULT', results.filter((x) => x.pass).length, '/', results.length, 'passed');
