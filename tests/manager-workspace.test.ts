import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const workspace = readFileSync(resolve(process.cwd(), 'components/ClinicalWorkspace.tsx'), 'utf8');
const migration = readFileSync(resolve(process.cwd(), 'supabase/migrations/20261211210032_private_manager_assessment_storage.sql'), 'utf8');
const layout = readFileSync(resolve(process.cwd(), 'app/(protected)/layout.tsx'), 'utf8');
const assessment = readFileSync(resolve(process.cwd(), 'public/assessments/carebright-v12.html'), 'utf8');

describe('manager-only assessment workspace', () => {
  it('stores assessment documents only in the private Storage bucket', () => {
    expect(workspace).toContain(".upload(path, new Blob");
    expect(workspace).toContain(".download(path)");
    expect(workspace).toContain(".remove([savedPathRef.current])");
    expect(workspace).not.toContain("from('support_plan_assessments')");
    expect(migration).toContain("values ('manager-assessments', 'manager-assessments', false");
  });

  it('restricts saved files to organisation managers and administrators', () => {
    expect(migration).toContain("private.my_org()");
    expect(migration).toContain("private.my_role()");
    expect(migration).toContain("in ('admin','manager')");
  });

  it('limits the interim assessment identifier to preferred name only', () => {
    expect(assessment).toContain('Preferred name (working label only)');
    expect(assessment).toContain('Do not enter a full name, client number or other identifying details');
    expect(assessment).toContain("answers.serviceUser = typeof answers.preferredName === \"string\" ? answers.preferredName : \"\"");
    expect(assessment).toContain("preferredNameField?.addEventListener('input'");
    expect(assessment).not.toContain('Service user full name / identifier');
    expect(assessment).toContain("name.startsWith('mh')&&name!=='mhWillsPreferences'");
  });


  it('keeps the Clinical Suite goals and HSP-derived context synchronised', () => {
    const clinical = readFileSync(resolve(process.cwd(), 'public/clinical/care-plan-suite.html'), 'utf8');
    expect(clinical).toContain('refreshGoalsWhenContextChanges');
    expect(clinical).toContain("target.id === 'userName'");
    expect(clinical).toContain("target.id === 'userGender'");
    expect(clinical).toContain('conditionRows.forEach(entry=>');
    expect(clinical).toContain('restoreState(saved);');
    expect(clinical).toContain('populateFromHsp(m.payload||{});');
    expect(clinical.indexOf('restoreState(saved);')).toBeLessThan(clinical.indexOf('populateFromHsp(m.payload||{});'));
  });

  it('makes the Clinical Suite the active workspace navigation', () => {
    expect(layout).toContain('/clinical-suite');
    expect(layout).toContain('CARE MANAGEMENT');
    expect(layout).toContain('Weekly Schedule &amp; KPI');
    expect(layout).toContain('Organisation settings');
    expect(layout).not.toContain('> Service users</Link>');
  });
});
