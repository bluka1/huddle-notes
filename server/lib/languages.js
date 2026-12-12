// The fixed language list from docs/api-contract.md, in contract order.
const LANGUAGES = [
  { code: 'auto', name: 'Auto-detect' },
  { code: 'hr', name: 'Croatian' },
  { code: 'en', name: 'English' },
  { code: 'ar', name: 'Arabic' },
  { code: 'bs', name: 'Bosnian' },
  { code: 'bg', name: 'Bulgarian' },
  { code: 'zh', name: 'Chinese' },
  { code: 'cs', name: 'Czech' },
  { code: 'da', name: 'Danish' },
  { code: 'nl', name: 'Dutch' },
  { code: 'fi', name: 'Finnish' },
  { code: 'fr', name: 'French' },
  { code: 'de', name: 'German' },
  { code: 'el', name: 'Greek' },
  { code: 'hi', name: 'Hindi' },
  { code: 'hu', name: 'Hungarian' },
  { code: 'it', name: 'Italian' },
  { code: 'ja', name: 'Japanese' },
  { code: 'ko', name: 'Korean' },
  { code: 'mk', name: 'Macedonian' },
  { code: 'no', name: 'Norwegian' },
  { code: 'pl', name: 'Polish' },
  { code: 'pt', name: 'Portuguese' },
  { code: 'ro', name: 'Romanian' },
  { code: 'ru', name: 'Russian' },
  { code: 'sr', name: 'Serbian' },
  { code: 'sk', name: 'Slovak' },
  { code: 'sl', name: 'Slovenian' },
  { code: 'es', name: 'Spanish' },
  { code: 'sv', name: 'Swedish' },
  { code: 'tr', name: 'Turkish' },
  { code: 'uk', name: 'Ukrainian' },
];

// Real languages only (no "auto"), used for detection results.
const TRANSCRIPTION_CODES = LANGUAGES.filter((l) => l.code !== 'auto').map((l) => l.code);

function isValidSetting(code) {
  return LANGUAGES.some((l) => l.code === code);
}

function languageName(code) {
  if (!code || code === 'auto') return null;
  const found = LANGUAGES.find((l) => l.code === code);
  return found ? found.name : null;
}

module.exports = { LANGUAGES, TRANSCRIPTION_CODES, isValidSetting, languageName };
