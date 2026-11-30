/**
 * Transcript normalization for Hindi, Hinglish, and English voice inputs.
 * Preserves correction markers (नहीं, nahi, बल्कि, instead, tha) and category/number context.
 */

const DEVANAGARI_DIGITS = {
  '०': '0',
  '१': '1',
  '२': '2',
  '३': '3',
  '४': '4',
  '५': '5',
  '६': '6',
  '७': '7',
  '८': '8',
  '९': '9',
};

/**
 * Convert Devanagari digits (०-९) to ASCII digits (0-9).
 */
export function normalizeDevanagariDigits(text) {
  return text.replace(/[०-९]/g, (ch) => DEVANAGARI_DIGITS[ch] ?? ch);
}

/**
 * Remove Indian/Western grouping commas inside numbers (e.g. 1,50,000 -> 150000, 4,500 -> 4500)
 * while leaving commas between clauses intact.
 */
export function normalizeIndianNumberCommas(text) {
  // Repeatedly collapse digit-comma-digit patterns like 1,50,000 or 4,500
  let prev;
  let current = text;
  do {
    prev = current;
    current = current.replace(/(\d),(\d{2,3})\b/g, '$1$2');
  } while (current !== prev);
  return current;
}

/**
 * Normalize currency symbols and units (₹, Rs., INR, रुपये, रुपए, रु.)
 * into clean spacing so numbers remain intact.
 */
export function normalizeCurrencySymbols(text) {
  return text
    // Spoken Hindi currency prefix, bounded so ordinary words stay intact.
    .replace(/(^|\s)आर\s*एस\.?(?=\s|\d)/g, '$1 ')
    // ₹4500 or ₹ 4500 -> " 4500 "
    .replace(/₹\s*/g, ' ')
    // Rs. 4500 / Rs 4500 / INR 4500 -> " 4500 "
    .replace(/\b(?:rs\.?|inr)\s*/gi, ' ')
    // Devanagari currency words: रुपये, रुपए, रुपया, रु., रु
    .replace(/(?:रुपये|रुपए|रुपया|रु\.?)(?=\s|$|[.,।॥])/g, ' ')
    // Romanized currency words: rupaye, rupay, rupees, rupee
    .replace(/\b(?:rupaye|rupay|rupees|rupee)\b/gi, ' ');
}

/**
 * Normalize Hindi/English punctuation and common spelling variations
 * without stripping meaningful correction words.
 */
export function normalizeTranscript(rawText) {
  if (typeof rawText !== 'string') {
    return '';
  }

  let text = rawText.normalize('NFKC').trim();

  // 1. Convert Devanagari digits to Arabic digits
  text = normalizeDevanagariDigits(text);

  // 2. Remove Indian/international thousand commas inside numbers
  text = normalizeIndianNumberCommas(text);

  // 3. Normalize currency symbols and currency words
  text = normalizeCurrencySymbols(text);

  // 4. Normalize Hindi danda (।, ॥) and sentence-ending dots to spaces/commas carefully
  text = text.replace(/[।॥]+/g, ' ');

  // 5. Common Hinglish / Devanagari spelling normalizations (safe, non-destructive)
  const replacements = [
    [/\bdesel\b|\bdeisel\b|\bdizal\b/gi, 'diesel'],
    [/\bpuncture\b|\bpanchar\b|\bpuncher\b/gi, 'puncture'],
    [/\bkhaana\b/gi, 'khana'],
    [/\bnaasta\b|\bnashta\b/gi, 'nashta'],
    [/\bha+n\b/gi, 'haan'],
    [/\bnah[ei]+\b/gi, 'nahi'],
    [/\bhazar\b/gi, 'hazaar'],
    [/\bchay\b/gi, 'chai'],
    [/\bchalan\b/gi, 'challan'],
    [/\btol\b/gi, 'toll'],
    [/\bparkin\b/gi, 'parking'],
    [/\bloadin\b/gi, 'loading'],
    // Devanagari spelling variants
    [/खाना|खाने/g, 'खाने'],
    [/डीज़ल/g, 'डीजल'],
    [/पंचर|पंक्चर/g, 'पंचर'],
    [/हाँ/g, 'हां'],
    [/नही(?=\s|$|[,!?।])/g, 'नहीं'],
    [/\bnahin\b/gi, 'nahi'],
    [/डिजल/g, 'डीजल'],
    [/हज़ार/g, 'हजार'],
    [/साढे/g, 'साढ़े'],
    [/सवाया/g, 'सवा'],
  ];

  for (const [pattern, replacement] of replacements) {
    text = text.replace(pattern, replacement);
  }

  // 6. Collapse extra whitespace
  text = text.replace(/\s+/g, ' ').trim();

  return text;
}
