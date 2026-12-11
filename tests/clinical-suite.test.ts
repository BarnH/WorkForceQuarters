import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Script } from 'node:vm';

const suite = readFileSync(resolve(process.cwd(), 'public/clinical/care-plan-suite.html'), 'utf8');

describe('CareBright Clinical Suite integration', () => {
  it('uses the HSP as the only source for Barthel, Morse and Waterlow results', () => {
    expect(suite).toContain('clinical-measures-output');
    expect(suite).not.toContain('id="b-morse"');
    expect(suite).not.toContain('id="b-barthel"');
    expect(suite).not.toContain('id="b-waterlow"');
    expect(suite).not.toContain('Morse Score</label>');
    expect(suite).not.toContain('Barthel Score</label>');
    expect(suite).not.toContain('Waterlow Score</label>');
  });

  it('does not collect or render key-box access codes', () => {
    expect(suite).not.toContain('id="b-keycode"');
    expect(suite).not.toContain('name="keyBoxCode"');
    expect(suite).toContain('Access codes are held separately');
  });

  it('includes HSP-linked biography and person-centred goal persistence', () => {
    expect(suite).toContain('id="b-family"');
    expect(suite).toContain('id="b-movement"');
    expect(suite).toContain('Person-Centred Goals Generator');
    expect(suite).toContain('window.__wfqGoalsSnapshot');
    expect(suite).toContain('window.__wfqRestoreGoals');
    expect(suite).toContain('WFQ_CLINICAL_SUITE');
  });

  it('contains syntactically valid inline JavaScript', () => {
    const scripts = [...suite.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
    expect(scripts.length).toBeGreaterThan(0);
    for (const match of scripts) {
      const source = match[1].trim();
      if (source) expect(() => new Script(source)).not.toThrow();
    }
  });
});
