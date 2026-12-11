import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const workspace = readFileSync(resolve(process.cwd(), 'components/ClinicalWorkspace.tsx'), 'utf8');
const migration = readFileSync(resolve(process.cwd(), 'supabase/migrations/20261211210032_private_manager_assessment_storage.sql'), 'utf8');
const layout = readFileSync(resolve(process.cwd(), 'app/(protected)/layout.tsx'), 'utf8');

describe('manager-only assessment workspace', () => {
  it('stores assessment documents only in the private Storage bucket', () => {
    expect(workspace).toContain("storage.from(BUCKET).upload");
    expect(workspace).toContain("storage.from(BUCKET).download");
    expect(workspace).toContain("storage.from(BUCKET).remove");
    expect(workspace).not.toContain("from('support_plan_assessments')");
    expect(migration).toContain("values ('manager-assessments', 'manager-assessments', false");
  });

  it('restricts saved files to organisation managers and administrators', () => {
    expect(migration).toContain("private.my_org()");
    expect(migration).toContain("private.my_role()");
    expect(migration).toContain("in ('admin','manager')");
  });

  it('makes the Clinical Suite the active workspace navigation', () => {
    expect(layout).toContain('/clinical-suite');
    expect(layout).not.toContain('> Service users</Link>');
  });
});
