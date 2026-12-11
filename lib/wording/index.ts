import { makeCtx, Answers, Person, Policies } from './core';
import { plans, goals, generatedComments } from './part1';
import form from '../forms/part1.json';
export * from './core';
export const GENERATOR_VERSION = 'part1-2026-12-v1';

type Field = { section: string; name: string; type: string };
const fields = form.fields as Field[];
// A plan is written only once something in its own section has been answered (Communication also uses Orientation answers).
const planSections: Record<string, string[]> = {
  communicationPlan: ['Communication', 'Orientation'], breathingPlan: ['Breathing'], sleepPlan: ['Sleep'], emotionalPlan: ['Emotional'],
};
const sectionInputs = (prefixes: string[]) => fields.filter((f) => f.type !== 'generated' && prefixes.some((p) => f.section.startsWith(p))).map((f) => f.name);

export function generateAll(person: Person, answers: Answers, policies: Policies) {
  const c = makeCtx(person, answers, policies);
  const text: Record<string, string> = {}, flags: Record<string, string[]> = {};
  const has = (k: string) => { const v = answers[k]; return Array.isArray(v) ? v.length > 0 : !!(v && String(v).trim()); };
  for (const [field, fn] of Object.entries(goals)) text[field] = fn(c);
  for (const [field, fn] of Object.entries(generatedComments)) text[field] = fn(c);
  for (const [field, fn] of Object.entries(plans)) {
    const group = field.replace(/Plan$/, '');
    const started = sectionInputs(planSections[field]).some(has) || has(`${group}Tasks`);
    const r = started ? fn(c) : { text: '', flags: [] };
    text[field] = r.text; flags[field] = r.flags;
  }
  return { text, flags };
}
