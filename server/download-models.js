// Pre-downloads every model the processing pipeline needs into server/models/,
// so the first recording does not wait on a download. Run: npm run download-models
require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const { MODEL, loadTranscriber } = require('./processing/whisper');
const { ensureDiarizationModels } = require('./processing/diarization-models');

async function main() {
  console.log(`Downloading Whisper model ${MODEL} (about 500 MB, one time only)...`);
  const seen = new Set();
  await loadTranscriber((p) => {
    if (p.status === 'done' && p.file && !seen.has(p.file)) {
      seen.add(p.file);
      console.log(`  ok ${p.file}`);
    }
  });
  console.log('Whisper model ready.');

  try {
    await ensureDiarizationModels((m) => console.log(m));
    console.log('Speaker diarization models ready.');
  } catch (err) {
    console.log(`Could not download the diarization models: ${err.message}`);
    console.log('Recordings will still work; meeting-tab lines will be labelled "Others".');
  }
  console.log('All done. Models are cached in server/models/.');
}

main().catch((err) => {
  console.error(`Model download failed: ${err.message}`);
  process.exit(1);
});
