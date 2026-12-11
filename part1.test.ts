import { describe, it, expect } from 'vitest';
import { generateAll } from '../lib/wording';
const policies = { CS: 'Care Support Policy', EN: 'Enablement Policy', CADM: 'CADM Policy', DEM: 'Dementia Policy', IPC: 'IPC Policy', OX: 'Oxygen Policy' };

describe('person-centred wording', () => {
  it('writes about the person assessed, using their name and pronouns', () => {
    const r = generateAll({ name: 'Margaret', pronouns: 'female' }, { conditions: ['Dementia', 'Diabetes'], sleepWell: 'Yes', sleepBedtime: '20:00', sleepWakeInBed: '10:30', sleepGetUp: '11:30', sleepNightToilet: 'Twice' }, policies);
    expect(r.text.sleepComment).toContain('Margaret usually goes to bed at around 8:00pm');
    expect(r.text.sleepComment).toContain('She usually wakes at about 10:30am but likes to stay in bed');
    expect(r.text.sleepPlan).toContain('Dementia Policy');
    expect(r.text.breathingPlan).toBe('');
  });
  it('adapts to a different person with different needs', () => {
    const r = generateAll({ name: 'Alex', pronouns: 'unspecified' }, { oxygen: 'Yes', smokes: 'Yes', hearing: 'Impaired', hearingAids: 'Bilateral hearing aids' }, policies);
    expect(r.text.breathingPlan).toContain('Alex uses home oxygen');
    expect(r.flags.breathingPlan.join(' ')).toContain('flow rate');
    expect(r.text.communicationPlan).toContain('uses bilateral hearing aids');
    expect(r.text.communicationPlan).toContain('their');
    expect(r.text.communicationPlan).not.toContain('Dementia Policy');
    expect(JSON.stringify(r.text)).not.toContain('Margaret');
  });
});
