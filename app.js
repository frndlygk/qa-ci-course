const path = require('path');
const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const ALLOWED_PRIORITIES = ['low', 'normal', 'high'];

const pool = process.env.DATABASE_URL
  ? new Pool({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 3000
  })
  : null;

if (pool) {
  pool.on('error', () => {
    console.error('Idle PostgreSQL connection lost');
  });
}

let tasks = [];
let nextId = 1;
let exportWarmupDone = false;

function isPostgresMode() {
  return Boolean(pool);
}

function isPriorityFeatureEnabled() {
  return process.env.FEATURE_PRIORITY_TASKS === 'true';
}

function resetMemoryTasks() {
  tasks = [
    { id: 1, title: 'Изучить Git flow', done: false },
    { id: 2, title: 'Написать первый API тест', done: false }
  ];
  if (isPriorityFeatureEnabled()) {
    tasks = tasks.map((task) => ({ ...task, priority: 'normal' }));
  }
  nextId = 3;
}

resetMemoryTasks();

async function initDb() {
  if (!pool) {
    resetMemoryTasks();
    return;
  }

  await pool.query(`
    CREATE TABLE IF NOT EXISTS tasks (
      id SERIAL PRIMARY KEY,
      title TEXT NOT NULL,
      done BOOLEAN NOT NULL DEFAULT FALSE,
      priority TEXT NOT NULL DEFAULT 'normal'
    )
  `);

  const countRes = await pool.query('SELECT COUNT(*)::int AS count FROM tasks');
  if (countRes.rows[0].count === 0) {
    await pool.query(
      `INSERT INTO tasks (title, done, priority) VALUES
       ('Изучить Git flow', false, 'normal'),
       ('Написать первый API тест', false, 'normal')`
    );
  }
}

async function resetTasks() {
  if (!pool) {
    resetMemoryTasks();
    return;
  }

  await pool.query('TRUNCATE TABLE tasks RESTART IDENTITY');
  await pool.query(
    `INSERT INTO tasks (title, done, priority) VALUES
     ('Изучить Git flow', false, 'normal'),
     ('Написать первый API тест', false, 'normal')`
  );
}

async function closeDb() {
  if (pool) {
    await pool.end();
  }
}

function formatTask(row, priorityEnabled) {
  const result = {
    id: row.id,
    title: row.title,
    done: row.done
  };
  if (priorityEnabled) {
    result.priority = row.priority;
  }
  return result;
}

function requireApiKey(req, res, next) {
  const expectedKey = process.env.API_KEY;
  const providedKey = req.headers['x-api-key'];

  if (!expectedKey || !providedKey || providedKey !== expectedKey) {
    return res.status(401).json({ error: 'Unauthorized: invalid or missing API key' });
  }

  return next();
}

app.get('/health', async (req, res) => {
  if (pool) {
    try {
      await pool.query('SELECT 1');
    } catch {
      return res.status(503).json({
        status: 'error',
        error: 'Database unavailable',
        storage: 'postgres'
      });
    }
  }

  return res.status(200).json({
    status: 'ok',
    env: process.env.APP_ENV || 'local',
    version: process.env.APP_VERSION || '1.0.0',
    storage: isPostgresMode() ? 'postgres' : 'memory',
    features: {
      priorityTasks: isPriorityFeatureEnabled()
    }
  });
});

app.post('/reset', async (req, res) => {
  if (process.env.APP_ENV === 'prod') {
    return res.status(403).json({ error: 'Reset is forbidden in prod' });
  }

  try {
    await resetTasks();
    return res.status(204).send();
  } catch {
    return res.status(500).json({ error: 'Failed to reset tasks' });
  }
});

app.use('/tasks', requireApiKey);

app.get('/tasks', async (req, res) => {
  const { done, priority } = req.query;

  if (done !== undefined && done !== 'true' && done !== 'false') {
    return res.status(400).json({ error: 'Query param "done" must be "true" or "false"' });
  }

  if (isPriorityFeatureEnabled() && priority !== undefined && !ALLOWED_PRIORITIES.includes(priority)) {
    return res.status(400).json({ error: 'Query param "priority" must be "low", "normal", or "high"' });
  }

  if (!pool) {
    let result = tasks;
    if (done !== undefined) {
      const isDone = done === 'true';
      result = result.filter((t) => t.done === isDone);
    }
    if (isPriorityFeatureEnabled() && priority !== undefined) {
      result = result.filter((t) => t.priority === priority);
    }
    return res.status(200).json(result);
  }

  try {
    const conditions = [];
    const params = [];

    if (done !== undefined) {
      params.push(done === 'true');
      conditions.push(`done = $${params.length}`);
    }
    if (isPriorityFeatureEnabled() && priority !== undefined) {
      params.push(priority);
      conditions.push(`priority = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const dbRes = await pool.query(
      `SELECT id, title, done, priority FROM tasks ${whereClause} ORDER BY id ASC`,
      params
    );
    return res.status(200).json(dbRes.rows.map((row) => formatTask(row, isPriorityFeatureEnabled())));
  } catch {
    return res.status(500).json({ error: 'Failed to fetch tasks' });
  }
});

app.get('/tasks/stats', async (req, res) => {
  if (!pool) {
    const completed = tasks.filter((t) => t.done === true).length;
    return res.status(200).json({
      total: tasks.length,
      completed,
      pending: tasks.length - completed
    });
  }

  try {
    const dbRes = await pool.query(`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE done = true)::int AS completed
      FROM tasks
    `);
    const { total, completed } = dbRes.rows[0];
    return res.status(200).json({
      total,
      completed,
      pending: total - completed
    });
  } catch {
    return res.status(500).json({ error: 'Failed to calculate stats' });
  }
});

app.get('/tasks/export', async (req, res) => {
  if (process.env.SIMULATE_COLD_START === 'true' && !exportWarmupDone) {
    exportWarmupDone = true;
    return res.status(503).json({ error: 'Export worker is warming up, please retry' });
  }

  if (!pool) {
    return res.status(200).json({
      format: 'json',
      exported: tasks.length,
      items: tasks
    });
  }

  try {
    const dbRes = await pool.query('SELECT id, title, done, priority FROM tasks ORDER BY id ASC');
    return res.status(200).json({
      format: 'json',
      exported: dbRes.rows.length,
      items: dbRes.rows.map((row) => formatTask(row, isPriorityFeatureEnabled()))
    });
  } catch {
    return res.status(500).json({ error: 'Failed to export tasks' });
  }
});

app.get('/tasks/external-sync', (req, res) => {
  if (process.env.EXTERNAL_SERVICE_DOWN === 'true') {
    return res.status(502).json({ error: 'External CRM gateway timeout' });
  }

  return res.status(200).json({ synced: true });
});

app.post('/tasks', async (req, res) => {
  const { title, priority } = req.body;

  if (!title || typeof title !== 'string' || title.trim() === '') {
    return res.status(400).json({ error: 'Field "title" is required' });
  }

  const priorityEnabled = isPriorityFeatureEnabled();
  let resolvedPriority = 'normal';

  if (priorityEnabled) {
    resolvedPriority = priority === undefined ? 'normal' : priority;
    if (!ALLOWED_PRIORITIES.includes(resolvedPriority)) {
      return res.status(400).json({ error: 'Field "priority" must be "low", "normal", or "high"' });
    }
  }

  const delayMs = process.env.SAVE_DELAY_MS !== undefined
    ? Number(process.env.SAVE_DELAY_MS)
    : 500;

  await new Promise((resolve) => setTimeout(resolve, delayMs));

  if (!pool) {
    const newTask = {
      id: nextId++,
      title: title.trim(),
      done: false
    };

    if (priorityEnabled) {
      newTask.priority = resolvedPriority;
    }

    tasks.push(newTask);
    return res.status(201).json(newTask);
  }

  try {
    const dbRes = await pool.query(
      'INSERT INTO tasks (title, done, priority) VALUES ($1, false, $2) RETURNING id, title, done, priority',
      [title.trim(), resolvedPriority]
    );
    return res.status(201).json(formatTask(dbRes.rows[0], priorityEnabled));
  } catch {
    return res.status(500).json({ error: 'Failed to create task' });
  }
});

app.patch('/tasks/:id/done', async (req, res) => {
  const id = Number(req.params.id);

  if (!pool) {
    const task = tasks.find((t) => t.id === id);

    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    task.done = true;
    return res.status(200).json(task);
  }

  try {
    const dbRes = await pool.query(
      'UPDATE tasks SET done = true WHERE id = $1 RETURNING id, title, done, priority',
      [id]
    );
    if (dbRes.rows.length === 0) {
      return res.status(404).json({ error: 'Task not found' });
    }
    return res.status(200).json(formatTask(dbRes.rows[0], isPriorityFeatureEnabled()));
  } catch {
    return res.status(500).json({ error: 'Failed to update task' });
  }
});

app.delete('/tasks/:id', async (req, res) => {
  const id = Number(req.params.id);

  if (!pool) {
    const index = tasks.findIndex((t) => t.id === id);

    if (index === -1) {
      return res.status(404).json({ error: 'Task not found' });
    }

    tasks.splice(index, 1);
    return res.status(204).send();
  }

  try {
    const dbRes = await pool.query('DELETE FROM tasks WHERE id = $1 RETURNING id', [id]);
    if (dbRes.rows.length === 0) {
      return res.status(404).json({ error: 'Task not found' });
    }
    return res.status(204).send();
  } catch {
    return res.status(500).json({ error: 'Failed to delete task' });
  }
});

module.exports = { app, initDb, resetTasks, closeDb };
