// Local Whisper (transformers.js). Runs inside the transcription worker
// process only, never in the Express process.
const path = require('path');
const { pipeline, env, Tensor } = require('@huggingface/transformers');

const { MODEL } = require('./config');
env.cacheDir = path.join(__dirname, '..', 'models');

// fp32 encoder for accuracy, 8-bit decoder for speed on CPU.
const DTYPE = { encoder_model: 'fp32', decoder_model_merged: 'q8' };

async function loadTranscriber(onProgress) {
  return pipeline('automatic-speech-recognition', MODEL, {
    dtype: DTYPE,
    device: 'cpu',
    progress_callback: onProgress,
  });
}

// transformers.js does not report the detected language (it silently
// defaults to English), so we run one decoder step after <|startoftranscript|>
// and read which language token Whisper would emit next.
async function detectLanguage(transcriber, audio) {
  const { processor, model } = transcriber;
  const { input_features } = await processor(audio);
  const config = model.generation_config;
  const sot = BigInt(config.decoder_start_token_id);
  const decoder_input_ids = new Tensor('int64', BigInt64Array.from([sot]), [1, 1]);
  const { logits } = await model({ input_features, decoder_input_ids });
  const vocab = logits.dims[logits.dims.length - 1];
  const row = logits.data.subarray(logits.data.length - vocab);

  const scores = Object.entries(config.lang_to_id).map(([token, id]) => ({
    code: token.replace(/[<|>]/g, ''),
    logit: row[id],
  }));
  const max = Math.max(...scores.map((s) => s.logit));
  const total = scores.reduce((sum, s) => sum + Math.exp(s.logit - max), 0);
  scores.sort((a, b) => b.logit - a.logit);
  const best = scores[0];
  return { code: best.code, probability: Math.exp(best.logit - max) / total };
}

// Transcribe one audio window. Returns [{ start, end, text }] relative to the
// window, with a null end on the last chunk replaced by the window length.
async function transcribe(transcriber, audio, language) {
  const output = await transcriber(audio, {
    language,
    task: 'transcribe',
    chunk_length_s: 30,
    stride_length_s: 5,
    return_timestamps: true,
  });
  const length = audio.length / 16000;
  return (output.chunks || []).map((c) => {
    const start = Math.max(0, c.timestamp[0] ?? 0);
    let end = c.timestamp[1] ?? length;
    end = Math.min(Math.max(end, start + 0.3), length);
    return { start, end, text: (c.text || '').trim() };
  });
}

module.exports = { MODEL, loadTranscriber, detectLanguage, transcribe };
