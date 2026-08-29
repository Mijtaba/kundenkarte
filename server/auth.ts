import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { AppUser, AuthPortal, AuthSession, AuthenticatedUser } from '../src/types';

const defaultSessionHours = 24 * 7;

const sessionLifetimeMs = () => {
  const configuredHours = Number(process.env.SESSION_TTL_HOURS || defaultSessionHours);
  const safeHours = Number.isFinite(configuredHours) && configuredHours >= 1 && configuredHours <= 24 * 30
    ? configuredHours
    : defaultSessionHours;
  return safeHours * 60 * 60 * 1000;
};

export const passwordProblem = (password: string) => {
  if (password.length < 8) return 'Password must contain at least 8 characters.';
  if (password.length > 128) return 'Password must not exceed 128 characters.';
  return undefined;
};

export const hashPassword = (password: string) => {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return { passwordHash: hash, passwordSalt: salt };
};

export const verifyPassword = (password: string, passwordHash: string, passwordSalt: string) => {
  try {
    const candidate = scryptSync(password, passwordSalt, 64).toString('hex');
    const expected = Buffer.from(passwordHash, 'hex');
    const actual = Buffer.from(candidate, 'hex');
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
};

export const publicUser = (user: AppUser): AuthenticatedUser => ({
  id: user.id,
  storeId: user.storeId,
  customerId: user.customerId,
  role: user.role,
  name: user.name,
  email: user.email
});

export const portalAllowsRole = (portal: AuthPortal, role: AppUser['role']) => (
  (portal === 'platform' && role === 'platform-admin') ||
  (portal === 'merchant' && (role === 'merchant-owner' || role === 'merchant-staff')) ||
  (portal === 'customer' && role === 'customer')
);

export const hashSessionToken = (token: string) => createHash('sha256').update(token).digest('hex');

export const removeExpiredSessions = (sessions: AuthSession[], now = Date.now()) => {
  for (let index = sessions.length - 1; index >= 0; index -= 1) {
    if (Date.parse(sessions[index]!.expiresAt) <= now) sessions.splice(index, 1);
  }
};

export const createSession = (userId: string, sessions: AuthSession[]) => {
  const token = randomBytes(32).toString('base64url');
  const createdAt = new Date().toISOString();
  const session: AuthSession = {
    id: `session-${Date.now()}-${randomBytes(6).toString('hex')}`,
    userId,
    tokenHash: hashSessionToken(token),
    createdAt,
    expiresAt: new Date(Date.now() + sessionLifetimeMs()).toISOString(),
    lastSeenAt: createdAt
  };
  sessions.unshift(session);
  return { token, session };
};

export const sessionForToken = (token: string, sessions: AuthSession[]) => {
  if (!token) return undefined;
  const hashed = hashSessionToken(token);
  return sessions.find((session) => session.tokenHash === hashed && Date.parse(session.expiresAt) > Date.now());
};
