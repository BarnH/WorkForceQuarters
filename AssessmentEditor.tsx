'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { supabaseBrowser } from '@/lib/supabase/client';
import { generateAll, GENERATOR_VERSION, Answers } from '@/lib/wording';
import form from '@/lib/forms/part1.json';

type Field = { section: string; name: string; label: string; type: string; options?: string[] };
const fields = form.fields as Field[];
const tasks = form.tasks as Record<string, string[]>;
const sections = Array.from(new Set(fields.map((f) => f.section)));
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
// Which task checklist belongs to which section's plan
const taskGroupFor = (planField: string) => planField.replace(/Plan$/, '');

export default function AssessmentEditor({ assessment, policies, role }: { assessment: any; policies: Record<string, string>; role: string }) {
  const su = assessment.service_users;
  const locked = assessment.status !== 'draft' || !['admin', 'manager', 'assessor'].includes(role);
  const [answers, setAnswers] = useState<Answers>(assessment.answers ?? {});
  const [manual, setManual] = useState<Record<string, string>>(assessment.manual_text ?? {});
  const [status, setStatus] = useState(assessment.status as string);
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'unsaved' | 'error'>('saved');
  const [err, setErr] = useState('');
  const first = useRef(true);

  const person = { name: su.preferred_name || su.full_name.split(' ')[0], pronouns: su.pronouns };
  const gen = useMemo(() => generateAll(person, { ...answers, sleepCommentExtra: manual.sleepComment ?? '' }, policies),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [answers, manual.sleepComment, policies, su.preferred_name, su.full_name, su.pronouns]);

  // Autosave a second after the last change
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (locked) return;
    setSaveState('unsaved');
    const t = setTimeout(async () => {
      setSaveState('saving');
      const { error } = await supabaseBrowser().from('support_plan_assessments')
        .update({ answers, manual_text: manual, generated_text: gen.text, generator_version: GENERATOR_VERSION }).eq('id', assessment.id);
      setSaveState(error ? 'error' : 'saved'); if (error) setErr(error.message);
    }, 1000);
    return () => clearTimeout(t);
  }, [answers, manual]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k: string, v: string | string[]) => setAnswers((a) => ({ ...a, [k]: v }));
  const val = (k: string) => (answers[k] as string) ?? '';
  const list = (k: string) => (Array.isArray(answers[k]) ? (answers[k] as string[]) : []);
  const toggle = (k: string, v: string) => set(k, list(k).includes(v) ? list(k).filter((x) => x !== v) : [...list(k), v]);

  async function submit() {
    if (saveState !== 'saved') return setErr('Wait for your changes to save, then submit.');
    const { error } = await supabaseBrowser().from('support_plan_assessments').update({ status: 'submitted' }).eq('id', assessment.id);
    if (error) return setErr(error.message);
    setStatus('submitted');
  }
  async function approve() {
    const { error } = await supabaseBrowser().from('support_plan_assessments').update({ status: 'approved' }).eq('id', assessment.id);
    if (error) return setErr(error.message);
    setStatus('approved');
  }

  function input(f: Field) {
    const id = `f-${f.name}`, dis = locked || status !== 'draft';
    switch (f.type) {
      case 'generated': {
        const group = taskGroupFor(f.name);
        return (
          <div className="field" key={f.name}>
            {f.name.endsWith('Plan') && tasks[group]?.length > 0 && (
              <fieldset className="field" style={{ border: 0, padding: 0 }}>
                <legend className="legend">Support tasks agreed with {person.name}</legend>
                <div className="choices">{tasks[group].map((t) => (
                  <label key={t}><input type="checkbox" disabled={dis} checked={list(`${group}Tasks`).includes(t)} onChange={() => toggle(`${group}Tasks`, t)} />{t}</label>))}</div>
              </fieldset>)}
            <span className="legend">{f.label}</span>
            <div className="generated" aria-live="polite">{gen.text[f.name]}</div>
            {gen.flags[f.name]?.length > 0 && <div className="flags"><strong>Clinical confirmation required.</strong> {gen.flags[f.name].join(' ')}</div>}
            <label htmlFor={id} style={{ marginTop: '.7rem' }}>Anything else to add in {person.name}'s own words</label>
            <textarea id={id} disabled={dis} value={manual[f.name] ?? ''} onChange={(e) => setManual((m) => ({ ...m, [f.name]: e.target.value }))} />
          </div>);
      }
      case 'conditions': {
        const conds = list('conditions');
        return (
          <div className="field" key={f.name}>
            <label htmlFor={id}>{f.label}</label>
            <div className="chips">{conds.map((c) => <span key={c}>{c}{!dis && <button type="button" aria-label={`Remove ${c}`} onClick={() => toggle('conditions', c)}>×</button>}</span>)}</div>
            {!dis && <input id={id} type="text" placeholder="Type a condition and press Enter" onKeyDown={(e) => {
              const v = (e.target as HTMLInputElement).value.trim();
              if (e.key === 'Enter' && v) { e.preventDefault(); if (!conds.includes(v)) set('conditions', [...conds, v]); (e.target as HTMLInputElement).value = ''; }
            }} />}
          </div>);
      }
      case 'radio':
        return (
          <fieldset className="field" key={f.name} style={{ border: 0, padding: 0 }}>
            <legend className="legend">{f.label}</legend>
            <div className="choices">{f.options!.map((o) => (
              <label key={o}><input type="radio" name={f.name} disabled={dis} checked={val(f.name) === o} onChange={() => set(f.name, o)} />{o}</label>))}</div>
          </fieldset>);
      case 'checkboxes':
        return (
          <fieldset className="field" key={f.name} style={{ border: 0, padding: 0 }}>
            <legend className="legend">{f.label}</legend>
            <div className="choices">{f.options!.map((o) => (
              <label key={o}><input type="checkbox" disabled={dis} checked={list(f.name).includes(o)} onChange={() => toggle(f.name, o)} />{o}</label>))}</div>
          </fieldset>);
      case 'select':
        return (
          <div className="field" key={f.name}><label htmlFor={id}>{f.label}</label>
            <select id={id} disabled={dis} value={val(f.name)} onChange={(e) => set(f.name, e.target.value)}>
              <option value="">Select</option>{f.options!.map((o) => <option key={o}>{o}</option>)}</select></div>);
      case 'textarea':
        return <div className="field" key={f.name}><label htmlFor={id}>{f.label}</label><textarea id={id} disabled={dis} value={val(f.name)} onChange={(e) => set(f.name, e.target.value)} /></div>;
      default:
        return <div className="field" key={f.name}><label htmlFor={id}>{f.label}</label><input id={id} type={f.type === 'time' ? 'time' : 'text'} disabled={dis} value={val(f.name)} onChange={(e) => set(f.name, e.target.value)} /></div>;
    }
  }

  const saveLabel = { saved: 'All changes saved', saving: 'Saving…', unsaved: 'Unsaved changes', error: 'Not saved' }[saveState];
  return (
    <main className="wrap">
      <p><Link href={`/service-users/${su.id}`}>{su.full_name}</Link></p>
      <h1>Support plan for {person.name}, version {assessment.version}</h1>
      <p className="status">Part 1, status: {status}{status === 'draft' && !locked ? `. ${saveLabel}` : ''}</p>
      {err && <p className="error" role="alert">{err}</p>}
      <div className="editor">
        <nav className="rail" aria-label="Sections"><ol>{sections.map((s) => <li key={s}><a href={`#${slug(s)}`}>{s}</a></li>)}</ol></nav>
        <div>
          {sections.map((s) => (
            <section key={s} id={slug(s)}><h2>{s}</h2>{fields.filter((f) => f.section === s).map(input)}</section>
          ))}
          <p>
            {status === 'draft' && !locked && <button onClick={submit}>Submit for approval</button>}
            {status === 'submitted' && ['admin', 'manager'].includes(role) && <button onClick={approve}>Approve plan</button>}
          </p>
        </div>
      </div>
    </main>
  );
}
