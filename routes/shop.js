const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { authMiddleware } = require('../middleware/auth');
const db = require('../db');

const router = express.Router();

// ─── GET my shopping list ─────────────────────────────────────────────────────
router.get('/', authMiddleware, (req, res) => {
  const items = db.get('shopItems').filter({ userId: req.user.id }).sortBy('createdAt').value();
  const pending = items.filter(i => !i.done);
  const done = items.filter(i => i.done);
  res.json({ items, pending, done, total: items.length });
});

// ─── ADD item ─────────────────────────────────────────────────────────────────
router.post('/', authMiddleware, (req, res) => {
  const { name, qty } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Nome do item é obrigatório' });
  }

  const newItem = {
    id: uuidv4(),
    userId: req.user.id,
    name: name.trim(),
    qty: qty ? qty.trim() : '',
    done: false,
    createdAt: new Date().toISOString(),
  };

  db.get('shopItems').push(newItem).write();
  res.status(201).json({ message: 'Item adicionado!', item: newItem });
});

// ─── TOGGLE done ─────────────────────────────────────────────────────────────
router.patch('/:id/toggle', authMiddleware, (req, res) => {
  const item = db.get('shopItems').find({ id: req.params.id, userId: req.user.id }).value();
  if (!item) return res.status(404).json({ error: 'Item não encontrado' });

  db.get('shopItems').find({ id: req.params.id }).assign({ done: !item.done }).write();
  const updated = db.get('shopItems').find({ id: req.params.id }).value();
  res.json({ item: updated });
});

// ─── UPDATE item ──────────────────────────────────────────────────────────────
router.put('/:id', authMiddleware, (req, res) => {
  const item = db.get('shopItems').find({ id: req.params.id, userId: req.user.id }).value();
  if (!item) return res.status(404).json({ error: 'Item não encontrado' });

  const { name, qty, done } = req.body;
  const updates = {};
  if (name !== undefined) updates.name = name.trim();
  if (qty !== undefined) updates.qty = qty;
  if (done !== undefined) updates.done = Boolean(done);

  db.get('shopItems').find({ id: req.params.id }).assign(updates).write();
  const updated = db.get('shopItems').find({ id: req.params.id }).value();
  res.json({ message: 'Item atualizado!', item: updated });
});

// ─── DELETE item ──────────────────────────────────────────────────────────────
router.delete('/:id', authMiddleware, (req, res) => {
  const item = db.get('shopItems').find({ id: req.params.id, userId: req.user.id }).value();
  if (!item) return res.status(404).json({ error: 'Item não encontrado' });

  db.get('shopItems').remove({ id: req.params.id }).write();
  res.json({ message: 'Item removido!' });
});

// ─── CLEAR done items ─────────────────────────────────────────────────────────
router.delete('/batch/done', authMiddleware, (req, res) => {
  const removed = db.get('shopItems').remove({ userId: req.user.id, done: true }).write();
  res.json({ message: `${removed.length} itens removidos!`, count: removed.length });
});

// ─── CLEAR all items ──────────────────────────────────────────────────────────
router.delete('/batch/all', authMiddleware, (req, res) => {
  const removed = db.get('shopItems').remove({ userId: req.user.id }).write();
  res.json({ message: `Lista limpa! ${removed.length} itens removidos.`, count: removed.length });
});

module.exports = router;
