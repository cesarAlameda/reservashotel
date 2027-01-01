// Fails if a text shown in the app has no English translation, or a translation is no longer used.
// `--missing` prints the missing texts as JSON.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const files = readdirSync('src/app', { recursive: true }).filter((f) => f.endsWith('.ts') && !f.endsWith('.spec.ts') && f !== join('core', 'en.ts'));
const STR = `'((?:[^'\\\\]|\\\\.)*)'`;
const used = new Set();
const add = (s) => used.add(s.replace(/\\'/g, "'"));

for (const f of files) {
  const src = readFileSync(join('src/app', f), 'utf8');
  for (const [, s] of src.matchAll(new RegExp(`\\bt\\(\\s*${STR}`, 'g'))) add(s);
  for (const [, s] of src.matchAll(new RegExp(`${STR}\\s*\\|\\s*t\\b`, 'g'))) add(s);
  // (condition ? 'One text' : 'Another text') | t
  for (const m of src.matchAll(/\)\s*\|\s*t\b/g)) {
    let depth = 0;
    let i = m.index;
    do {
      if (src[i] === ')') depth++;
      if (src[i] === '(') depth--;
      i--;
    } while (depth && i > 0);
    for (const [, s] of src.slice(i, m.index).matchAll(new RegExp(`[?:]\\s*${STR}`, 'g'))) add(s);
  }
}

const source = readFileSync('src/app/core/en.ts', 'utf8');
const en = Function(`return ${source.slice(source.indexOf('{'), source.lastIndexOf('}') + 1)}`)();
const missing = [...used].filter((s) => s && !(s in en));
const unused = Object.keys(en).filter((s) => !used.has(s));
const marks = (s) => (s.match(/\{\d\}/g) ?? []).sort().join();
const broken = [...used].filter((s) => s in en && marks(s) !== marks(en[s]));

if (process.argv.includes('--missing')) console.log(JSON.stringify(missing, null, 0));
else {
  for (const s of missing) console.error(`No English text: ${s}`);
  for (const s of unused) console.error(`Not used any more: ${s}`);
  for (const s of broken) console.error(`Different {0} marks: ${s}`);
  if (missing.length || unused.length || broken.length) process.exit(1);
  console.log(`${used.size} texts, all translated`);
}
