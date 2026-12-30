/**
 * Manzilo Auth
 *
 * Two roles: dealer (lister/property manager) and customer (buyer/renter).
 * No separate "admin" role — dealer IS the privileged side.
 *
 * Tokens are JWT-shaped (base64url header.payload.sig) so they look real
 * in DevTools → Application → Local Storage during RBAC demos.
 */

export type UserRole = 'dealer' | 'customer';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  token: string;
  avatarInitials: string;
}

// ── Hardcoded demo credentials ────────────────────────────────────────────────

export const DEMO_USERS: Array<Omit<AuthUser, 'token'> & { password: string }> = [
  // Dealers
  {
    id:             '00000000-0000-0000-0000-000000000001',
    email:          'dealer@manzilo.com',
    password:       'Dealer@2024',
    name:           'Ahmed Properties',
    role:           'dealer',
    avatarInitials: 'AP',
  },
  {
    id:             '00000000-0000-0000-0000-000000000002',
    email:          'imperial@manzilo.com',
    password:       'Imperial@2024',
    name:           'Imperial Estates',
    role:           'dealer',
    avatarInitials: 'IE',
  },
  // Customers
  {
    id:             '00000000-0000-0000-0000-000000000003',
    email:          'customer@manzilo.com',
    password:       'Customer@2024',
    name:           'Demo Customer',
    role:           'customer',
    avatarInitials: 'DC',
  },
  {
    id:             '00000000-0000-0000-0000-000000000004',
    email:          'buyer@manzilo.com',
    password:       'Buyer@2024',
    name:           'Ali Raza',
    role:           'customer',
    avatarInitials: 'AR',
  },
];

// ── Token helpers ─────────────────────────────────────────────────────────────

function makeToken(user: Omit<AuthUser, 'token'> & { password?: string }): string {
  const header  = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
    .replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  const payload = btoa(JSON.stringify({
    sub:   user.id,
    email: user.email,
    role:  user.role,
    name:  user.name,
    iat:   Math.floor(Date.now() / 1000),
    exp:   Math.floor(Date.now() / 1000) + 86400,
    iss:   'manzilo-demo',
  })).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  const sig = btoa(`manzilo-demo-sig-${user.id}`).slice(0, 43)
    .replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${header}.${payload}.${sig}`;
}

// ── Auth functions ────────────────────────────────────────────────────────────

const AUTH_KEY = 'manzilo_auth_user';

export function login(email: string, password: string): AuthUser | null {
  const found = DEMO_USERS.find(
    u => u.email.toLowerCase() === email.toLowerCase() && u.password === password
  );
  if (!found) return null;
  const { password: _pw, ...rest } = found;
  void _pw;
  const user: AuthUser = { ...rest, token: makeToken(rest) };
  if (typeof window !== 'undefined') localStorage.setItem(AUTH_KEY, JSON.stringify(user));
  return user;
}

export function signup(data: {
  email: string;
  password: string;
  name: string;
  role: UserRole;
}): AuthUser {
  const id = `demo-${Date.now()}`;
  const user: AuthUser = {
    id,
    email:          data.email,
    name:           data.name,
    role:           data.role,
    avatarInitials: data.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2),
    token:          makeToken({ id, email: data.email, name: data.name, role: data.role, avatarInitials: '' }),
  };
  if (typeof window !== 'undefined') localStorage.setItem(AUTH_KEY, JSON.stringify(user));
  return user;
}

export function logout(): void {
  if (typeof window !== 'undefined') localStorage.removeItem(AUTH_KEY);
}

export function getCurrentUser(): AuthUser | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function requireAuth(allowedRoles?: UserRole[]): AuthUser | null {
  const user = getCurrentUser();
  if (!user) return null;
  if (allowedRoles && !allowedRoles.includes(user.role)) return null;
  return user;
}
