// Person-centred wording engine. Pure functions: same answers in, same text out, for every service user.
export type Answers = Record<string, string | string[] | undefined>;
export type Policies = Record<string, string>; // code -> citation, loaded from the policies table
export interface Person { name: string; pronouns: 'female' | 'male' | 'unspecified' }
export interface Result { text: string; flags: string[] }

export interface Ctx {
  N: string; Ns: string; subj: string; Subj: string; obj: string; poss: string; Poss: string; they: boolean;
  v: (singular: string, plural: string) => string;
  a: (k: string) => string; tasks: (k: string) => string[];
  conds: string[]; dementia: boolean; cardiac: boolean; diabetes: boolean; resp: boolean; mobility: boolean;
  policies: Policies;
}

const PRONOUNS = {
  female: { subj: 'she', obj: 'her', poss: 'her' },
  male: { subj: 'he', obj: 'him', poss: 'his' },
  unspecified: { subj: 'they', obj: 'them', poss: 'their' },
};
const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

export function makeCtx(person: Person, answers: Answers, policies: Policies): Ctx {
  const p = PRONOUNS[person.pronouns] ?? PRONOUNS.unspecified;
  const N = person.name.trim() || 'The service user';
  const a = (k: string) => { const v = answers[k]; return Array.isArray(v) ? v.join(', ') : (v ?? '').trim(); };
  const tasks = (k: string) => { const v = answers[`${k}Tasks`]; return Array.isArray(v) ? v : []; };
  const conds = (Array.isArray(answers.conditions) ? answers.conditions : []).filter(Boolean);
  const all = (conds.join(' ') + ' ' + a('medicalCondition')).toLowerCase();
  const has = (re: RegExp) => re.test(all);
  const they = p.subj === 'they';
  return {
    N, Ns: `${N}'s`, ...p, Subj: cap(p.subj), Poss: cap(p.poss), they, v: (s, pl) => (they ? pl : s), a, tasks, conds, policies,
    dementia: has(/dementia|alzheimer|cognitive impair/),
    cardiac: has(/heart|cardiac|hypertens|blood pressure|angina|atrial|vascular|circulat/),
    diabetes: has(/diabet/),
    resp: has(/copd|asthma|respirat|pulmon|bronch|emphysema|tubercul/),
    mobility: has(/mobility|fall|scolios|arthrit|parkinson|stroke|fractur|osteopor|joint|spinal|frail/),
  };
}

export const clean = (v: string) => (/^(n\/?a|na|none|nil|no|not applicable|-|no additional comments)\.?$/i.test(v.trim()) ? '' : v.trim());
export const lc = (s: string) => { s = (s || '').trim(); return !s || /^[A-Z]{2,}/.test(s) ? s : s[0].toLowerCase() + s.slice(1); };
export const sentence = (s: string) => { s = (s || '').trim(); if (!s) return ''; s = cap(s); return /[.!?]$/.test(s) ? s : s + '.'; };
export const joinNames = (xs: string[]) => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + (xs.length > 2 ? ',' : '') + ' and ' + xs[xs.length - 1];
export const isLong = (s: string) => s.length > 45 || /[.;]/.test(s.replace(/\.$/, ''));

const VERB_START = /^(sleeps|has|is|wakes|goes|likes|enjoys|prefers|takes|needs|uses|gets|feels|can|cannot|does|was|becomes|requires|lives|attends|watches|listens|eats|drinks|walks|sits|spends|loves|dislikes|may|tends|wants|wishes|hopes|would like|aims|plans)\b/i;
/** Turns an assessor's note such as "Sleeps a lot during the day" into "Margaret sleeps a lot during the day". */
export const voice = (c: Ctx, t: string) => { t = (t || '').trim(); return t && VERB_START.test(t) ? `${c.N} ${lc(t)}` : t; };

export const condList = (c: Ctx) => c.conds.length ? joinNames(c.conds.map(lc)) : lc(c.a('medicalCondition').replace(/\.$/, ''));

/** 'DEM?' means: cite the dementia policy only when dementia is recorded. */
export function cite(c: Ctx, keys: string[]) {
  const ks = keys.map((k) => (k === 'DEM?' ? (c.dementia ? 'DEM' : '') : k)).filter((k) => k && c.policies[k]);
  return ks.length ? '(' + ks.map((k) => c.policies[k]).join('; ') + '.)' : '';
}
export const para = (c: Ctx, parts: (string | false | undefined)[], keys: string[]) =>
  [(parts.filter(Boolean) as string[]).map(sentence).join(' '), cite(c, keys)].filter(Boolean).join(' ');

export function taskLine(c: Ctx, group: string) {
  const t = c.tasks(group).map((x) => lc(x).replace(/the (person|service user)[’']s/g, c.poss).replace(/the (person|service user)/g, c.N));
  return t.length ? 'Home Support Workers should ' + joinNames(t) : '';
}

export function formatTime(t: string) {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  if (h === 12 && m === 0) return 'midday';
  if (h === 0 && m === 0) return 'midnight';
  return `${h % 12 || 12}:${String(m).padStart(2, '0')}${h < 12 ? 'am' : 'pm'}`;
}
