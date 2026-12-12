// QA fixture generator (macOS only). Uses `say` voices and the bundled ffmpeg-static
// to build webm/opus tracks like the browser recorder produces.
//
//   node test/make-fixtures.js <outDir>
//
// Produces: en-mic.webm, en-tab.webm (two tab voices + a third mic voice, no overlaps),
// hr-mic.webm (Croatian, Lana), silent-mic.webm, silent-tab.webm, th-mic.webm (Thai,
// outside the GET /languages table, to trigger language_detection_failed).
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const ffmpeg = require('ffmpeg-static');

const SR = 16000;
const outDir = path.resolve(process.argv[2] || path.join(__dirname, 'fixtures'));
const tmp = path.join(outDir, 'tmp');
fs.mkdirSync(tmp, { recursive: true });

let n = 0;
// Speak a line and return Float32 samples at 16 kHz mono.
function speak(voice, text) {
  const aiff = path.join(tmp, `l${n}.aiff`);
  const raw = path.join(tmp, `l${n++}.f32`);
  execFileSync('say', ['-v', voice, '-o', aiff, text]);
  execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', aiff, '-ac', '1', '-ar', String(SR), '-f', 'f32le', raw]);
  const buf = fs.readFileSync(raw);
  return new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4);
}

// Lay lines out on a timeline (gap seconds of silence between turns) and write one webm per track.
function build(name, lines, { gap = 0.8, lead = 0.5 } = {}) {
  const clips = lines.map((l) => ({ ...l, pcm: speak(l.voice, l.text) }));
  let t = lead;
  for (const c of clips) { c.start = t; t += c.pcm.length / SR + gap; }
  const total = Math.ceil((t + 0.5) * SR);
  const tracks = {};
  for (const c of clips) {
    tracks[c.track] ||= new Float32Array(total);
    tracks[c.track].set(c.pcm, Math.round(c.start * SR));
  }
  const timeline = [];
  for (const [track, pcm] of Object.entries(tracks)) {
    const raw = path.join(tmp, `${name}-${track}.f32`);
    fs.writeFileSync(raw, Buffer.from(pcm.buffer));
    const out = path.join(outDir, `${name}-${track}.webm`);
    execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', raw,
      '-c:a', 'libopus', '-b:a', '48k', out]);
  }
  for (const c of clips) timeline.push({ track: c.track, voice: c.voice, start: +c.start.toFixed(2), end: +(c.start + c.pcm.length / SR).toFixed(2), text: c.text });
  fs.writeFileSync(path.join(outDir, `${name}-timeline.json`), JSON.stringify(timeline, null, 2));
  return timeline;
}

function silent(name, seconds) {
  const out = path.join(outDir, `${name}.webm`);
  execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', `anullsrc=r=48000:cl=mono`, '-t', String(seconds),
    '-c:a', 'libopus', out]);
}

const A = 'Samantha'; // tab speaker 1
const B = 'Daniel'; // tab speaker 2
const ME = 'Karen'; // mic

build('en', [
  { track: 'mic', voice: ME, text: 'Hi both, thanks for joining. Today I want to agree the scope of the warehouse pilot.' },
  { track: 'tab', voice: A, text: 'Thanks for having us. Our main problem is that the night shift loses track of which trucks were already loaded.' },
  { track: 'tab', voice: B, text: 'And on the finance side we need a clear price per seat before we can sign anything this quarter.' },
  { track: 'mic', voice: ME, text: 'Understood. I will send the proposal by Friday, with pricing for forty seats.' },
  { track: 'tab', voice: A, text: 'Great. We should also pick five dispatchers from the Rotterdam depot to try it first.' },
  { track: 'tab', voice: B, text: 'I need the data processing addendum for our legal team, because our depots are in the European Union.' },
  { track: 'mic', voice: ME, text: 'No problem, I will include the addendum with the proposal. Let us meet again next Tuesday.' },
  { track: 'tab', voice: A, text: 'Tuesday works for me. I will book the meeting room and invite the depot manager.' },
  { track: 'tab', voice: B, text: 'Tuesday is fine for me as well. Thanks everyone, talk soon.' },
]);

build('hr', [
  { track: 'mic', voice: 'Lana', text: 'Dobro jutro svima. Danas planiramo sljedeći sprint i dogovaramo prioritete.' },
  { track: 'mic', voice: 'Lana', text: 'Ja ću poslati popis zadataka do petka, a mi trebamo završiti prijavu korisnika.' },
  { track: 'mic', voice: 'Lana', text: 'Moramo također popraviti greške u izvještajima prije nove verzije aplikacije.' },
]);

build('th', [
  { track: 'mic', voice: 'Kanya', text: 'สวัสดีทุกคน วันนี้เราจะคุยกันเรื่องแผนงานของโครงการใหม่ และกำหนดเวลาส่งงานให้ชัดเจน' },
  { track: 'mic', voice: 'Kanya', text: 'ฉันจะส่งเอกสารสรุปให้ทุกคนภายในวันศุกร์นี้ ขอบคุณมากค่ะ' },
]);

silent('silent-mic', 6);
silent('silent-tab', 6);

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`Fixtures written to ${outDir}`);
for (const f of fs.readdirSync(outDir)) console.log(' ', f, fs.statSync(path.join(outDir, f)).size, 'bytes');
