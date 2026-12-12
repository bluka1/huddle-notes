// Extractive notes, used when OpenRouter is not configured or fails.
// Works for any language (Unicode-aware) with English + Croatian patterns.

const STOPWORDS = new Set((
  'the a an and or but if then so to of in on at for with from by is are was were be been being it its this that ' +
  'these those i you he she we they me him her us them my your our their what which who when where why how ' +
  'do does did have has had not no yes just like really very can could would should will shall may might ' +
  'um uh yeah okay ok right well also about there here than too some any all more most into over out up down ' +
  'i\'m i\'ll we\'ll it\'s that\'s don\'t you\'re we\'re they\'re ' +
  'i u je su sam smo ste si se da ne na za od do po s sa iz ili ali a pa to taj ta ono ovo ovaj ova što kako ' +
  'koji koja koje kad kada gdje jer će ću ćemo bi bih biti bio bila bilo ima imam imamo nije nisu još samo već ' +
  'mi vi oni ja ti on ona ono me te ga mu joj nas vas ih li onda evo eto dobro ok super baš malo jako'
).split(/\s+/));

const tokenize = (text) => (text.toLocaleLowerCase().match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)?/gu) || []);

// Unicode-safe word boundaries (\b only understands ASCII letters).
const B = '(?<![\\p{L}\\p{N}])';
const E = '(?![\\p{L}\\p{N}])';
const words = (list) => new RegExp(`${B}(?:${list.join('|')})${E}`, 'iu');

const COMMITMENT = words([
  "i['’]ll", 'i will', "i['’]m going to", "we['’]ll", 'we will', 'we need to', 'we should', "let['’]s",
  'action item', 'follow up', 'follow-up', 'by (?:monday|tuesday|wednesday|thursday|friday|tomorrow|end of (?:day|week))',
  'ću', 'ćemo', 'trebamo', 'moramo', 'pošaljem', 'pošaljemo', 'javim', 'javimo', 'dogovorili smo', 'dogovoreno',
]);
const FIRST_PERSON_START = new RegExp(`^(?:i['’]ll|i will|i['’]m going to|i can|ja ću|ću|\\p{L}+ ću|pošaljem|javim)${E}`, 'iu');
const FILLER_START = /^(?:(?:ok(?:ay)?|so|yes|yeah|sure|great|perfect|right|alright|dobro|u redu|super|može|da|ajde|onda|evo|odlično|mogu|naravno)[\s,.!]+)+/iu;

function sentencesFrom(segments) {
  const out = [];
  for (const seg of segments) {
    for (const text of seg.text.split(/(?<=[.!?…])\s+/u)) {
      const clean = text.trim();
      if (tokenize(clean).length >= 3) out.push({ text: clean, speaker_key: seg.speaker_key, index: out.length });
    }
  }
  return out;
}

function summarize(sentences) {
  const freq = new Map();
  for (const s of sentences) {
    for (const w of tokenize(s.text)) if (w.length > 2 && !STOPWORDS.has(w)) freq.set(w, (freq.get(w) || 0) + 1);
  }
  const scored = sentences.map((s) => {
    const content = tokenize(s.text).filter((w) => freq.has(w));
    // Square root favours informative sentences without letting long ones win by length alone.
    const score = content.reduce((sum, w) => sum + freq.get(w), 0) / Math.sqrt(Math.max(4, content.length));
    return { ...s, score };
  });
  const count = Math.min(sentences.length, Math.max(3, Math.min(5, Math.round(sentences.length / 8))));
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, count)
    .sort((a, b) => a.index - b.index)
    .map((s) => s.text)
    .join(' ');
}

function actionItems(sentences) {
  const items = [];
  const seen = new Set();
  for (const s of sentences) {
    if (s.text.endsWith('?') || !COMMITMENT.test(s.text)) continue; // questions are not commitments
    const key = s.text.toLocaleLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const firstPerson = FIRST_PERSON_START.test(s.text.replace(FILLER_START, ''));
    items.push({ text: s.text.slice(0, 240), owner_key: firstPerson ? s.speaker_key : null });
    if (items.length >= 8) break;
  }
  return items;
}

// segments: [{ text, speaker_key }] in time order.
function fallbackNotes(segments) {
  const sentences = sentencesFrom(segments);
  const summary = sentences.length ? summarize(sentences) : segments.map((s) => s.text).join(' ').slice(0, 500);
  return { source: 'fallback', model: null, summary, actionItems: actionItems(sentences) };
}

module.exports = { fallbackNotes };
