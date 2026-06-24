const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { authMiddleware } = require('../middleware/auth');
const db = require('../db');

const router = express.Router();

// ─── GET all my foods ─────────────────────────────────────────────────────────
router.get('/', authMiddleware, (req, res) => {
  const { search, category } = req.query;

  let foods = db.get('foods').filter({ userId: req.user.id }).value();

  if (search) {
    const q = search.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    foods = foods.filter(f =>
      f.name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(q)
    );
  }

  if (category) {
    foods = foods.filter(f => f.category === category);
  }

  res.json({ foods, total: foods.length });
});

// ─── GET single food ──────────────────────────────────────────────────────────
router.get('/:id', authMiddleware, (req, res) => {
  const food = db.get('foods').find({ id: req.params.id, userId: req.user.id }).value();
  if (!food) return res.status(404).json({ error: 'Alimento não encontrado' });
  res.json(food);
});

// ─── CREATE food ──────────────────────────────────────────────────────────────
router.post('/', authMiddleware, (req, res) => {
  const { name, category, servingSize, servingUnit, calories, protein, carbs, fat, fiber, notes } = req.body;

  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Nome do alimento é obrigatório' });
  }
  if (calories === undefined || calories < 0) {
    return res.status(400).json({ error: 'Calorias inválidas' });
  }

  const newFood = {
    id: uuidv4(),
    userId: req.user.id,
    name: name.trim(),
    category: category || 'Geral',
    servingSize: servingSize || 100,
    servingUnit: servingUnit || 'g',
    nutrients: {
      calories: Number(calories) || 0,
      protein: Number(protein) || 0,
      carbs: Number(carbs) || 0,
      fat: Number(fat) || 0,
      fiber: Number(fiber) || 0,
    },
    notes: notes || '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  db.get('foods').push(newFood).write();

  // Award XP for adding food
  const user = db.get('users').find({ id: req.user.id }).value();
  db.get('users').find({ id: req.user.id }).assign({ xp: user.xp + 10 }).write();

  res.status(201).json({ message: 'Alimento criado! +10 XP', food: newFood });
});

// ─── UPDATE food ──────────────────────────────────────────────────────────────
router.put('/:id', authMiddleware, (req, res) => {
  const food = db.get('foods').find({ id: req.params.id, userId: req.user.id }).value();
  if (!food) return res.status(404).json({ error: 'Alimento não encontrado' });

  const { name, category, servingSize, servingUnit, calories, protein, carbs, fat, fiber, notes } = req.body;
  const updates = { updatedAt: new Date().toISOString() };

  if (name !== undefined) updates.name = name.trim();
  if (category !== undefined) updates.category = category;
  if (servingSize !== undefined) updates.servingSize = servingSize;
  if (servingUnit !== undefined) updates.servingUnit = servingUnit;
  if (notes !== undefined) updates.notes = notes;

  // Update nutrients if any provided
  const hasNutrients = [calories, protein, carbs, fat, fiber].some(v => v !== undefined);
  if (hasNutrients) {
    updates.nutrients = {
      calories: calories !== undefined ? Number(calories) : food.nutrients.calories,
      protein: protein !== undefined ? Number(protein) : food.nutrients.protein,
      carbs: carbs !== undefined ? Number(carbs) : food.nutrients.carbs,
      fat: fat !== undefined ? Number(fat) : food.nutrients.fat,
      fiber: fiber !== undefined ? Number(fiber) : food.nutrients.fiber,
    };
  }

  db.get('foods').find({ id: req.params.id }).assign(updates).write();
  const updated = db.get('foods').find({ id: req.params.id }).value();
  res.json({ message: 'Alimento atualizado!', food: updated });
});

// ─── DELETE food ──────────────────────────────────────────────────────────────
router.delete('/:id', authMiddleware, (req, res) => {
  const food = db.get('foods').find({ id: req.params.id, userId: req.user.id }).value();
  if (!food) return res.status(404).json({ error: 'Alimento não encontrado' });

  db.get('foods').remove({ id: req.params.id, userId: req.user.id }).write();
  res.json({ message: 'Alimento removido!' });
});

// ─── GET categories ───────────────────────────────────────────────────────────
router.get('/meta/categories', authMiddleware, (req, res) => {
  const foods = db.get('foods').filter({ userId: req.user.id }).value();
  const categories = [...new Set(foods.map(f => f.category))].sort();
  res.json({ categories });
});

module.exports = router;
