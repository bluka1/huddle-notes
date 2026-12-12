// Finds (and downloads on first use) the sherpa-onnx speaker diarization
// models: pyannote segmentation + a speaker-embedding model, from the public
// sherpa-onnx GitHub releases. Stored in server/models/.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const MODELS_DIR = path.join(__dirname, '..', 'models');
const RELEASES = 'https://github.com/k2-fsa/sherpa-onnx/releases/download';

const SEGMENTATION = {
  url: `${RELEASES}/speaker-segmentation-models/sherpa-onnx-pyannote-segmentation-3-0.tar.bz2`,
  file: path.join(MODELS_DIR, 'sherpa-onnx-pyannote-segmentation-3-0', 'model.onnx'),
};
const EMBEDDING = {
  url: `${RELEASES}/speaker-recongition-models/3dspeaker_speech_eres2net_base_sv_zh-cn_3dspeaker_16k.onnx`,
  file: path.join(MODELS_DIR, '3dspeaker_speech_eres2net_base_sv_zh-cn_3dspeaker_16k.onnx'),
};

async function download(url, dest) {
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) throw new Error(`Download failed (${res.status}) for ${url}`);
  const tmp = `${dest}.part`;
  fs.writeFileSync(tmp, Buffer.from(await res.arrayBuffer()));
  fs.renameSync(tmp, dest);
}

async function ensureDiarizationModels(log = console.log) {
  fs.mkdirSync(MODELS_DIR, { recursive: true });
  if (!fs.existsSync(SEGMENTATION.file)) {
    log('Downloading speaker segmentation model (7 MB)...');
    const archive = path.join(MODELS_DIR, 'segmentation.tar.bz2');
    await download(SEGMENTATION.url, archive);
    execFileSync('tar', ['-xjf', archive, '-C', MODELS_DIR]);
    fs.unlinkSync(archive);
  }
  if (!fs.existsSync(EMBEDDING.file)) {
    log('Downloading speaker embedding model (40 MB)...');
    await download(EMBEDDING.url, EMBEDDING.file);
  }
  return { segmentation: SEGMENTATION.file, embedding: EMBEDDING.file };
}

module.exports = { MODELS_DIR, ensureDiarizationModels };
