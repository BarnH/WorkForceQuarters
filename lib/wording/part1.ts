import { Ctx, Result, clean, lc, para, taskLine, voice, joinNames, isLong, condList, formatTime, sentence } from './core';

export function sleepRoutine(c: Ctx): string[] {
  const s: string[] = [];
  const bed = formatTime(c.a('sleepBedtime')), wake = formatTime(c.a('sleepWakeInBed')), up = formatTime(c.a('sleepGetUp'));
  const nt = c.a('sleepNightToilet'), how = c.a('sleepNightToiletHow'), day = c.a('sleepDaytime');
  if (bed) s.push(`${c.N} usually goes to bed at around ${bed}`);
  if (wake && up) s.push(`${c.Subj} usually ${c.v('wakes', 'wake')} at about ${wake} but ${c.v('likes', 'like')} to stay in bed, and ${c.v('gets', 'get')} up to start ${c.poss} day at around ${up}`);
  else if (up) s.push(`${c.Subj} usually ${c.v('gets', 'get')} up to start ${c.poss} day at around ${up}`);
  else if (wake) s.push(`${c.Subj} usually ${c.v('wakes', 'wake')} at about ${wake} and ${c.v('likes', 'like')} to stay in bed for a while`);
  const howText: Record<string, string> = {
    'Independently to the toilet': ` and ${c.v('goes', 'go')} to the toilet independently`, 'Uses a commode': ` and ${c.v('uses', 'use')} a commode`,
    'Uses a urinal / bedpan': ` and ${c.v('uses', 'use')} a urinal or bedpan`, 'Relies on continence wear': ` and ${c.v('relies', 'rely')} on continence wear at night`,
    'Needs help from family': ` and ${c.v('needs', 'need')} help from family at night`,
  };
  if (nt === 'None') s.push(`${c.Subj} ${c.v('does', 'do')} not usually wake during the night to use the toilet`);
  else if (nt) s.push(`${c.Subj} usually ${c.v('wakes', 'wake')} ${nt.toLowerCase()} during the night to use the toilet${howText[how] ?? ''}`);
  if (day === 'Short naps') s.push(`${c.Subj} also ${c.v('takes', 'take')} short naps during the day`);
  if (day === 'Sleeps for long periods during the day') s.push(`${c.Subj} also ${c.v('sleeps', 'sleep')} for long periods during the day`);
  if (day === 'No') s.push(`${c.Subj} ${c.v('does', 'do')} not usually sleep during the day`);
  if (c.a('sleepTimesVary') === 'Yes' && s.length) s.push('These times can vary');
  return s;
}

export const generatedComments = { sleepComment: (c: Ctx) => sleepRoutine(c).map(sentence).join(' ') };

export const plans: Record<string, (c: Ctx) => Result> = {
  communicationPlan(c) {
    const s: (string | false)[] = [], f: string[] = [], g = (k: string) => clean(c.a(k));
    const speech = g('speech'), hear = g('hearing'), aids = g('hearingAids'), sight = g('sight'), gl = c.a('wearsGlasses');
    if (c.dementia) s.push(`${c.N} has a diagnosis of dementia, which may affect ${c.poss} memory, understanding, ability to process information, and communication at times`);
    if (c.a('speaksEnglish') === 'No') { s.push(`English is not ${c.Ns} main language, and ${c.poss} preferred language and any interpreter arrangements should be followed`); f.push('Speaks English is recorded as No; record the preferred language and interpreter arrangements.'); }
    if (speech && !/normal|clear|good/i.test(speech)) s.push(`${c.Ns} speech is ${lc(speech)}, so Home Support Workers should listen carefully, allow ${c.obj} time, and check that they have understood ${c.obj} correctly`);
    if (/impair|poor|deaf|reduc|hard/i.test(hear)) s.push(`${c.N} has ${lc(hear)} hearing` + (aids && !/^no/i.test(aids) ? ` and uses ${lc(aids)}, which should be in place and working` : ` and does not use hearing aids, so staff should face ${c.obj}, speak clearly, and reduce background noise`));
    if (/impair|poor|reduc|blind/i.test(sight)) s.push(`${c.Poss} sight is ${lc(sight)}` + (gl === 'Yes' ? ` and ${c.subj} ${c.v('wears', 'wear')} glasses, which should be clean and within reach` : ''));
    else if (gl === 'Yes') s.push(`${c.N} wears glasses, which should be clean and within reach`);
    s.push(voice(c, g('communicationSupports')));
    if (/^no/i.test(c.a('safetyAwareness'))) {
      s.push(`${c.N} has limited awareness of ${c.poss} own safety and environment, and Home Support Workers should remain alert to risks during each visit`);
      if (c.a('personalAlarm') === 'No') f.push('Safety awareness is recorded as No and no personal alarm is in place; consider whether a personal alarm referral is needed.');
    }
    if (c.a('personalAlarm') === 'Yes' && c.a('alarmWorking') === 'No') f.push('The personal alarm is recorded as not working; record the action taken.');
    s.push(`Home Support Workers should communicate with ${c.N} in a calm, clear, reassuring, and respectful manner, allowing ${c.obj} sufficient time to understand information and respond`);
    if (c.dementia) s.push(`Familiar routines, consistent approaches, and short, simple sentences should be used to promote understanding and reduce confusion, with reassurance offered if ${c.subj} ${c.v('becomes', 'become')} unsure or confused`);
    s.push(taskLine(c, 'communication'));
    s.push(`${c.N} should be encouraged to express ${c.poss} wishes, preferences, choices, and needs and should be actively involved in decisions regarding ${c.poss} care to the fullest extent possible`);
    s.push(`Communication should be directed to ${c.N} at all times, even when family members are present`);
    s.push(voice(c, g('cognitiveObservations')), voice(c, g('stressTriggers')));
    s.push(`Home Support Workers should observe for any changes in communication ability, ${c.dementia ? 'cognition, orientation, ' : ''}understanding, behaviour, or mood and report any concerns to the office promptly`);
    return { text: para(c, s, ['CS', 'CADM', 'DEM?', 'EN']), flags: f };
  },
  breathingPlan(c) {
    const s: (string | false)[] = [], f: string[] = [], k = ['CS', 'IPC', 'EN'], ch = c.a;
    const ox = ch('oxygen'), lit = clean(ch('oxygenLitres')), oxd = clean(ch('oxygenDetails'));
    const hist = condList(c); if (hist) s.push(`${c.N} has a history of ${hist}`);
    if (ch('breathingDifficulties') === 'No') s.push(`${c.N} does not currently have breathing difficulties`);
    if (ch('breathingDifficulties') === 'Yes') s.push(`${c.N} experiences breathing difficulties, and ${c.poss} usual breathing pattern should be used as ${c.poss} baseline`);
    const none = [ox === 'No' && 'oxygen', ch('nebulisation') === 'No' && 'nebulisation', ch('inhalers') === 'No' && 'inhalers', ch('cpap') === 'No' && 'CPAP'].filter(Boolean) as string[];
    if (none.length) s.push(`${c.Subj} ${c.v('does', 'do')} not require ${joinNames(none).replace(/ and ([^,]+)$/, ' or $1')}`);
    if (ox === 'Yes') { s.push(`${c.N} uses home oxygen${lit ? ' at ' + lit + ' litres' : ''}${oxd ? ' (' + oxd + ')' : ''}, and the documented oxygen instructions and home-oxygen safety arrangements must be followed`); k.push('OX'); if (!lit) f.push('Oxygen is marked as required but the flow rate has not been entered.'); }
    if (ch('inhalers') === 'Yes') s.push(`${c.N} uses prescribed inhalers, which should be supported only as authorised`);
    if (ch('nebulisation') === 'Yes') s.push(`${c.N} requires nebulisation, which should be supported only as authorised and documented`);
    if (ch('cpap') === 'Yes') s.push(`${c.N} uses CPAP, and ${c.poss} documented CPAP routine should be followed`);
    if (ch('smokes') === 'Yes') { s.push(`${c.N} smokes, and the agreed smoking-related safety arrangements should be followed`); if (ch('smokingPolicy') !== 'Yes') f.push('Smoking is recorded but awareness of the Smoking Policy is not confirmed.'); }
    if (c.cardiac) s.push(`Due to ${c.poss} underlying cardiac condition, ${c.N} may be at increased risk of fatigue, shortness of breath, or reduced exercise tolerance`);
    if (c.resp) s.push(`Due to ${c.poss} respiratory condition, staff should recognise early signs of a chest infection or flare-up`);
    s.push(`${c.N} should be encouraged to rest when required, and activities should be carried out at a pace that is comfortable for ${c.obj}`);
    s.push(taskLine(c, 'breathing'));
    s.push(`Home Support Workers should monitor for signs of respiratory distress or deterioration, including shortness of breath, increased effort of breathing, wheezing, persistent cough, chest discomfort, swelling, unusual fatigue, or changes in ${c.poss} usual presentation`);
    if (c.dementia) s.push(`Communication should be clear and reassuring, taking into account ${c.Ns} dementia diagnosis`);
    s.push(`Any concerns regarding breathing, chest pain, changes in colour, increased fatigue, or deterioration in ${c.poss} overall condition should be reported to the office promptly`);
    return { text: para(c, s, k), flags: f };
  },
  sleepPlan(c) {
    const s: (string | false)[] = [], f: string[] = [];
    const sw = c.a('sleepWell'), extra = clean(c.a('sleepCommentExtra')), sup = clean(c.a('sleepSupports')), nt = c.a('sleepNightToilet'), how = c.a('sleepNightToiletHow'), day = c.a('sleepDaytime');
    if (sw === 'Yes') s.push(`${c.N} reports that ${c.subj} generally ${c.v('sleeps', 'sleep')} well and ${c.v('prefers', 'prefer')} to keep to ${c.poss} usual sleep routine`);
    if (sw === 'No') s.push(`${c.N} reports that ${c.subj} ${c.v('does', 'do')} not usually sleep well`);
    if (sw === 'Sometimes') s.push(`${c.N} reports that ${c.poss} sleep varies from night to night`);
    s.push(...sleepRoutine(c));
    if (extra) s.push(/^(sleeps|has|is|wakes|goes|naps|gets)\b/i.test(extra) ? `It was also noted at assessment that ${c.N} ${lc(extra)}` : extra);
    s.push(voice(c, sup));
    s.push(`${c.Poss} preferred bedtime, waking time, and time to get up should be respected, and visits should be planned around ${c.poss} routine wherever possible`);
    if (c.a('sleepWakeInBed') && c.a('sleepGetUp')) s.push(`${c.N} should not be rushed to get up while ${c.subj} ${c.v('is', 'are')} resting in bed after waking`);
    if (nt && nt !== 'None') {
      s.push(`Because ${c.subj} ${c.v('gets', 'get')} up during the night to use the toilet, ${c.poss} route to the toilet or commode should be left clear and well lit, with ${c.poss} walking aid, glasses, and call bell or personal alarm within reach where these are used`);
      const r = [c.mobility && 'mobility needs', c.dementia && 'dementia'].filter(Boolean) as string[];
      if (r.length) s.push(`Given ${c.poss} ${joinNames(r)}, night-time toileting increases ${c.poss} risk of falls, and this should be reflected in ${c.poss} falls precautions`);
      if (/^(Three|Four)/.test(nt)) f.push(`${c.N} wakes ${nt.toLowerCase()} a night to use the toilet; consider whether a GP or continence review is needed.`);
      if (how === 'Relies on continence wear') s.push(`${c.Poss} continence wear should be checked and changed at the last evening visit to support comfort and skin integrity overnight`);
    }
    if (day === 'Sleeps for long periods during the day') s.push(`${c.N} should be given the opportunity to rest during the day when ${c.subj} ${c.v('wishes', 'wish')}`);
    if (c.dementia) s.push(`Due to ${c.poss} dementia diagnosis, ${c.N} may at times experience confusion, changes in sleep pattern, or night-time disturbance${/hallucinat/i.test(extra) ? ', including the previously reported hallucination' : ''}. Home Support Workers should provide reassurance and maintain a calm, familiar, and supportive environment`);
    s.push(taskLine(c, 'sleep'));
    s.push(`Home Support Workers should observe for any significant changes in sleep pattern, increased night-time wakefulness or toileting, excessive daytime sleeping${c.dementia ? ', increased confusion, hallucinations' : ''}, distress, or changes in behaviour and report concerns to the office promptly`);
    return { text: para(c, s, ['DEM?', 'CS', 'EN']), flags: f };
  },
  emotionalPlan(c) {
    const s: (string | false)[] = [], g = (k: string) => clean(c.a(k));
    const occ = g('occupation'), hob = g('hobbies'), spi = g('spiritualSupport');
    s.push(voice(c, g('familyNetwork')));
    if (occ) s.push(isLong(occ) ? occ : `${c.Poss} previous occupation or main life role was ${lc(occ)}, which remains an important part of ${c.poss} identity`);
    if (hob) {
      s.push(isLong(hob) ? voice(c, hob) : `${c.N} enjoys ${lc(hob)}`);
      if (/lost interest|no longer|less interest|withdrawn/i.test(hob)) s.push(`Home Support Workers should gently offer opportunities to engage in activities ${c.subj} previously enjoyed and report any ongoing loss of interest or low mood`);
    }
    if (spi) { s.push(isLong(spi) ? spi : `${c.N} identifies as ${spi}`); s.push(`Home Support Workers should respect ${c.poss} faith, beliefs, values, and personal choices at all times and support ${c.poss} spiritual practices if ${c.subj} ${c.v('wishes', 'wish')}`); }
    if (c.a('mentalHealthSupport') === 'Yes') s.push(`${c.N} has received mental health support${g('mentalHealthService') ? ' (' + g('mentalHealthService') + ')' : ''}`);
    s.push(g('mentalHealthConcerns'), g('mentalHealthDetails'));
    if (c.a('otherAgency') === 'Yes') s.push(g('otherAgencyDetails'));
    const mood = c.a('orientationStatus') + ' ' + c.a('cognitiveObservations');
    if (/anx|worr|nervous/i.test(mood)) s.push(`${c.N} presented as anxious at assessment, and Home Support Workers should offer calm reassurance, explain what they are doing, and give ${c.obj} time to talk about any worries`);
    if (/low|sad|tearful|withdrawn|depress/i.test(mood)) s.push(`${c.N} presented with low mood at assessment, and Home Support Workers should offer companionship and meaningful conversation and report any persistent low mood to the office`);
    s.push(taskLine(c, 'emotional'));
    s.push('Home Support Workers should observe for changes in mood, withdrawal, loss of interest, anxiety, or distress and report concerns to the office promptly');
    return { text: para(c, s, ['CS', 'CADM', 'EN', 'DEM?']), flags: [] };
  },
};

export const goals: Record<string, (c: Ctx) => string> = {
  summaryGoal(c) {
    const m = c.a('familyNetwork').match(/lives[^.]*?with (?:her|his|their) (husband|wife|partner|son|daughter|family|children)/i), hist = condList(c);
    return para(c, [`To identify ${c.Ns} assessed needs and provide support with activities of daily living, personal care, mobility, and overall wellbeing`,
      `CareBright will support ${c.N} in a manner that promotes dignity, comfort, safety, independence, and quality of life${hist ? ' while recognising the impact of ' + c.poss + ' ' + hist : ''}`,
      `The aim is to support ${c.N} to remain living safely at home${m ? ' with ' + c.poss + ' ' + m[1].toLowerCase() : ''} and maintain the highest possible level of function and wellbeing`], ['CS', 'EN', 'CADM']);
  },
  communicationGoal: (c) => para(c, [`To support ${c.N} to communicate ${c.poss} needs, wishes, preferences, and choices effectively, ensuring ${c.subj} ${c.v('is', 'are')} listened to, respected, reassured, and actively involved in decisions relating to ${c.poss} care and daily life`], ['CS', 'CADM', 'DEM?', 'EN']),
  breathingGoal: (c) => para(c, [`To support ${c.N} to maintain effective breathing and respiratory wellbeing by monitoring for any changes in ${c.poss} breathing, comfort, activity tolerance, or overall respiratory health while promoting safety, comfort, and wellbeing`], ['CS', 'IPC', 'EN']),
  sleepGoal: (c) => para(c, [`To support ${c.N} to achieve adequate, restful, and restorative sleep that promotes ${c.poss} overall health, wellbeing, comfort${c.dementia ? ', cognition' : ''}, and ability to participate in daily activities`], ['CS', 'EN', 'CADM', 'DEM?']),
  emotionalGoal(c) {
    const o = clean(c.a('orientationStatus')).replace(/\.$/, '');
    const rest = `${c.N} should be supported to maintain ${c.poss} emotional wellbeing, sense of identity, and connection with the people, faith, and activities that matter to ${c.obj}`;
    if (!o) return para(c, [`To support ${c.N} to maintain ${c.poss} emotional wellbeing, sense of identity, and connection with the people, faith, and activities that matter to ${c.obj}`], ['CS', 'CADM', 'EN']);
    const settled = /content|settled|happy|calm/i.test(o) && !/anx|low|distress|upset|agitat|tearful|withdrawn|confus/i.test(o);
    const desc = settled ? 'generally contented and settled' : lc(o).replace(/,\s*([^,]+)$/, (o.split(',').length > 2 ? ', and ' : ' and ') + '$1');
    return para(c, [`At the time of assessment, ${c.N} presented as ${desc}`, rest], ['CS', 'CADM', 'EN']);
  },
};
