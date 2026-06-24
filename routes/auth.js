const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

// ─── REGISTER ────────────────────────────────────────────────────────────────
router.post('/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({ error: 'Campos obrigatórios: username, email, password' });
    }
    if (username.trim().length < 3) {
      return res.status(400).json({ error: 'Nome de usuário muito curto (mínimo 3 caracteres)' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'E-mail inválido' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Senha muito curta (mínimo 6 caracteres)' });
    }

    // Check duplicate email
    const existingEmail = db.get('users').find({ email: email.toLowerCase() }).value();
    if (existingEmail) {
      return res.status(409).json({ error: 'E-mail já cadastrado' });
    }

    // Check duplicate username
    const existingUsername = db.get('users').find({ username: username.trim() }).value();
    if (existingUsername) {
      return res.status(409).json({ error: 'Nome de usuário já em uso' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const newUser = {
      id: uuidv4(),
      username: username.trim(),
      email: email.toLowerCase(),
      passwordHash,
      xp: 500, // bônus de novo jogador
      level: 1,
      createdAt: new Date().toISOString(),
      lastLoginAt: null,
      // perfil nutricional
      profile: {
        weight: null,
        height: null,
        age: null,
        goal: null, // 'emagrecer' | 'manter' | 'ganhar'
        activityLevel: null,
      },
    };

    db.get('users').push(newUser).write();

    const token = jwt.sign(
      { id: newUser.id, username: newUser.username, email: newUser.email },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(201).json({
      message: 'Conta criada com sucesso!',
      token,
      user: {
        id: newUser.id,
        username: newUser.username,
        email: newUser.email,
        xp: newUser.xp,
        level: newUser.level,
      },
    });
  } catch (err) {
    console.error('[REGISTER]', err);
    res.status(500).json({ error: 'Erro interno ao criar conta' });
  }
});

// ─── LOGIN ────────────────────────────────────────────────────────────────────
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Informe e-mail e senha' });
    }

    const user = db.get('users').find({ email: email.toLowerCase() }).value();
    if (!user) {
      return res.status(401).json({ error: 'E-mail ou senha incorretos' });
    }

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      return res.status(401).json({ error: 'E-mail ou senha incorretos' });
    }

    // Bônus XP de acesso diário
    const today = new Date().toDateString();
    const lastLogin = user.lastLoginAt ? new Date(user.lastLoginAt).toDateString() : null;
    let dailyBonus = 0;
    if (lastLogin !== today) {
      dailyBonus = 50;
      db.get('users')
        .find({ id: user.id })
        .assign({ xp: user.xp + dailyBonus, lastLoginAt: new Date().toISOString() })
        .write();
    } else {
      db.get('users')
        .find({ id: user.id })
        .assign({ lastLoginAt: new Date().toISOString() })
        .write();
    }

    const updatedUser = db.get('users').find({ id: user.id }).value();

    const token = jwt.sign(
      { id: user.id, username: user.username, email: user.email },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      message: 'Login efetuado!',
      token,
      dailyBonus,
      user: {
        id: updatedUser.id,
        username: updatedUser.username,
        email: updatedUser.email,
        xp: updatedUser.xp,
        level: updatedUser.level,
      },
    });
  } catch (err) {
    console.error('[LOGIN]', err);
    res.status(500).json({ error: 'Erro interno ao fazer login' });
  }
});

// ─── CHECK TOKEN (valida sessão) ───────────────────────────────────────────
router.post('/validate', (req, res) => {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ valid: false });
  }
  try {
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = db.get('users').find({ id: decoded.id }).value();
    if (!user) return res.status(401).json({ valid: false });
    res.json({ valid: true, user: { id: user.id, username: user.username, email: user.email, xp: user.xp, level: user.level } });
  } catch {
    res.status(401).json({ valid: false });
  }
});

module.exports = router;
