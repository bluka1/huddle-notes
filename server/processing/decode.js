// Decode any recorded track (webm/opus) to 16 kHz mono float32 PCM using the
// bundled ffmpeg binary (ffmpeg-static), so no system ffmpeg is needed.
const fs = require('fs');
const { spawn } = require('child_process');
const ffmpegPath = require('ffmpeg-static');

const SAMPLE_RATE = 16000;

function bufferToFloat32(buf) {
  // Copy into a fresh, aligned Float32Array (Node buffers may be unaligned).
  const out = new Float32Array(Math.floor(buf.length / 4));
  Buffer.from(out.buffer).set(buf.subarray(0, out.length * 4));
  return out;
}

function decodeToPcm(inputPath) {
  return new Promise((resolve, reject) => {
    const args = ['-hide_banner', '-loglevel', 'error', '-i', inputPath,
      '-vn', '-ac', '1', '-ar', String(SAMPLE_RATE), '-f', 'f32le', 'pipe:1'];
    const proc = spawn(ffmpegPath, args);
    const chunks = [];
    let stderr = '';
    proc.stdout.on('data', (c) => chunks.push(c));
    proc.stderr.on('data', (c) => { stderr += c; });
    proc.on('error', reject);
    proc.on('close', (code) => {
      if (code !== 0) return reject(new Error(`ffmpeg exited with ${code}: ${stderr.trim()}`));
      resolve(bufferToFloat32(Buffer.concat(chunks)));
    });
  });
}

// PCM files are how the main process hands audio to the worker processes.
function writePcm(filePath, samples) {
  fs.writeFileSync(filePath, Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength));
}

function readPcm(filePath) {
  return bufferToFloat32(fs.readFileSync(filePath));
}

module.exports = { SAMPLE_RATE, decodeToPcm, writePcm, readPcm };
