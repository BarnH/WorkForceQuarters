import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const workspace = readFileSync(resolve(process.cwd(), 'components/ClinicalWorkspace.tsx'), 'utf8');
const migration = readFileSync(resolve(process.cwd(), 'supabase/migrations/20261211210032_private_manager_assessment_storage.sql'), 'utf8');
const layout = readFileSync(resolve(process.cwd(), 'app/(protected)/layout.tsx'), 'utf8');
const dashboard = readFileSync(resolve(process.cwd(), 'app/(protected)/dashboard/page.tsx'), 'utf8');
const assessment = readFileSync(resolve(process.cwd(), 'public/assessments/carebright-v12.html'), 'utf8');

describe('manager-only assessment workspace', () => {
  it('stores assessment documents only in the private Storage bucket', () => {
    expect(workspace).toContain('.upload(path, new Blob');
    expect(workspace).toContain('.download(path)');
    expect(workspace).toContain('.remove([savedPathRef.current])');
    expect(workspace).not.toContain("from('support_plan_assessments')");
    expect(migration).toContain("values ('manager-assessments', 'manager-assessments', false");
  });

  it('restricts saved files to organisation managers and administrators', () => {
    expect(migration).toContain('private.my_org()');
    expect(migration).toContain('private.my_role()');
    expect(migration).toContain("in ('admin','manager')");
  });

  it('limits the interim assessment identifier to preferred name only', () => {
    expect(assessment).toContain('Preferred name (working label only)');
    expect(assessment).toContain('Do not enter a full name, client number or other identifying details');
    expect(assessment).toContain('answers.serviceUser = typeof answers.preferredName === "string" ? answers.preferredName : ""');
    expect(assessment).toContain("preferredNameField?.addEventListener('input'");
    expect(assessment).not.toContain('Service user full name / identifier');
  });

  it('exposes only the assessment workspace in navigation and dashboard', () => {
    expect(layout).toContain('href="/clinical-suite"');
    expect(layout).toContain('> Assessment</Link>');
    expect(layout).not.toContain('CARE MANAGEMENT');
    expect(layout).not.toContain('Weekly Schedule');
    expect(layout).not.toContain('Organisation settings');
    expect(dashboard).toContain('Open assessment workspace');
    expect(dashboard).not.toContain('Monthly Report');
    expect(workspace).not.toContain('care-plan-suite.html');
    expect(workspace).not.toContain('Policies &amp; Procedures');
    expect(workspace).toContain('serviceUser: workingName, preferredName: workingName, mhClient: workingName');
    expect(workspace).toContain('setPreferredName(current => current === returnedName.slice(0, 80) ? current : returnedName.slice(0, 80))');
  });

  it('initialises the assessment with the current preferred name rather than stale React state', () => {
    expect(workspace).toContain('const workingName = nameOverride ?? preferredName');
    expect(workspace).toContain('sendPreferredName(nextName)');
    expect(workspace).toContain("type: 'WFQ_SET_PREFERRED_NAME'");
    expect(workspace).toContain('sendHspInit(parsed.preferredName)');
    expect(workspace).toContain("sendHspInit('')");
  });

  it('updates the working name without reinitialising and overwriting the assessment form', () => {
    expect(workspace).toContain('function sendPreferredName(name: string)');
    expect(workspace).toContain("type: 'WFQ_SET_PREFERRED_NAME'");
    expect(assessment).toContain("message.type === 'WFQ_SET_PREFERRED_NAME'");
    expect(assessment).toContain("field.dispatchEvent(new Event('input', { bubbles: true }))");
  });

  it('collects the latest iframe answers before saving', () => {
    expect(workspace).toContain('requestAssessmentSnapshot()');
    expect(workspace).toContain("type: 'WFQ_REQUEST_DATA'");
    expect(workspace).toContain('latestAnswers = await requestAssessmentSnapshot()');
    expect(workspace).toContain('const savedPreferredName = typeof latestAnswers.preferredName');
    expect(workspace).toContain('preferredName: savedPreferredName');
    expect(assessment).toContain("message.type === 'WFQ_REQUEST_DATA'");
  });

  it('retains explicit save, reopen and delete controls', () => {
    expect(workspace).toContain('Save for later');
    expect(workspace).toContain('openSaved');
    expect(workspace).toContain('Permanently delete this saved assessment file');
  });

  it('does not preselect or calculate a Waterlow score from unanswered items', () => {
    expect(assessment).toContain('let waterlowValues=waterlowData.map(()=>null)');
    expect(assessment).toContain('waterlowSelections[i]===j');
    expect(assessment).toContain('Incomplete — '+ "'+completed+' / '+waterlowData.length+' items answered'");
    expect(assessment).toContain('Please complete all '+ "'+waterlowData.length+' Waterlow items before applying the score.'");
    expect(assessment).toContain('data.__waterlowSelections = waterlowSelections.slice()');
  });

  it('does not assign unapproved Waterlow risk categories or use the draft score as a care threshold', () => {
    expect(assessment).toContain('not yet clinically validated');
    expect(assessment).toContain('approval pending');
    expect(assessment).toContain('No risk category is assigned by this calculator');
    expect(assessment).toContain('risk category not assigned');
    expect(assessment).not.toContain('Very high risk (20+)');
    expect(assessment).not.toContain('High risk (15–19)');
    expect(assessment).not.toContain('At risk (10–14)');
    expect(assessment).not.toContain('Waterlow score is ');
  });
  it('preserves Barthel, Morse and Waterlow selections when reopening a saved assessment', () => {
    expect(assessment).toContain('data.__barthelSelections');
    expect(assessment).toContain('data.__morseSelections');
    expect(assessment).toContain("restoreSelections('wl', answers.__waterlowSelections, waterlowValues, updateWaterlow)");
    expect(assessment).toContain("restoreSelections('bh', answers.__barthelSelections, barthelValues, updateBarthel)");
    expect(assessment).toContain("restoreSelections('morse', answers.__morseSelections, morseValues, updateMorse)");
  });

  it('sends calculated score fields to the manager workspace and clears them on reset', () => {
    expect(assessment).toContain("notifyAssessmentField('waterlowScore')");
    expect(assessment).toContain("['barthelTotal','nutritionBarthel','bathingBarthel','dressingBarthel','bowelBarthel','toiletBarthel'].forEach(notifyAssessmentField)");
    expect(assessment).toContain("['morseScore','morseRisk'].forEach(notifyAssessmentField)");
  });

  it('does not infer clinical needs or interventions from diagnosis keywords alone', () => {
    expect(assessment).toContain('dementia:false,cardiac:false,diabetes:false,resp:false,mobility:false');
    expect(assessment).toContain('Diagnoses are retained as recorded facts, but are not used to infer symptoms, risks or interventions');
  });

  it('does not assign unverified Barthel dependency categories or show zero for unanswered activities', () => {
    expect(assessment).toContain("document.getElementById('barthelTotal').textContent=answered?t:'—'");
    expect(assessment).toContain("Barthel Index total: '+t+'/100.");
    expect(assessment).not.toContain('Mild dependence (91–99)');
    expect(assessment).not.toContain('Moderate dependence (61–90)');
    expect(assessment).not.toContain('Severe dependence (21–60)');
    expect(assessment).not.toContain('Total dependence (0–20)');
  });

  it('does not duplicate an edited generated narrative when reopening a saved assessment', () => {
    expect(assessment).toContain('const generatedStillPresent = Boolean(gen && el.value.includes(gen))');
    expect(assessment).toContain('generated[el.name] = generatedStillPresent ? gen : \'\'');
    expect(assessment).toContain('manual[el.name] = generatedStillPresent ? el.value.replace(gen, \'\').trim() : el.value');
  });

  it('guards the Manual Handling Wills and Preferences generator against a self-trigger loop', () => {
    expect(assessment).toContain("name.startsWith('mh')&&name!=='mhWillsPreferences'");
  });
});
