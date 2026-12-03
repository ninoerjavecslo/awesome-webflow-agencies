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

const sections = {
  agencies: agencies.length
    ? ['| Agency | Country | Specialty | Webflow status | Proof |', '| --- | --- | --- | --- | --- |',
       ...agencies.map((a) => `| [${esc(a.name)}](${a.url}) | ${esc(a.country)} | ${esc(a.specialty)} | ${esc(a.webflow_status)} | [Case study](${a.proof}) |`)].join('\n')
    : empty('agencies'),
  'case-studies': caseStudies.length
    ? caseStudies.map((c) => `- **[${esc(c.title)}](${c.url})**, *${esc(c.agency)}*.${c.result ? ' ' + esc(c.result) : ''}`).join('\n')
    : empty('case studies'),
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
  after = after.replace(re, `$1\n${body}\n$2`);
}
if (process.argv.includes('--check')) {
  if (after !== before) { console.error('README.md is out of date. Run: npm run build'); process.exit(1); }
  console.log('README.md is up to date.');
} else {
  writeFileSync(path, after);
  console.log(`README.md updated: ${agencies.length} agencies, ${caseStudies.length} case studies, ${linkedin.length} LinkedIn posts.`);
}
