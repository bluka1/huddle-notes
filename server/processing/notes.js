// Meeting notes: OpenRouter when OPENROUTER_API_KEY is set, otherwise (or on
// any error) the extractive fallback. Only transcript text is sent.
const { OPENROUTER_MODEL } = require('./config');
const { languageName } = require('../lib/languages');
const { fallbackNotes } = require('./fallback-notes');

const TIMEOUT_MS = 90_000;
const KEY_RE = /\[\[?\s*(ME|OTHERS|S\d+)\s*\]?\]/gi;

// "[S1]" / "[[S1]]" -> "[[S1]]" for keys that exist; unknown keys lose brackets.
function toPlaceholders(text, keys) {
  return text.replace(KEY_RE, (_, k) => (keys.includes(k.toUpperCase()) ? `[[${k.toUpperCase()}]]` : k));
}

function buildPrompt(segments, keys, language) {
  const name = languageName(language) || language;
  const transcript = segments.map((s) => `[${s.speaker_key}] ${s.text}`).join('\n').slice(0, 100_000);
  return [
    `Write notes for the meeting transcript below. The meeting language is ${name}.`,
    `Write the summary and every action item in ${name}.`,
    `Speakers are identified only by keys in square brackets: ${keys.map((k) => `[${k}]`).join(', ')}.`,
    '[ME] is the person who recorded the meeting. Refer to speakers only by their key in square brackets,',
    'for example [S1]. Never invent names.',
    'Reply with JSON only, exactly in this shape:',
    '{"summary": "one short paragraph, 2 to 4 sentences", "action_items": [{"text": "...", "owner": "S1"}]}',
    '"owner" is one of the speaker keys without brackets, or null. Use [] when there are no action items.',
    '',
    'Transcript:',
    transcript,
  ].join('\n');
}

function parseNotes(content, keys) {
  const text = String(content || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const data = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
  if (typeof data.summary !== 'string' || !data.summary.trim()) throw new Error('Missing summary');
  if (!Array.isArray(data.action_items)) throw new Error('Missing action_items');

  const actionItems = data.action_items
    .filter((a) => a && typeof a.text === 'string' && a.text.trim())
    .map((a) => {
      const owner = typeof a.owner === 'string' ? a.owner.replace(/[[\]\s]/g, '').toUpperCase() : null;
      return { text: toPlaceholders(a.text.trim(), keys), owner_key: keys.includes(owner) ? owner : null };
    });
  return { summary: toPlaceholders(data.summary.trim(), keys), actionItems };
}

async function openRouterNotes(segments, keys, language) {
  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: OPENROUTER_MODEL,
      temperature: 0.2,
      messages: [
        { role: 'system', content: 'You write concise meeting notes. You always reply with a single JSON object and nothing else.' },
        { role: 'user', content: buildPrompt(segments, keys, language) },
      ],
    }),
  });
  if (!res.ok) throw new Error(`OpenRouter returned ${res.status}`);
  const body = await res.json();
  return parseNotes(body.choices?.[0]?.message?.content, keys);
}

// segments: [{ speaker_key, text }] in time order; speakers: [{ key }].
async function writeNotes(segments, speakers, language) {
  const keys = speakers.map((s) => s.key);
  if (process.env.OPENROUTER_API_KEY) {
    try {
      const notes = await openRouterNotes(segments, keys, language);
      return { source: 'ai', model: OPENROUTER_MODEL, ...notes };
    } catch (err) {
      console.log(`[notes] OpenRouter failed (${err.message}), using the extractive fallback`);
    }
  }
  return fallbackNotes(segments);
}

module.exports = { writeNotes, parseNotes, toPlaceholders };
