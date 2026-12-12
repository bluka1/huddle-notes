// Huddle Notes API (Express). Run: node index.js  ->  http://localhost:3001
require('./lib/env');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const { UPLOAD_DIR, WORK_DIR } = require('./lib/paths');
require('./db'); // creates the schema if missing
const queue = require('./processing/queue');

const app = express();
app.use(cors({ origin: ['http://localhost:5173', 'http://127.0.0.1:5173'] }));
app.use(express.json());

app.use('/', require('./routes/meta'));
app.use('/auth', require('./routes/auth'));
app.use('/meetings', require('./routes/meetings'));

app.use((req, res) => res.status(404).json({ error: 'not_found', message: 'Not found' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'validation_error', message: 'Request body is not valid JSON' });
  }
  console.error(err);
  res.status(500).json({ error: 'server_error', message: 'Something went wrong. Please try again.' });
});

// Leftover temp files from a previous run are safe to remove.
for (const dir of [UPLOAD_DIR, WORK_DIR]) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}

const PORT = Number(process.env.PORT) || 3001;
app.listen(PORT, () => {
  console.log(`Huddle Notes API listening on http://localhost:${PORT}`);
  console.log(`Notes: ${process.env.OPENROUTER_API_KEY ? 'OpenRouter' : 'extractive fallback (no OPENROUTER_API_KEY)'}`);
  queue.requeueStuck();
});
