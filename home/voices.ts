// Records every line Linda has ready, once, so they play the moment she needs them.
// Run after the first deploy, and again whenever bank.ts changes: node home/voices.ts
import { everyLine } from './bank.ts';
import { speak } from './voice.ts';

setTimeout(() => {
  console.log('That took too long. Run it again and it will carry on from here.');
  process.exit(1);
}, 100e3).unref();
const all = everyLine(),
  next = all[Symbol.iterator]();
let done = 0,
  missing = 0;
await Promise.all(
  [1, 2, 3, 4].map(async () => {
    for (const line of next) (await speak(line, true, 12000)) ? done++ : missing++;
  }),
);
console.log(`${done} lines recorded${missing ? `, ${missing} missing` : ''}.`);
process.exit(missing ? 1 : 0);
