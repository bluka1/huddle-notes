// Whisper invents stock phrases on silence or noise ("Thank you.",
// "Thanks for watching!", "Hvala."). This filter drops them.
const ALWAYS_DROP = [
  /thanks? (you )?for watching/i,
  /please subscribe|like and subscribe/i,
  /subtitles? (by|made|created)/i,
  /amara\.org/i,
  /hvala (vam |ti )?(na|što ste) gledanj/iu,
  /pretplatite se/iu,
  /titlove (izradio|napravio)/iu,
];

// Real people say these too, so they are only dropped when barely any sound
// sits under the line.
const WEAK = new Set([
  'thank you', 'thanks', 'thank you very much', 'thank you so much', 'you', 'bye', 'okay', 'ok', 'so',
  'hvala', 'hvala vam', 'hvala lijepa', 'hvala puno', 'bok', 'eto',
]);

function normalize(text) {
  return text.toLowerCase().replace(/[^\p{L}\p{N}\s']/gu, ' ').replace(/\s+/g, ' ').trim();
}

// `speechSeconds` is how much gated speech overlaps the line's time span.
function isHallucination(text, speechSeconds) {
  const norm = normalize(text);
  if (!norm || !/\p{L}/u.test(norm)) return true;
  if (ALWAYS_DROP.some((re) => re.test(text))) return true;
  if (speechSeconds < 0.15) return true;
  if (WEAK.has(norm) && speechSeconds < 1.0) return true;
  const words = norm.split(' ');
  if (words.length >= 12 && new Set(words).size / words.length < 0.25) return true; // looping output
  return false;
}

module.exports = { isHallucination };
