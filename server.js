const express = require('express');
const cors = require('cors');
const path = require('path');

const authRoutes  = require('./routes/auth');
const usersRoutes = require('./routes/users');
const foodsRoutes = require('./routes/foods');
const shopRoutes  = require('./routes/shop');

const app = express();
const PORT = process.env.PORT || 3001;

// ─── Middlewares ─────────────────────────────────────────────────────────────
app.use(cors({
origin: ['http://localhost:3000', 'http://127.0.0.1:3000', 'https://nutriquest-app.vercel.app'],}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ─── Request logger ──────────────────────────────────────────────────────────
app.use((req, res, next) => {
  const ts = new Date().toISOString().slice(11, 19);
  console.log(`[${ts}] ${req.method} ${req.path}`);
  next();
});

// ─── API Routes ───────────────────────────────────────────────────────────────
app.use('/api/auth',  authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/foods', foodsRoutes);
app.use('/api/shop',  shopRoutes);

// ─── Health check ─────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString(), version: '1.0.0' });
});

// ─── 404 for unknown API routes ───────────────────────────────────────────────
app.use('/api/{*path}', (req, res) => {
  res.status(404).json({ error: 'Rota não encontrada' });
});

// ─── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log('');
  console.log('  🎮 NutriQuest Backend');
  console.log(`  ➜  http://localhost:${PORT}`);
  console.log('');
  console.log('  Rotas disponíveis:');
  console.log('  POST  /api/auth/register    — criar conta');
  console.log('  POST  /api/auth/login       — login');
  console.log('  POST  /api/auth/validate    — validar token');
  console.log('  GET   /api/users/me         — perfil do usuário');
  console.log('  PUT   /api/users/me         — atualizar perfil');
  console.log('  GET   /api/users/me/stats   — XP e nível');
  console.log('  GET   /api/foods            — listar alimentos');
  console.log('  POST  /api/foods            — criar alimento');
  console.log('  PUT   /api/foods/:id        — editar alimento');
  console.log('  DELETE /api/foods/:id       — remover alimento');
  console.log('  GET   /api/shop             — lista de compras');
  console.log('  POST  /api/shop             — adicionar item');
  console.log('  PATCH /api/shop/:id/toggle  — marcar feito');
  console.log('  DELETE /api/shop/batch/done — limpar comprados');
  console.log('  DELETE /api/shop/batch/all  — limpar tudo');
  console.log('');
});

module.exports = app;
