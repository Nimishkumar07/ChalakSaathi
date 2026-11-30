// Presentation only: numbers come from an authorized server-generated response.
// No LLM, arithmetic authority, category inference or financial state mutation.
const small = 'शून्य एक दो तीन चार पांच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उनासी अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पंचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे'.split(' ');
export function numberToHindi(value) {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error('Invalid spoken number');
  if (value < 100) return small[value];
  for (const [scale, label] of [[10000000, 'करोड़'], [100000, 'लाख'], [1000, 'हजार'], [100, 'सौ']]) {
    if (value >= scale) return `${numberToHindi(Math.floor(value / scale))} ${label}${value % scale ? ' ' + numberToHindi(value % scale) : ''}`;
  }
}
export function hindiSpeechText(text) {
  return text.replaceAll('मरम्मत/पंचर', 'पंचर').replaceAll('डीजल/ईंधन', 'डीजल')
    .replace(/(-?\d[\d,]*(?:\.\d{1,2})?)(\s*रुपये)?/g, (_, raw, unit = '') => {
      const negative = raw.startsWith('-'); const [whole, fraction] = raw.replace(/[-,]/g, '').split('.');
      const words = (negative ? 'माइनस ' : '') + numberToHindi(Number(whole));
      return fraction ? `${words} रुपये और ${numberToHindi(Number(fraction.padEnd(2, '0')))} पैसे` : words + unit;
    });
}
