// Model names, read from optional env vars. Kept separate from whisper.js so
// the Express process never loads transformers.js.
require('../lib/env');

module.exports = {
  MODEL: process.env.WHISPER_MODEL || 'onnx-community/whisper-small',
  OPENROUTER_MODEL: process.env.OPENROUTER_MODEL || 'openai/gpt-4o-mini',
};
