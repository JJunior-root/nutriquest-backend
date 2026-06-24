const express = require('express');
const { authMiddleware } = require('../middleware/auth');
const db = require('../db');

const router = express.Router();

// ─── GET my profile ──────────────────────────────────────────────────────────
router.get('/me', authMiddleware, (req, res) => {
  const user = db.get('users').find({ id: req.user.id }).value();
  if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });

  const { passwordHash, ...safeUser } = user;
  res.json(safeUser);
});

// ─── UPDATE profile ───────────────────────────────────────────────────────────
router.put('/me', authMiddleware, (req, res) => {
  const { username, profile } = req.body;
  const updates = {};

  if (username !== undefined) {
    if (username.trim().length < 3) {
      return res.status(400).json({ error: 'Nome de usuário muito curto' });
    }
    // Check duplicate
    const dup = db.get('users').find(u => u.username === username.trim() && u.id !== req.user.id).value();
    if (dup) return res.status(409).json({ error: 'Nome de usuário já em uso' });
    updates.username = username.trim();
  }

  if (profile !== undefined) {
    const allowedProfileFields = ['weight', 'height', 'age', 'goal', 'activityLevel'];
    const currentProfile = db.get('users').find({ id: req.user.id }).value().profile || {};
    const updatedProfile = { ...currentProfile };
    allowedProfileFields.forEach(field => {
      if (profile[field] !== undefined) updatedProfile[field] = profile[field];
    });
    updates.profile = updatedProfile;
  }

  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ error: 'Nenhum campo para atualizar' });
  }

  updates.updatedAt = new Date().toISOString();

  db.get('users').find({ id: req.user.id }).assign(updates).write();
  const { passwordHash, ...safeUser } = db.get('users').find({ id: req.user.id }).value();
  res.json({ message: 'Perfil atualizado!', user: safeUser });
});

// ─── GET XP/level stats ───────────────────────────────────────────────────────
router.get('/me/stats', authMiddleware, (req, res) => {
  const user = db.get('users').find({ id: req.user.id }).value();
  if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });

  const xpPerLevel = 1000;
  const level = Math.floor(user.xp / xpPerLevel) + 1;
  const xpInCurrentLevel = user.xp % xpPerLevel;
  const xpToNextLevel = xpPerLevel - xpInCurrentLevel;

  res.json({
    xp: user.xp,
    level,
    xpInCurrentLevel,
    xpToNextLevel,
    xpPerLevel,
  });
});

module.exports = router;
