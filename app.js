const path = require('path');
const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const ALLOWED_PRIORITIES = ['low', 'normal', 'high'];

let tasks = [];
let nextId = 1;
let exportWarmupDone = false;

function isPriorityFeatureEnabled() {
  return process.env.FEATURE_PRIORITY_TASKS === 'true';
}

function resetTasks() {
  tasks = [
    { id: 1, title: 'Изучить Git flow', done: false },
    { id: 2, title: 'Написать первый API тест', done: false }
  ];
  if (isPriorityFeatureEnabled()) {
    tasks = tasks.map((task) => ({ ...task, priority: 'normal' }));
  }
  nextId = 3;
}

resetTasks();

function requireApiKey(req, res, next) {
  const expectedKey = process.env.API_KEY;
  const providedKey = req.headers['x-api-key'];

  if (!expectedKey || !providedKey || providedKey !== expectedKey) {
    return res.status(401).json({ error: 'Unauthorized: invalid or missing API key' });
  }

  return next();
}

app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    env: process.env.APP_ENV || 'local',
    version: process.env.APP_VERSION || '1.0.0',
    features: {
      priorityTasks: isPriorityFeatureEnabled()
    }
  });
});

app.post('/reset', (req, res) => {
  if (process.env.APP_ENV === 'prod') {
    return res.status(403).json({ error: 'Reset is forbidden in prod' });
  }

  resetTasks();
  return res.status(204).send();
});

app.use('/tasks', requireApiKey);

app.get('/tasks', (req, res) => {
  const { done, priority } = req.query;
  let result = tasks;

  if (done !== undefined) {
    if (done !== 'true' && done !== 'false') {
      return res.status(400).json({ error: 'Query param "done" must be "true" or "false"' });
    }
    const isDone = done === 'true';
    result = result.filter((t) => t.done === isDone);
  }

  if (isPriorityFeatureEnabled() && priority !== undefined) {
    if (!ALLOWED_PRIORITIES.includes(priority)) {
      return res.status(400).json({ error: 'Query param "priority" must be "low", "normal", or "high"' });
    }
    result = result.filter((t) => t.priority === priority);
  }

  return res.status(200).json(result);
});

app.get('/tasks/stats', (req, res) => {
  const completed = tasks.filter((t) => t.done === true).length;
  res.status(200).json({
    total: tasks.length,
    completed,
    pending: tasks.length - completed
  });
});

app.get('/tasks/export', (req, res) => {
  if (process.env.SIMULATE_COLD_START === 'true' && !exportWarmupDone) {
    exportWarmupDone = true;
    return res.status(503).json({ error: 'Export worker is warming up, please retry' });
  }

  return res.status(200).json({
    format: 'json',
    exported: tasks.length,
    items: tasks
  });
});

app.get('/tasks/external-sync', (req, res) => {
  if (process.env.EXTERNAL_SERVICE_DOWN === 'true') {
    return res.status(502).json({ error: 'External CRM gateway timeout' });
  }

  return res.status(200).json({ synced: true });
});

app.post('/tasks', (req, res) => {
  const { title, priority } = req.body;

  if (!title || typeof title !== 'string' || title.trim() === '') {
    return res.status(400).json({ error: 'Field "title" is required' });
  }

  const priorityEnabled = isPriorityFeatureEnabled();
  let resolvedPriority;

  if (priorityEnabled) {
    resolvedPriority = priority === undefined ? 'normal' : priority;
    if (!ALLOWED_PRIORITIES.includes(resolvedPriority)) {
      return res.status(400).json({ error: 'Field "priority" must be "low", "normal", or "high"' });
    }
  }

  const delayMs = process.env.SAVE_DELAY_MS !== undefined
    ? Number(process.env.SAVE_DELAY_MS)
    : 500;

  setTimeout(() => {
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
  }, delayMs);
});

app.patch('/tasks/:id/done', (req, res) => {
  const id = Number(req.params.id);
  const task = tasks.find((t) => t.id === id);

  if (!task) {
    return res.status(404).json({ error: 'Task not found' });
  }

  task.done = true;
  return res.status(200).json(task);
});

app.delete('/tasks/:id', (req, res) => {
  const id = Number(req.params.id);
  const index = tasks.findIndex((t) => t.id === id);

  if (index === -1) {
    return res.status(404).json({ error: 'Task not found' });
  }

  tasks.splice(index, 1);
  return res.status(204).send();
});

module.exports = { app, resetTasks };