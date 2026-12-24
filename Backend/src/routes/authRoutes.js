const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Session = require('../models/Session');
const authJwt = require('../middleware/authJwt');
const { requireFields } = require('../middleware/validate');
const {
  createSessionForUser,
  rotateRefreshToken,
  revokeSessionByToken,
} = require('../services/authService');

const router = express.Router();

router.post('/register', requireFields(['name', 'email', 'password']), async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) return res.status(409).json({ error: 'Email already registered' });

    const passwordHash = await bcrypt.hash(password, 10);
    const assignedRole = role === 'developer' ? 'developer' : 'admin';
    const user = await User.create({ name, email, passwordHash, role: assignedRole });

    const { accessToken, refreshToken } = await createSessionForUser(user, {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });

    return res.status(201).json({
      token: accessToken,
      refreshToken,
      user: { id: user._id, name: user.name, email: user.email, role: user.role },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', requireFields(['email', 'password']), async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const { accessToken, refreshToken } = await createSessionForUser(user, {
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip,
    });

    return res.json({
      token: accessToken,
      refreshToken,
      user: { id: user._id, name: user.name, email: user.email, role: user.role },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/refresh', requireFields(['refreshToken']), async (req, res, next) => {
  try {
    const result = await rotateRefreshToken(req.body.refreshToken);
    return res.json({
      token: result.accessToken,
      refreshToken: result.refreshToken,
      user: result.user,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    await revokeSessionByToken(req.body?.refreshToken);
    return res.json({ loggedOut: true });
  } catch (err) {
    return next(err);
  }
});

router.post('/logout-all', authJwt, async (req, res, next) => {
  try {
    await Session.updateMany(
      { userId: req.user.id, revokedAt: null },
      { revokedAt: new Date() }
    );
    return res.json({ loggedOutAll: true });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', authJwt, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select('-passwordHash');
    if (!user) return res.status(404).json({ error: 'User not found' });
    return res.json({ user });
  } catch (err) {
    return next(err);
  }
});

router.get('/sessions', authJwt, async (req, res, next) => {
  try {
    const sessions = await Session.find({
      userId: req.user.id,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    })
      .select('-refreshTokenHash')
      .sort({ lastUsedAt: -1 });
    return res.json({ sessions, currentSessionId: req.user.sid || null });
  } catch (err) {
    return next(err);
  }
});

router.delete('/sessions/:sessionId', authJwt, async (req, res, next) => {
  try {
    const session = await Session.findOneAndUpdate(
      { _id: req.params.sessionId, userId: req.user.id, revokedAt: null },
      { revokedAt: new Date() },
      { new: true }
    );
    if (!session) return res.status(404).json({ error: 'Session not found' });
    return res.json({ revoked: true, id: session._id });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
