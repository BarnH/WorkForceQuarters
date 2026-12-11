'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';

type Data = Record<string, any>;
type SavedFile = { name: string; created_at?: string; updated_at?: string; metadata?: Record<string, any> };
const HSP_CHANNEL = 'WFQ_CAREBRIGHT_V12';
const CLINICAL_CHANNEL = 'WFQ_CLINICAL_SUITE';
const BUCKET = 'manager-assessments';

function scoreValues(answers: Data) {
  const value = (key: string) => answers?.[key] == null ? '' : String(answers[key]);
  return {
    morse: value('morseScore'),
    barthel: value('barthelTotal').match(/\d+(?:\.\d+)?\s*\/\s*100/)?.[0] ?? value('barthelTotal'),
    waterlow: value('waterlowScore'),
  };
}

export default function ClinicalWorkspace({ organisationId, assessorName }: { organisationId: string; assessorName: string }) {
  const hspFrame = useRef<HTMLIFrameElement>(null);
  const clinicalFrame = useRef<HTMLIFrameElement>(null);
  const hspRef = useRef<Data>({});
  const clinicalRef = useRef<Data>({});
  const savedPathRef = useRef<string | null>(null);
  const assessmentDateRef = useRef(new Date().toISOString().slice(0, 10));
  const dirtyRef = useRef(false);
  const [preferredName, setPreferredName] = useState('');
  const [tab, setTab] = useState<'hsp' | 'clinical'>('hsp');
  const [savedFiles, setSavedFiles] = useState<SavedFile[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [dirty, setDirty] = useState(false);
  const [activeFile, setActiveFile] = useState('');

  const markDirty = useCallback(() => { dirtyRef.current = true; setDirty(true); setMessage('Unsaved working assessment'); }, []);

  const sendHspInit = useCallback(() => {
    hspFrame.current?.contentWindow?.postMessage({
      channel: HSP_CHANNEL, type: 'WFQ_INIT',
      payload: {
        answers: hspRef.current,
        profile: { full_name: preferredName, preferred_name: preferredName },
        assessmentDate: assessmentDateRef.current,
        assessorName,
        locked: false,
      },
    }, window.location.origin);
  }, [preferredName, assessorName]);

  const sendClinicalInit = useCallback(() => {
    clinicalFrame.current?.contentWindow?.postMessage({
      channel: CLINICAL_CHANNEL, type: 'WFQ_CLINICAL_INIT',
      payload: {
        profile: { full_name: preferredName, preferred_name: preferredName },
        hspAnswers: hspRef.current,
        clinicalScores: scoreValues(hspRef.current),
        assessmentDate: assessmentDateRef.current,
        assessorName,
        saved: clinicalRef.current,
        locked: false,
      },
    }, window.location.origin);
  }, [preferredName, assessorName]);

  const refreshSaved = useCallback(async () => {
    setLoadingList(true);
    const { data, error: listError } = await supabaseBrowser().storage.from(BUCKET)
      .list(organisationId, { limit: 100, sortBy: { column: 'updated_at', order: 'desc' } });
    if (listError) setError('Saved assessments could not be loaded: ' + listError.message);
    else setSavedFiles((data ?? []).filter((item: any) => item.name?.endsWith('.json')));
    setLoadingList(false);
  }, [organisationId]);

  useEffect(() => { void refreshSaved(); }, [refreshSaved]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (event.source === hspFrame.current?.contentWindow && event.data?.channel === HSP_CHANNEL && event.data?.type === 'WFQ_DATA' && event.data.payload) {
        hspRef.current = event.data.payload as Data;
        markDirty();
        window.setTimeout(sendClinicalInit, 0);
      }
      if (event.source === clinicalFrame.current?.contentWindow && event.data?.channel === CLINICAL_CHANNEL && event.data?.type === 'WFQ_CLINICAL_DATA' && event.data.payload) {
        clinicalRef.current = event.data.payload as Data;
        markDirty();
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [markDirty, sendClinicalInit]);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (!dirtyRef.current) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  function newAssessment() {
    if (dirtyRef.current && !window.confirm('Discard the current unsaved assessment and start a new one?')) return;
    hspRef.current = {};
    clinicalRef.current = {};
    assessmentDateRef.current = new Date().toISOString().slice(0, 10);
    savedPathRef.current = null;
    setActiveFile('');
    setPreferredName('');
    setMessage('New assessment started. Nothing is stored until you choose Save for later.');
    setError('');
    dirtyRef.current = false;
    setDirty(false);
    setTab('hsp');
    window.setTimeout(() => { sendHspInit(); sendClinicalInit(); }, 100);
  }

  async function saveForLater() {
    if (!preferredName.trim()) { setError('Enter the preferred name before saving this assessment.'); return; }
    setBusy(true); setError('');
    try {
      const fileName = savedPathRef.current?.split('/').pop() ?? (crypto.randomUUID() + '.json');
      const path = organisationId + '/' + fileName;
      const document = {
        schemaVersion: 1,
        preferredName: preferredName.trim(),
        assessorName,
        savedAt: new Date().toISOString(),
        assessmentDate: assessmentDateRef.current,
        hspAnswers: hspRef.current,
        clinicalSuite: clinicalRef.current,
      };
      const { error: uploadError } = await supabaseBrowser().storage.from(BUCKET)
        .upload(path, new Blob([JSON.stringify(document)], { type: 'application/json' }), {
          contentType: 'application/json', upsert: Boolean(savedPathRef.current),
        });
      if (uploadError) throw uploadError;
      savedPathRef.current = path;
      setActiveFile(fileName);
      dirtyRef.current = false;
      setDirty(false);
      setMessage('Assessment saved securely for later use.');
      await refreshSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The assessment could not be saved.');
    } finally { setBusy(false); }
  }

  async function openSaved(file: SavedFile) {
    if (dirtyRef.current && !window.confirm('Discard unsaved changes and open the selected saved assessment?')) return;
    setBusy(true); setError('');
    try {
      const path = organisationId + '/' + file.name;
      const { data, error: downloadError } = await supabaseBrowser().storage.from(BUCKET).download(path);
      if (downloadError || !data) throw downloadError ?? new Error('Saved assessment file is empty.');
      const parsed = JSON.parse(await data.text());
      if (parsed.schemaVersion !== 1 || typeof parsed.preferredName !== 'string') throw new Error('This saved assessment has an unsupported format.');
      hspRef.current = parsed.hspAnswers ?? {};
      clinicalRef.current = parsed.clinicalSuite ?? {};
      assessmentDateRef.current = parsed.assessmentDate || parsed.savedAt?.slice(0, 10) || new Date().toISOString().slice(0, 10);
      savedPathRef.current = path;
      setPreferredName(parsed.preferredName);
      setActiveFile(file.name);
      dirtyRef.current = false;
      setDirty(false);
      setMessage('Saved assessment opened. Changes are held in this session until saved again.');
      setTab('hsp');
      window.setTimeout(() => { sendHspInit(); sendClinicalInit(); }, 150);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to open saved assessment.');
    } finally { setBusy(false); }
  }

  async function deleteCurrent() {
    if (!savedPathRef.current) {
      if (window.confirm('Discard this unsaved assessment? It has not been stored.')) newAssessment();
      return;
    }
    if (!window.confirm('Permanently delete this saved assessment file? This cannot be undone.')) return;
    setBusy(true); setError('');
    const { error: deleteError } = await supabaseBrowser().storage.from(BUCKET).remove([savedPathRef.current]);
    if (deleteError) setError('Unable to delete assessment: ' + deleteError.message);
    else {
      savedPathRef.current = null;
      setActiveFile('');
      dirtyRef.current = false;
      setDirty(false);
      newAssessment();
      setMessage('Saved assessment permanently deleted.');
      await refreshSaved();
    }
    setBusy(false);
  }



  return (
    <main className="page-shell clinical-workspace">
      <section className="welcome-row">
        <div><p className="eyebrow">STAFF WORKSPACE · CAREBRIGHT</p><h1>Clinical Suite</h1><p className="muted">Clinical assessments, risk tools, care plans, goals, policies and referral documentation.</p></div>
        <button type="button" className="quiet" onClick={newAssessment} disabled={busy}>New assessment</button>
      </section>
      <section className="clinical-module-grid" aria-label="Clinical Suite modules">\n        <a className="clinical-module-card" href="#assessment-workspace"><strong>Service User Support Plan Assessment</strong><span>Parts 1 and 2 · Automated Wills and Preferences</span></a>\n        <a className="clinical-module-card" href="#assessment-workspace"><strong>Manual Handling &amp; Risk Assessments</strong><span>Moving and handling · Morse · Waterlow · Barthel · Environmental Risk</span></a>\n        <a className="clinical-module-card" href="#care-plan-workspace"><strong>Care Plans &amp; Goals</strong><span>Clinical notes · Person-centred goals · Daily call plans</span></a>\n        <a className="clinical-module-card" href="/clinical/policies"><strong>Policies &amp; Procedures</strong><span>CareBright policy library and references</span></a>\n        <div className="clinical-module-card unavailable" aria-disabled="true"><strong>PCCC Referral Form</strong><span>Fillable PDF template not yet supplied for integration</span></div>\n      </section>\n      <p className="workspace-privacy-note">Browser-based workspace. Use only on an approved, secure device. Data may be stored locally. Saved working files are stored only when an authorised manager selects Save for later.</p>\n      <section className="form-panel workspace-toolbar">
        <div className="field"><label htmlFor="preferred-name">Preferred name only</label><input id="preferred-name" type="text" maxLength={80} autoComplete="off" value={preferredName} onChange={e => { setPreferredName(e.target.value); markDirty(); window.setTimeout(() => { sendHspInit(); sendClinicalInit(); }, 0); }} placeholder="Enter preferred name" /></div>
        <div className="workspace-actions">
          <button type="button" onClick={saveForLater} disabled={busy || !preferredName.trim()}>Save for later</button>
          
          <button type="button" className="danger-button" onClick={deleteCurrent} disabled={busy}>{savedPathRef.current ? "Delete saved file" : "Discard assessment"}</button>
        </div>
        <p className="muted" role="status">{busy ? 'Working…' : message || (dirty ? 'Unsaved changes' : 'Nothing is stored until you select Save for later.')}</p>
        {activeFile && <p className="muted">Saved file: {activeFile}</p>}
        {error && <p className="error" role="alert">{error}</p>}
      </section>
      <section className="workspace-layout">
        <aside className="saved-panel">
          <div className="section-heading"><div><h2>Saved assessments</h2><p className="muted">Private to authorised managers in your organisation.</p></div><button type="button" className="quiet" onClick={refreshSaved} disabled={busy}>Refresh</button></div>
          {loadingList ? <p className="muted">Loading saved files…</p> : savedFiles.length ? <ul className="saved-list">{savedFiles.map(file => <li key={file.name}><button type="button" className="saved-file" onClick={() => openSaved(file)} disabled={busy}><strong>{file.metadata?.preferredName || file.name.replace('.json', '').slice(0, 8)}</strong><small>{file.updated_at ? new Date(file.updated_at).toLocaleString('en-IE') : 'Saved assessment'}</small></button></li>)}</ul> : <p className="muted">No saved assessments yet.</p>}
        </aside>
        <div className="workspace-editor">
          <div className="workspace-tabs" role="tablist" aria-label="Assessment sections">
            <button type="button" role="tab" aria-selected={tab === 'hsp'} className={tab === 'hsp' ? 'active' : 'quiet'} onClick={() => setTab('hsp')}>Support Plan Assessment &amp; Risk Assessments</button>
            <button type="button" role="tab" aria-selected={tab === 'clinical'} className={tab === 'clinical' ? 'active' : 'quiet'} onClick={() => setTab('clinical')}>Care Plans, Goals &amp; Call Plans</button>
            <button type="button" className="quiet" onClick={() => { sendClinicalInit(); setTab('clinical'); }}>Refresh Clinical Suite from HSP</button>
          </div>
          <iframe ref={hspFrame} title="CareBright Health Support Plans 1 and 2, Manual Handling and Environmental Risk Assessment" src="/assessments/carebright-v12.html" onLoad={sendHspInit} style={{ display: tab === 'hsp' ? 'block' : 'none', width: '100%', minHeight: 1250, height: 'calc(100vh - 360px)', border: '1px solid #cbd5df', borderRadius: 10, background: '#fff' }} />
          <div id="care-plan-workspace" />\n          <iframe ref={clinicalFrame} title="Care plans, person-centred goals, clinical notes and daily call plans" src="/clinical/care-plan-suite.html" onLoad={sendClinicalInit} style={{ display: tab === 'clinical' ? 'block' : 'none', width: '100%', minHeight: 1250, height: 'calc(100vh - 360px)', border: '1px solid #cbd5df', borderRadius: 10, background: '#fff' }} />
        </div>
      </section>
    </main>
  );
}
