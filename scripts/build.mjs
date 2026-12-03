// Rebuilds the generated sections of README.md from data/*.yml.
// `node scripts/build.mjs --check` exits 1 if README.md is out of date.
import { readFileSync, writeFileSync } from 'node:fs';
import yaml from 'js-yaml';

const load = (f) => yaml.load(readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8')) ?? [];
const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ').trim();
const need = (e, keys, file) => {
  for (const k of keys) if (!e[k]) throw new Error(`${file}: entry "${e.name ?? e.title}" is missing "${k}"`);
};
const empty = (what) => `_No ${what} yet. [Add the first one](CONTRIBUTING.md)._`;

const agencies = load('agencies.yml').slice().sort((a, b) =>
  String(a.name).localeCompare(String(b.name), 'en', { sensitivity: 'base' }));
agencies.forEach((e) => need(e, ['name', 'url', 'proof'], 'agencies.yml'));
const caseStudies = load('case-studies.yml');
caseStudies.forEach((e) => need(e, ['title', 'url', 'agency'], 'case-studies.yml'));
const linkedin = load('linkedin.yml');
linkedin.forEach((e) => need(e, ['title', 'url', 'author'], 'linkedin.yml'));
const comms = load('comms.yml');
comms.forEach((e) => need(e, ['title', 'url', 'result'], 'comms.yml'));

const col = (key) => agencies.some((a) => a[key]);
const cols = [
  ['Agency', (a) => `[${esc(a.name)}](${a.url})`, true],
  ['Country', (a) => esc(a.country), col('country')],
  ['Specialty', (a) => esc(a.specialty), col('specialty')],
  ['Webflow status', (a) => esc(a.webflow_status), col('webflow_status')],
  ['Work', (a) => `[Portfolio](${a.proof})`, true],
].filter((c) => c[2]);

const byAgency = new Map();
for (const c of caseStudies) byAgency.set(c.agency, [...(byAgency.get(c.agency) ?? []), c]);
const caseBlocks = [...byAgency.entries()]
  .sort(([a], [b]) => a.localeCompare(b, 'en', { sensitivity: 'base' }))
  .map(([agency, list]) =>
    `<details>\n<summary><b>${esc(agency)}</b> (${list.length})</summary>\n\n` +
    list.map((c) => `- [${esc(c.title)}](${c.url})${c.result ? '. ' + esc(c.result) : ''}`).join('\n') +
    '\n\n</details>');

const sections = {
  agencies: agencies.length
    ? [`| ${cols.map((c) => c[0]).join(' | ')} |`, `| ${cols.map(() => '---').join(' | ')} |`,
       ...agencies.map((a) => `| ${cols.map((c) => c[1](a)).join(' | ')} |`)].join('\n')
    : empty('agencies'),
  'case-studies': caseStudies.length ? caseBlocks.join('\n\n') : empty('case studies'),
  linkedin: linkedin.length
    ? linkedin.map((p) => `- **[${esc(p.title)}](${p.url})**, *${esc(p.author)}${p.agency ? ', ' + esc(p.agency) : ''}*.${p.summary ? ' ' + esc(p.summary) : ''}`).join('\n')
    : empty('LinkedIn posts'),
  comms: comms.map((c) => `- **[${esc(c.title)}](${c.url})**. ${esc(c.result)}`).join('\n'),
};

const path = new URL('../README.md', import.meta.url);
const before = readFileSync(path, 'utf8');
let after = before;
for (const [name, body] of Object.entries(sections)) {
  const re = new RegExp(`(<!-- ${name}:start -->)[\\s\\S]*?(<!-- ${name}:end -->)`);
  if (!re.test(after)) throw new Error(`README.md is missing the ${name} markers`);
  after = after.replace(re, (_, start, end) => `${start}\n${body}\n${end}`);
}
if (process.argv.includes('--check')) {
  if (after !== before) { console.error('README.md is out of date. Run: npm run build'); process.exit(1); }
  console.log('README.md is up to date.');
} else {
  writeFileSync(path, after);
  console.log(`README.md updated: ${agencies.length} agencies, ${caseStudies.length} case studies, ${linkedin.length} LinkedIn posts.`);
}
