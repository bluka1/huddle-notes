// Public endpoints: health check and the language list.
const express = require('express');
const { LANGUAGES } = require('../lib/languages');
const { MODEL } = require('../processing/config');

const router = express.Router();

function health(req, res) {
  const hasKey = Boolean(process.env.OPENROUTER_API_KEY);
  res.json({
    ok: true,
    notes_provider: hasKey ? 'openrouter' : 'fallback',
    notes_model: hasKey ? process.env.OPENROUTER_MODEL || 'openai/gpt-4o-mini' : null,
    whisper_model: MODEL,
  });
}

router.get('/', health);
router.get('/health', health);
router.get('/languages', (req, res) => res.json({ languages: LANGUAGES }));

module.exports = router;
