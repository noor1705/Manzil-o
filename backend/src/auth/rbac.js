/**
 * RBAC middleware — two roles: dealer and customer.
 * Dealer = privileged side (listings, dashboard, agent console).
 * Customer = search and inquire only.
 *
 * In demo mode the DEMO_LISTER_ID bypasses JWT auth so the dealer
 * dashboard loads without a real Supabase session.
 */

const logger = require('../utils/logger');

async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    req.user = null;
    return next();
  }

  const token = authHeader.slice(7);
  try {
    // Decode the demo JWT payload (base64url middle segment)
    const parts = token.split('.');
    if (parts.length === 3) {
      const pad = parts[1].length % 4 ? parts[1] + '='.repeat(4 - parts[1].length % 4) : parts[1];
      const payload = JSON.parse(Buffer.from(pad, 'base64').toString('utf8'));
      if (payload.iss === 'manzilo-demo' && payload.exp > Math.floor(Date.now() / 1000)) {
        req.user = { id: payload.sub, email: payload.email, role: payload.role, name: payload.name };
        return next();
      }
    }
  } catch {
    // fall through
  }

  req.user = null;
  return next();
}

function requireRole(role) {
  return (req, res, next) => {
    const demoLister = process.env.DEMO_LISTER_ID;
    // Demo bypass — DEMO_LISTER_ID in URL param always passes dealer check
    if (role === 'dealer' && req.params.lister_id === demoLister) {
      req.user = req.user || { id: demoLister, role: 'dealer', email: 'dealer@manzilo.com' };
      return next();
    }
    if (!req.user || req.user.role !== role) {
      logger.warn('RBAC', `Access denied — required: ${role}`, { path: req.path, role: req.user?.role });
      return res.status(403).json({
        success: false,
        error_code: 'FORBIDDEN',
        message: "You don't have permission to access this resource.",
        retryable: false,
      });
    }
    return next();
  };
}

function requireOwnDealer(req, res, next) {
  const demoLister = process.env.DEMO_LISTER_ID;
  if (req.params.lister_id === demoLister) return next();
  if (!req.user || req.user.id !== req.params.lister_id) {
    return res.status(403).json({
      success: false,
      error_code: 'FORBIDDEN',
      message: 'You can only access your own dashboard.',
      retryable: false,
    });
  }
  return next();
}

module.exports = { authenticate, requireRole, requireOwnDealer };
