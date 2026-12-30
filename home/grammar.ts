// Facts are written to Linda: "You pressed "Buy" and nothing happened." On her receipt
// they're about her, and in her diary they're by her. Words inside quotes belong to the
// website, so nobody touches those.
const DOES =
  "(?=\\s+(?:'d|had|have|were|was|could|couldn't|can't|tried|pressed|got|thought|arrived|did|didn't|typed|waited|managed|still|ended|reached|came|wanted|decided|stopped|dragged|clicked|chose|told|went|saw|want|closed|ran|never|stayed|are|don't|meant|looked|scrolled|opened|left|gave|can|would|will|might|may|must|should)\\b)";
const outsideQuotes = (f: string, change: (s: string) => string) =>
  f
    .split(/("[^"]*")/)
    .map((x, i) => (i % 2 ? x : change(x)))
    .join('');
const like = (a: string) => (m: string) => (m[0] === 'Y' ? a[0].toUpperCase() + a.slice(1) : a);

export const asShe = (f: string) =>
  outsideQuotes(f, (x) =>
    x
      .replace(/\byou'd\b/gi, like("she'd"))
      .replace(/\byou've\b/gi, like("she's"))
      .replace(/\byou were\b/gi, like('she was'))
      .replace(/\byou are\b/gi, like('she is'))
      .replace(/\byou're\b/gi, like("she's"))
      .replace(/\byou don't\b/gi, like("she doesn't"))
      .replace(new RegExp(`\\byou\\b${DOES}`, 'g'), 'she')
      .replace(/\b(your|my)\b/gi, like('her'))
      .replace(/\bYou\b/g, 'She')
      .replace(/\byou\b/g, 'her'),
  );
export const asI = (f: string) =>
  outsideQuotes(f, (x) =>
    x
      .replace(/\byou'd\b/gi, "I'd")
      .replace(/\byou've\b/gi, "I've")
      .replace(/\byou were\b/gi, 'I was')
      .replace(/\byou are\b/gi, 'I am')
      .replace(/\byou're\b/gi, "I'm")
      .replace(new RegExp(`\\byou\\b${DOES}`, 'g'), 'I')
      .replace(/\byour\b/gi, like('my'))
      .replace(/\bYou\b/g, 'I')
      .replace(/\byou\b/g, 'me'),
  );
/** A sentence that ends in somebody else's sentence only needs one full stop. */
export const oneStop = (f: string) => f.replace(/([.!?…])"\.(?=\s|$)/g, '$1"');
