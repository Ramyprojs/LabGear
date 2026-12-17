import { SESSION_COOKIE_NAME } from '../middleware/auth.js';

export function createAuthController(service) {
  return {
    getSession(req, res) {
      if (!req.authSession) {
        return res.json({ authenticated: false, user: null, csrfToken: null });
      }
      return res.json({
        authenticated: true,
        user: req.authSession.user,
        csrfToken: req.authSession.csrfToken,
      });
    },

    login(req, res) {
      const { username, password } = req.body || {};
      const session = service.authenticate(username, password);
      res.cookie(SESSION_COOKIE_NAME, session.token, {
        httpOnly: true,
        sameSite: 'strict',
        path: '/',
        maxAge: 12 * 60 * 60 * 1000,
      });
      return res.status(200).json({
        authenticated: true,
        user: session.user,
        csrfToken: session.csrfToken,
      });
    },

    logout(req, res) {
      if (req.authSession) {
        service.logout(req.authSession.token);
      }
      res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
      return res.status(200).json({ authenticated: false, user: null });
    },
  };
}
