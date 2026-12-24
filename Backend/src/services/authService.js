const jwt = require('jsonwebtoken');
const Session = require('../models/Session');
const env = require('../config/env');
const { generateRefreshToken, hashValue } = require('../utils/crypto');

function signAccessToken(user, sessionId) {
  return jwt.sign(
    { id: user._id.toString(), email: user.email, role: user.role, sid: sessionId.toString() },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

async function createSessionForUser(user, meta = {}) {
  const { raw: refreshToken, hash: refreshTokenHash } = generateRefreshToken();
  const expiresAt = new Date(Date.now() + env.refreshTokenTtlDays * 24 * 60 * 60 * 1000);

  const session = await Session.create({
    userId: user._id,
    refreshTokenHash,
    userAgent: meta.userAgent || 'unknown',
    ipAddress: meta.ipAddress || 'unknown',
    expiresAt,
  });

  const accessToken = signAccessToken(user, session._id);
  return { accessToken, refreshToken, session };
}

async function rotateRefreshToken(rawRefreshToken) {
  const tokenHash = hashValue(rawRefreshToken);
  const session = await Session.findOne({ refreshTokenHash: tokenHash }).populate('userId');

  if (!session || !session.isActive() || !session.userId) {
    const err = new Error('Invalid or expired refresh token');
    err.statusCode = 401;
    throw err;
  }

  const { raw: nextRefreshToken, hash: nextHash } = generateRefreshToken();
  session.refreshTokenHash = nextHash;
  session.lastUsedAt = new Date();
  await session.save();

  const accessToken = signAccessToken(session.userId, session._id);
  return {
    accessToken,
    refreshToken: nextRefreshToken,
    user: {
      id: session.userId._id,
      name: session.userId.name,
      email: session.userId.email,
      role: session.userId.role,
    },
  };
}

async function revokeSessionByToken(rawRefreshToken) {
  if (!rawRefreshToken) return;
  await Session.findOneAndUpdate(
    { refreshTokenHash: hashValue(rawRefreshToken), revokedAt: null },
    { revokedAt: new Date() }
  );
}

module.exports = {
  signAccessToken,
  createSessionForUser,
  rotateRefreshToken,
  revokeSessionByToken,
};
