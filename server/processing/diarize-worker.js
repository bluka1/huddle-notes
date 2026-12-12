// Child process: speaker diarization of the TAB track only, with sherpa-onnx.
// Runs in its own process so a native crash or a clash with onnxruntime-node
// cannot take down Express; the parent treats any failure as "Others".
//
// Input (IPC message): { pcmPath }
// Output (IPC message): { ok: true, turns: [{ start, end, speaker }] } or { ok: false, message }
const { readPcm } = require('./decode');
const { ensureDiarizationModels } = require('./diarization-models');

const THRESHOLD = Number(process.env.DIARIZATION_THRESHOLD) || 0.5;

const reply = (msg) => process.connected && process.send(msg);

process.on('message', async ({ pcmPath }) => {
  try {
    const models = await ensureDiarizationModels((m) => console.log(`[diarize] ${m}`));
    const sherpa = require('sherpa-onnx-node'); // native addon, loaded only here
    const diarizer = new sherpa.OfflineSpeakerDiarization({
      segmentation: { pyannote: { model: models.segmentation } },
      embedding: { model: models.embedding },
      clustering: { numClusters: -1, threshold: THRESHOLD },
      minDurationOn: 0.3,
      minDurationOff: 0.5,
    });
    const turns = diarizer.process(readPcm(pcmPath));
    reply({ ok: true, turns: turns.map((t) => ({ start: t.start, end: t.end, speaker: t.speaker })) });
  } catch (err) {
    reply({ ok: false, message: err.message });
  }
});

// If the server stops, stop too instead of running on as an orphan.
process.on('disconnect', () => process.exit(0));
