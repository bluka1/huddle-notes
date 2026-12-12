// QA integration tests against a running backend (http://localhost:3001).
//
//   node test/make-fixtures.js <fixturesDir>
//   node test/integration.test.js <fixturesDir> [stateFile]
//
// Uploads prepared audio through POST /meetings (the recorder's own endpoint),
// waits for local processing, and checks every result against docs/api-contract.md.
// Writes the test user and the two-track meeting id to stateFile for the browser checks.
const fs = require('fs');
const path = require('path');

const API = process.env.API_URL || 'http://localhost:3001';
const FIX = path.resolve(process.argv[2] || path.join(__dirname, 'fixtures'));
const STATE = process.argv[3] || path.join(FIX, 'qa-state.json');
const AUDIO_DIR = path.join(__dirname, '..', 'data', 'audio');
const POLL_TIMEOUT_MS = 15 * 60 * 1000;

const results = [];
const bodies = []; // every JSON body, scanned for "[[" at the end
function check(name, ok, detail = '') {
  results.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
}

async function http(method, url, { token, json, form, headers = {} } = {}) {
  const h = { ...headers };
  if (token) h.Authorization = `Bearer ${token}`;
  let body;
  if (json !== undefined) { h['Content-Type'] = 'application/json'; body = JSON.stringify(json); }
  if (form) body = form;
  const res = await fetch(API + url, { method, headers: h, body });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (typeof data === 'object' && data) bodies.push({ url, text });
  return { status: res.status, data, headers: res.headers, text };
}

function fileBlob(name) {
  return new Blob([fs.readFileSync(path.join(FIX, name))], { type: 'audio/webm' });
}

function uploadForm({ mic, tab, title, language, duration }) {
  const f = new FormData();
  if (mic) f.append('mic', fileBlob(mic), 'mic.webm');
  if (tab) f.append('tab', fileBlob(tab), 'tab.webm');
  if (title !== undefined) f.append('title', title);
  if (language !== undefined) f.append('language', language);
  if (duration !== undefined) f.append('duration_seconds', String(duration));
  return f;
}

async function waitDone(id, token) {
  const started = Date.now();
  for (;;) {
    const r = await http('GET', `/meetings/${id}`, { token });
    if (r.status !== 200) return r.data;
    if (r.data.status !== 'processing') return { ...r.data, _seconds: Math.round((Date.now() - started) / 1000) };
    if (Date.now() - started > POLL_TIMEOUT_MS) return r.data;
    await new Promise((res) => setTimeout(res, 3000));
  }
}

const UNAUTH = (r) => r.status === 401 && r.data?.error === 'unauthorized' && r.data?.message === 'Please log in.';
const DETAIL_KEYS = ['id', 'title', 'status', 'error', 'error_code', 'language_setting', 'language', 'language_name',
  'duration_seconds', 'created_at', 'processed_at', 'audio', 'diarization', 'notes_source', 'notes_model', 'summary',
  'speakers', 'action_items', 'segments'];
const sameKeys = (obj, keys) => obj && JSON.stringify(Object.keys(obj).sort()) === JSON.stringify([...keys].sort());

// Shared structural rules for any ready processed meeting.
function checkStructure(label, m) {
  const segs = m.segments;
  check(`${label}: every mic segment is ME`, segs.filter((s) => s.track === 'mic').every((s) => s.speaker_key === 'ME'));
  check(`${label}: every tab segment is S-keyed or OTHERS`,
    segs.filter((s) => s.track === 'tab').every((s) => /^S\d+$/.test(s.speaker_key) || s.speaker_key === 'OTHERS'));
  check(`${label}: segments ordered by start`, segs.every((s, i) => i === 0 || segs[i - 1].start <= s.start));
  const owned = new Set(segs.map((s) => s.speaker_key));
  check(`${label}: no speaker rows without segments`, m.speakers.every((s) => owned.has(s.key)),
    m.speakers.map((s) => s.key).join(','));
  check(`${label}: every segment key has a speaker row`, [...owned].every((k) => m.speakers.some((s) => s.key === k)));
  const sNums = m.speakers.map((s) => /^S(\d+)$/.exec(s.key)).filter(Boolean).map((x) => Number(x[1]));
  check(`${label}: S numbering has no gaps and follows first appearance`,
    sNums.every((n, i) => n === i + 1) &&
    JSON.stringify(m.speakers.filter((s) => /^S/.test(s.key)).map((s) => s.key)) ===
      JSON.stringify([...new Set(segs.filter((s) => s.track === 'tab').map((s) => s.speaker_key))].filter((k) => /^S/.test(k))),
    sNums.join(','));
  if (segs.some((s) => s.track === 'mic')) check(`${label}: ME is first in speakers`, m.speakers[0]?.key === 'ME');
  check(`${label}: segment speaker_name resolved`, segs.every((s) => typeof s.speaker_name === 'string' && s.speaker_name));
  check(`${label}: detail shape matches contract`, sameKeys(m, DETAIL_KEYS), Object.keys(m).join(','));
}

async function main() {
  const stamp = Date.now();
  const userA = { name: 'Daniel Brooks', email: `qa-a-${stamp}@example.com`, password: 'qa-pass-1234' };
  const userB = { name: 'Lena Fischer', email: `qa-b-${stamp}@example.com`, password: 'qa-pass-5678' };

  // --- Public endpoints -----------------------------------------------------
  const health = await http('GET', '/health');
  check('GET /health shape', health.status === 200 && health.data.ok === true && health.data.notes_provider === 'fallback' &&
    health.data.notes_model === null && health.data.whisper_model === 'onnx-community/whisper-small', JSON.stringify(health.data));
  const root = await http('GET', '/');
  check('GET / mirrors /health', root.status === 200 && JSON.stringify(root.data) === JSON.stringify(health.data));
  const langs = await http('GET', '/languages');
  const codes = langs.data?.languages?.map((l) => l.code) || [];
  const expected = ['auto', 'hr', 'en', 'ar', 'bs', 'bg', 'zh', 'cs', 'da', 'nl', 'fi', 'fr', 'de', 'el', 'hi', 'hu', 'it',
    'ja', 'ko', 'mk', 'no', 'pl', 'pt', 'ro', 'ru', 'sr', 'sk', 'sl', 'es', 'sv', 'tr', 'uk'];
  check('GET /languages shape and order', langs.status === 200 && JSON.stringify(codes) === JSON.stringify(expected) &&
    langs.data.languages[0].name === 'Auto-detect' && langs.data.languages.every((l) => sameKeys(l, ['code', 'name'])));

  // --- Auth -----------------------------------------------------------------
  const su = await http('POST', '/auth/signup', { json: { ...userA, email: `  ${userA.email.toUpperCase()} ` } });
  check('signup 201 with access_token + user', su.status === 201 && su.data.access_token &&
    sameKeys(su.data.user, ['id', 'name', 'email', 'created_at']) && su.data.user.email === userA.email);
  let tokenA = su.data.access_token;
  const dup = await http('POST', '/auth/signup', { json: userA });
  check('signup duplicate email 409 email_taken', dup.status === 409 && dup.data.error === 'email_taken' &&
    dup.data.message === 'An account with this email already exists');
  const shortPw = await http('POST', '/auth/signup', { json: { ...userA, email: `x${userA.email}`, password: 'short' } });
  check('signup short password 400', shortPw.status === 400 && shortPw.data.message === 'Password must be at least 8 characters');
  const badEmail = await http('POST', '/auth/signup', { json: { ...userA, email: 'nope' } });
  check('signup invalid email 400', badEmail.status === 400 && badEmail.data.message === 'Please enter a valid email');
  const noName = await http('POST', '/auth/signup', { json: { ...userA, name: ' ', email: `y${userA.email}` } });
  check('signup missing name 400', noName.status === 400 && noName.data.message === 'Please enter your name');
  const wrong = await http('POST', '/auth/login', { json: { email: userA.email, password: 'wrong-password' } });
  check('login wrong password 401 invalid_credentials', wrong.status === 401 && wrong.data.error === 'invalid_credentials' &&
    wrong.data.message === 'Invalid email or password');
  const li = await http('POST', '/auth/login', { json: { email: userA.email, password: userA.password } });
  check('login 200', li.status === 200 && li.data.access_token && li.data.user.email === userA.email);
  tokenA = li.data.access_token;
  const me = await http('GET', '/auth/me', { token: tokenA });
  check('GET /auth/me 200', me.status === 200 && sameKeys(me.data.user, ['id', 'name', 'email', 'created_at']));
  check('no password_hash / user_id leaked', !/password_hash|user_id|token_version/.test(su.text + li.text + me.text));

  check('GET /meetings missing token 401', UNAUTH(await http('GET', '/meetings')));
  check('GET /meetings invalid token 401', UNAUTH(await http('GET', '/meetings', { token: 'not-a-jwt' })));
  check('GET /auth/me missing token 401', UNAUTH(await http('GET', '/auth/me')));
  check('GET /auth/me invalid token 401', UNAUTH(await http('GET', '/auth/me', { token: 'expired' })));
  check('GET /meetings with ?token= 401 (query token only on audio)', UNAUTH(await http('GET', `/meetings?token=${tokenA}`)));
  check('GET /meetings empty list for new user', JSON.stringify((await http('GET', '/meetings', { token: tokenA })).data) === '{"meetings":[]}');

  // --- Upload validation ----------------------------------------------------
  const noMic = await http('POST', '/meetings', { token: tokenA, form: uploadForm({ tab: 'en-tab.webm' }) });
  check('POST /meetings without mic 400', noMic.status === 400 && noMic.data.error === 'validation_error' &&
    noMic.data.message === 'A microphone recording is required');
  const badLang = await http('POST', '/meetings', { token: tokenA, form: uploadForm({ mic: 'en-mic.webm', language: 'xx' }) });
  check('POST /meetings unsupported language 400', badLang.status === 400 && badLang.data.message === 'Unsupported language');
  const thLang = await http('POST', '/meetings', { token: tokenA, form: uploadForm({ mic: 'en-mic.webm', language: 'th' }) });
  check('POST /meetings language outside table (th) 400', thLang.status === 400);
  check('no meeting created by rejected uploads', (await http('GET', '/meetings', { token: tokenA })).data.meetings.length === 0);

  // --- Uploads (queued in this order) ---------------------------------------
  const up = {};
  const two = await http('POST', '/meetings', { token: tokenA,
    form: uploadForm({ mic: 'en-mic.webm', tab: 'en-tab.webm', title: 'QA warehouse pilot call', duration: 54 }) });
  up.two = two.data;
  check('two-track upload 201 processing with empty children', two.status === 201 && two.data.status === 'processing' &&
    two.data.summary === null && two.data.speakers.length === 0 && two.data.segments.length === 0 &&
    two.data.action_items.length === 0 && two.data.language_setting === 'auto' && two.data.audio.mic && two.data.audio.tab &&
    sameKeys(two.data, DETAIL_KEYS), JSON.stringify({ status: two.status, st: two.data?.status }));
  check('upload stored files on disk', fs.existsSync(path.join(AUDIO_DIR, two.data.id, 'mic.webm')) &&
    fs.existsSync(path.join(AUDIO_DIR, two.data.id, 'tab.webm')));

  // Retry while processing -> 409 already_processing.
  const busy = await http('POST', `/meetings/${two.data.id}/retry`, { token: tokenA });
  check('retry while processing 409 already_processing', busy.status === 409 && busy.data.error === 'already_processing');

  up.mic = (await http('POST', '/meetings', { token: tokenA, form: uploadForm({ mic: 'en-mic.webm' }) })).data;
  check('untitled upload gets "Meeting on <Mon D, YYYY, HH:MM>"', /^Meeting on [A-Z][a-z]{2} \d{1,2}, \d{4}, \d{2}:\d{2}$/.test(up.mic.title), up.mic.title);
  up.hr = (await http('POST', '/meetings', { token: tokenA, form: uploadForm({ mic: 'hr-mic.webm', language: 'hr', title: 'QA hr' }) })).data;
  check('hr upload stores language_setting "hr"', up.hr.language_setting === 'hr');
  up.silent = (await http('POST', '/meetings', { token: tokenA,
    form: uploadForm({ mic: 'silent-mic.webm', tab: 'silent-tab.webm', title: 'QA silent' }) })).data;
  up.th = (await http('POST', '/meetings', { token: tokenA, form: uploadForm({ mic: 'th-mic.webm', title: 'QA thai', language: '' }) })).data;
  check('empty language field defaults to "auto"', up.th.language_setting === 'auto');

  const list = (await http('GET', '/meetings', { token: tokenA })).data.meetings;
  check('list newest first, processing at top', list[0].id === up.th.id && list.every((m, i) => i === 0 || list[i - 1].created_at >= m.created_at));
  check('list item shape', list.every((m) => sameKeys(m, ['id', 'title', 'status', 'language', 'language_name', 'duration_seconds', 'created_at'])));

  // --- Second user isolation (while A's meetings exist) ----------------------
  const sb = await http('POST', '/auth/signup', { json: userB });
  const tokenB = sb.data.access_token;
  check('user B sees empty list', JSON.stringify((await http('GET', '/meetings', { token: tokenB })).data) === '{"meetings":[]}');
  const bGet = await http('GET', `/meetings/${up.two.id}`, { token: tokenB });
  check("user B GET A's meeting 404 not_found", bGet.status === 404 && bGet.data.error === 'not_found' && bGet.data.message === 'Meeting not found');
  check("user B PUT A's meeting 404", (await http('PUT', `/meetings/${up.two.id}`, { token: tokenB, json: { title: 'x' } })).status === 404);
  check("user B DELETE A's meeting 404", (await http('DELETE', `/meetings/${up.two.id}`, { token: tokenB })).status === 404);
  check("user B retry A's meeting 404", (await http('POST', `/meetings/${up.two.id}/retry`, { token: tokenB })).status === 404);
  check("user B rename A's speaker 404", (await http('PUT', `/meetings/${up.two.id}/speakers/ME`, { token: tokenB, json: { name: 'x' } })).status === 404);
  check("user B audio of A's meeting 404", (await http('GET', `/meetings/${up.two.id}/audio/mic?token=${tokenB}`)).status === 404);
  check('unknown meeting id 404', (await http('GET', '/meetings/00000000-0000-4000-8000-000000000000', { token: tokenA })).status === 404);

  // --- Wait for processing -------------------------------------------------
  console.log('\nWaiting for processing (one meeting at a time)...');
  const done = {};
  for (const k of ['two', 'mic', 'hr', 'silent', 'th']) {
    done[k] = await waitDone(up[k].id, tokenA);
    console.log(`  ${k}: ${done[k].status} after ${done[k]._seconds}s (${done[k].error_code || ''})`);
    delete done[k]._seconds;
  }

  // Two-track meeting.
  const m = done.two;
  check('two-track meeting ready', m.status === 'ready', m.error || '');
  if (m.status === 'ready') {
    checkStructure('two-track', m);
    check('two-track diarization is "speakers" or "others"', ['speakers', 'others'].includes(m.diarization), m.diarization);
    check('two-track language "en", language_name "English", language_setting "auto"',
      m.language === 'en' && m.language_name === 'English' && m.language_setting === 'auto');
    check('two-track notes_source "fallback", notes_model null', m.notes_source === 'fallback' && m.notes_model === null);
    check('two-track has mic and tab segments', m.segments.some((s) => s.track === 'mic') && m.segments.some((s) => s.track === 'tab'));
    check('two-track summary non-empty', typeof m.summary === 'string' && m.summary.length > 20);
    check('two-track error/error_code null, processed_at set', m.error === null && m.error_code === null && Boolean(m.processed_at));
    const proposal = m.action_items.find((a) => /proposal/i.test(a.text) && /friday/i.test(a.text));
    check('fallback extracts "send the proposal by Friday" owned by ME', proposal && proposal.owner_key === 'ME' && proposal.owner_name === 'Me',
      proposal ? `${proposal.text} -> ${proposal.owner_key}` : m.action_items.map((a) => a.text).join(' | '));
    check('two-track duration from decoded audio', Math.abs(m.duration_seconds - 53) <= 3, String(m.duration_seconds));
    const tabKeys = [...new Set(m.segments.filter((s) => s.track === 'tab').map((s) => s.speaker_key))];
    console.log(`  DIARIZATION: ${m.diarization}, tab speakers: ${tabKeys.join(', ')}`);
    console.log('  Transcript:');
    m.segments.forEach((s) => console.log(`    ${s.start.toFixed(1).padStart(5)} ${s.track} ${s.speaker_key.padEnd(6)} ${s.text}`));
    console.log('  Action items:', JSON.stringify(m.action_items.map((a) => [a.text, a.owner_key])));
    console.log('  Summary:', m.summary);

    // Speaker rename.
    const target = m.speakers.find((s) => s.key !== 'ME') || m.speakers[0];
    const ren = await http('PUT', `/meetings/${m.id}/speakers/${target.key}`, { token: tokenA, json: { name: '  Priya Shah  ' } });
    check('PUT speaker rename 200, trimmed, applied to segments', ren.status === 200 &&
      ren.data.speakers.find((s) => s.key === target.key).name === 'Priya Shah' &&
      ren.data.segments.filter((s) => s.speaker_key === target.key).every((s) => s.speaker_name === 'Priya Shah'));
    const long = await http('PUT', `/meetings/${m.id}/speakers/ME`, { token: tokenA, json: { name: 'A'.repeat(80) } });
    check('speaker name capped at 60 chars', long.status === 200 && long.data.speakers.find((s) => s.key === 'ME').name.length === 60);
    const meBack = await http('PUT', `/meetings/${m.id}/speakers/ME`, { token: tokenA, json: { name: 'Daniel' } });
    check('ME renamed updates action item owner_name', meBack.data.action_items.filter((a) => a.owner_key === 'ME').every((a) => a.owner_name === 'Daniel'));
    const empty = await http('PUT', `/meetings/${m.id}/speakers/ME`, { token: tokenA, json: { name: '   ' } });
    check('PUT speaker empty name 400', empty.status === 400 && empty.data.message === 'Name cannot be empty');
    const unk = await http('PUT', `/meetings/${m.id}/speakers/S99`, { token: tokenA, json: { name: 'Ghost' } });
    check('PUT unknown speaker 404 "Speaker not found"', unk.status === 404 && unk.data.message === 'Speaker not found');

    // Title rename.
    const t = await http('PUT', `/meetings/${m.id}`, { token: tokenA, json: { title: 'Warehouse pilot scoping', status: 'failed' } });
    check('PUT title 200, unknown fields ignored', t.status === 200 && t.data.title === 'Warehouse pilot scoping' && t.data.status === 'ready');
    const te = await http('PUT', `/meetings/${m.id}`, { token: tokenA, json: { title: '  ' } });
    check('PUT empty title 400', te.status === 400 && te.data.message === 'Title cannot be empty');

    // Audio.
    const a1 = await fetch(`${API}/meetings/${m.id}/audio/mic?token=${encodeURIComponent(tokenA)}`);
    const a1len = (await a1.arrayBuffer()).byteLength;
    check('audio ?token= 200 audio/webm', a1.status === 200 && /audio\/webm/.test(a1.headers.get('content-type')) && a1len > 1000,
      `${a1.status} ${a1.headers.get('content-type')} ${a1len}`);
    const a2 = await fetch(`${API}/meetings/${m.id}/audio/tab`, { headers: { Authorization: `Bearer ${tokenA}`, Range: 'bytes=0-99' } });
    const a2len = (await a2.arrayBuffer()).byteLength;
    check('audio Range request 206 with 100 bytes', a2.status === 206 && a2len === 100 && /^bytes 0-99\//.test(a2.headers.get('content-range') || ''),
      `${a2.status} ${a2.headers.get('content-range')}`);
    const a3 = await http('GET', `/meetings/${m.id}/audio/mix?token=${tokenA}`);
    check('audio bad track 400', a3.status === 400);
    check('audio without token 401', UNAUTH(await http('GET', `/meetings/${m.id}/audio/mic`)));
    check('audio invalid ?token= 401', UNAUTH(await http('GET', `/meetings/${m.id}/audio/mic?token=expired`)));
  }

  // Mic-only meeting.
  const mo = done.mic;
  check('mic-only ready, diarization "none"', mo.status === 'ready' && mo.diarization === 'none', `${mo.status} ${mo.diarization}`);
  if (mo.status === 'ready') {
    checkStructure('mic-only', mo);
    check('mic-only: every segment is ME, speakers == [ME]', mo.segments.every((s) => s.speaker_key === 'ME' && s.track === 'mic') &&
      mo.speakers.length === 1 && mo.speakers[0].key === 'ME' && mo.speakers[0].name === 'Me');
    check('mic-only audio flags', mo.audio.mic === true && mo.audio.tab === false);
    check('mic-only tab audio 404', (await http('GET', `/meetings/${mo.id}/audio/tab?token=${tokenA}`)).status === 404);
  }

  // Croatian with explicit language.
  const hr = done.hr;
  check('hr meeting ready with language "hr", language_setting "hr"', hr.status === 'ready' && hr.language === 'hr' &&
    hr.language_name === 'Croatian' && hr.language_setting === 'hr', `${hr.status} ${hr.language} ${hr.error || ''}`);
  if (hr.status === 'ready') {
    checkStructure('hr', hr);
    console.log('  hr transcript:', hr.segments.map((s) => s.text).join(' | '));
    console.log('  hr action items:', JSON.stringify(hr.action_items.map((a) => [a.text, a.owner_key])));
    check('hr transcript looks Croatian', /[čćšžđ]|planiramo|sprint|zadataka|petka/i.test(hr.segments.map((s) => s.text).join(' ')));
  }

  // Silent.
  const si = done.silent;
  check('silent meeting ready, "No speech detected.", language null, empty arrays', si.status === 'ready' &&
    si.summary === 'No speech detected.' && si.language === null && si.language_name === null &&
    si.segments.length === 0 && si.action_items.length === 0 && si.speakers.length === 0,
    JSON.stringify({ s: si.status, sum: si.summary, l: si.language, d: si.diarization }));
  check('silent with tab: diarization "others"', si.diarization === 'others', si.diarization);

  // Thai -> language_detection_failed, then retry with English.
  const th = done.th;
  check('Thai auto-detect -> failed language_detection_failed with exact message', th.status === 'failed' &&
    th.error_code === 'language_detection_failed' && th.error === 'Could not detect the meeting language. Choose the language and retry.' &&
    th.language === null, `${th.status} ${th.error_code} ${th.language}`);
  const thBad = await http('POST', `/meetings/${th.id}/retry`, { token: tokenA, json: { language: 'th' } });
  check('retry with unsupported language 400', thBad.status === 400 && thBad.data.message === 'Unsupported language');
  const rt = await http('POST', `/meetings/${th.id}/retry`, { token: tokenA, json: { language: 'en' } });
  check('retry with {language:"en"} 200 processing, errors cleared', rt.status === 200 && rt.data.status === 'processing' &&
    rt.data.error === null && rt.data.error_code === null && rt.data.language_setting === 'en' &&
    rt.data.segments.length === 0 && rt.data.summary === null);
  const th2 = await waitDone(th.id, tokenA);
  check('retried meeting reprocessed in "en"', th2.status === 'ready' && th2.language === 'en', `${th2.status} ${th2.language} ${th2.error || ''}`);

  // Retry with no body on a ready meeting keeps the setting.
  const rk = await http('POST', `/meetings/${mo.id}/retry`, { token: tokenA });
  check('retry without body keeps language_setting', rk.status === 200 && rk.data.language_setting === 'auto' && rk.data.status === 'processing');
  await waitDone(mo.id, tokenA);

  // Seeded meeting retry -> 409 no_audio.
  const demo = await http('POST', '/auth/login', { json: { email: 'demo@huddlenotes.app', password: 'demo1234' } });
  const demoList = (await http('GET', '/meetings', { token: demo.data.access_token })).data.meetings;
  check('demo user lists 3 seeded meetings newest first', demoList.length === 3 &&
    demoList.every((x, i) => i === 0 || demoList[i - 1].created_at >= x.created_at), demoList.map((x) => x.title).join(' / '));
  const seeded = await http('POST', `/meetings/${demoList[0].id}/retry`, { token: demo.data.access_token });
  check('retry on seeded meeting 409 no_audio', seeded.status === 409 && seeded.data.error === 'no_audio' &&
    seeded.data.message === 'This meeting has no recording to process');
  for (const d of demoList) {
    const det = (await http('GET', `/meetings/${d.id}`, { token: demo.data.access_token })).data;
    checkStructure(`seed "${d.title}"`, det);
    check(`seed "${d.title}" >= 15 segments, no audio`, det.segments.length >= 15 && !det.audio.mic && !det.audio.tab);
  }

  // Delete.
  const delId = done.hr.id;
  const del = await http('DELETE', `/meetings/${delId}`, { token: tokenA });
  check('DELETE 204', del.status === 204 && del.text === '');
  check('DELETE removed server/data/audio/<id>', !fs.existsSync(path.join(AUDIO_DIR, delId)));
  check('deleted meeting 404', (await http('GET', `/meetings/${delId}`, { token: tokenA })).status === 404);
  check('DELETE again 404', (await http('DELETE', `/meetings/${delId}`, { token: tokenA })).status === 404);

  // Placeholders never leak.
  const leaks = bodies.filter((b) => b.text.includes('[['));
  check('no response body contains "[["', leaks.length === 0, leaks.map((l) => l.url).join(','));

  // Old token after logout (C1), on user B so user A stays usable for the browser.
  const oldB = tokenB;
  const lo = await http('POST', '/auth/logout', { token: oldB });
  check('POST /auth/logout 204', lo.status === 204);
  check('old token: GET /auth/me 401', UNAUTH(await http('GET', '/auth/me', { token: oldB })));
  check('old token: GET /meetings 401', UNAUTH(await http('GET', '/meetings', { token: oldB })));
  check('old token: POST /auth/logout again 401', UNAUTH(await http('POST', '/auth/logout', { token: oldB })));
  const newB = (await http('POST', '/auth/login', { json: { email: userB.email, password: userB.password } })).data.access_token;
  check('login after logout issues a working token', (await http('GET', '/auth/me', { token: newB })).status === 200);

  fs.writeFileSync(STATE, JSON.stringify({ userA, userB, twoTrackId: up.two.id, micOnlyId: up.mic.id }, null, 2));
  const passed = results.filter((r) => r.ok).length;
  console.log(`\n${passed}/${results.length} integration checks passed`);
  results.filter((r) => !r.ok).forEach((r) => console.log(`  FAILED: ${r.name} ${r.detail}`));
  process.exit(passed === results.length ? 0 : 1);
}

main().catch((err) => { console.error(err); process.exit(2); });
