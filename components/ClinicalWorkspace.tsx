'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';

type Data = Record<string, any>;
type SavedFile = { name: string; created_at?: string; updated_at?: string; metadata?: Record<string, any> };
const HSP_CHANNEL = 'WFQ_CAREBRIGHT_V12';
const BUCKET = 'manager-assessments';

export default function ClinicalWorkspace({ organisationId, assessorName }: { organisationId: string; assessorName: string }) {
  const hspFrame = useRef<HTMLIFrameElement>(null);
  const hspRef = useRef<Data>({});
  const savedPathRef = useRef<string | null>(null);
  const assessmentDateRef = useRef(new Date().toISOString().slice(0, 10));
  const dirtyRef = useRef(false);
  const [preferredName, setPreferredName] = useState('');
  const [savedFiles, setSavedFiles] = useState<SavedFile[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [dirty, setDirty] = useState(false);
  const [activeFile, setActiveFile] = useState('');

  const markDirty = useCallback(() => {
    dirtyRef.current = true;
    setDirty(true);
    setMessage('Unsaved working assessment');
  }, []);

  const sendHspInit = useCallback((nameOverride?: string) => {
    const workingName = nameOverride ?? preferredName;
    hspFrame.current?.contentWindow?.postMessage({
      channel: HSP_CHANNEL,
      type: 'WFQ_INIT',
      payload: {
        answers: { ...hspRef.current, serviceUser: workingName, preferredName: workingName, mhClient: workingName },
        profile: { preferred_name: workingName }, 
        assessmentDate: assessmentDateRef.current,
        assessorName,
        locked: false,
      },
    }, window.location.origin);
  }, [preferredName, assessorName]);

  function sendPreferredName(name: string) {
    hspFrame.current?.contentWindow?.postMessage({
      channel: HSP_CHANNEL,
      type: 'WFQ_SET_PREFERRED_NAME',
      preferredName: name.slice(0, 80),
    }, window.location.origin);
  }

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
      if (event.source !== hspFrame.current?.contentWindow) return;
      if (event.data?.channel !== HSP_CHANNEL || event.data?.type !== 'WFQ_DATA' || !event.data.payload) return;
      hspRef.current = event.data.payload as Data;
      if (typeof event.data.payload.assessmentDate === 'string' && event.data.payload.assessmentDate) assessmentDateRef.current = event.data.payload.assessmentDate;
      const returnedName = typeof event.data.payload.preferredName === 'string' ? event.data.payload.preferredName : event.data.payload.serviceUser;
      if (typeof returnedName === 'string') setPreferredName(current => current === returnedName.slice(0, 80) ? current : returnedName.slice(0, 80));
      markDirty();
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [markDirty]);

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
    assessmentDateRef.current = new Date().toISOString().slice(0, 10);
    savedPathRef.current = null;
    setActiveFile('');
    setPreferredName('');
    setMessage('New assessment started. Nothing is stored until you choose Save for later.');
    setError('');
    dirtyRef.current = false;
    setDirty(false);
    window.setTimeout(() => sendHspInit(''), 100);
  }

  async function requestAssessmentSnapshot(): Promise<Data> {
    const frameWindow = hspFrame.current?.contentWindow;
    if (!frameWindow) throw new Error('The assessment form is not ready. Please wait and try again.');
    return new Promise((resolve, reject) => {
      const finish = (error?: Error, payload?: Data) => {
        window.clearTimeout(timeout);
        window.removeEventListener('message', receive);
        if (error) reject(error);
        else resolve(payload ?? {});
      };
      const receive = (event: MessageEvent) => {
        if (event.origin !== window.location.origin || event.source !== frameWindow) return;
        if (event.data?.channel !== HSP_CHANNEL || event.data?.type !== 'WFQ_DATA' || !event.data.payload) return;
        finish(undefined, event.data.payload as Data);
      };
      const timeout = window.setTimeout(() => finish(new Error('The latest assessment answers could not be collected. Please try saving again.')), 3000);
      window.addEventListener('message', receive);
      frameWindow.postMessage({ channel: HSP_CHANNEL, type: 'WFQ_REQUEST_DATA' }, window.location.origin);
    });
  }

  async function saveForLater() {
    setBusy(true);
    setError('');
    try {
      const latestAnswers = await requestAssessmentSnapshot();
      hspRef.current = latestAnswers;
      const savedPreferredName = typeof latestAnswers.preferredName === 'string'
        ? latestAnswers.preferredName.trim()
        : typeof latestAnswers.serviceUser === 'string' ? latestAnswers.serviceUser.trim() : preferredName.trim();
      if (!savedPreferredName) throw new Error('Enter the preferred name before saving this assessment.');
      setPreferredName(savedPreferredName);
      const fileName = savedPathRef.current?.split('/').pop() ?? (crypto.randomUUID() + '.json');
      const path = organisationId + '/' + fileName;
      const document = {
        schemaVersion: 1,
        preferredName: savedPreferredName,
        assessorName,
        savedAt: new Date().toISOString(),
        assessmentDate: latestAnswers.assessmentDate || assessmentDateRef.current,
        hspAnswers: hspRef.current,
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
    setBusy(true);
    setError('');
    try {
      const path = organisationId + '/' + file.name;
      const { data, error: downloadError } = await supabaseBrowser().storage.from(BUCKET).download(path);
      if (downloadError || !data) throw downloadError ?? new Error('Saved assessment file is empty.');
      const parsed = JSON.parse(await data.text());
      if (parsed.schemaVersion !== 1 || typeof parsed.preferredName !== 'string') throw new Error('This saved assessment has an unsupported format.');
      hspRef.current = parsed.hspAnswers ?? {};
      assessmentDateRef.current = parsed.hspAnswers?.assessmentDate || parsed.assessmentDate || parsed.savedAt?.slice(0, 10) || new Date().toISOString().slice(0, 10);
      savedPathRef.current = path;
      setPreferredName(parsed.preferredName);
      setActiveFile(file.name);
      dirtyRef.current = false;
      setDirty(false);
      setMessage('Saved assessment opened. Changes are held in this session until saved again.');
      window.setTimeout(() => sendHspInit(parsed.preferredName), 150);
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
    setBusy(true);
    setError('');
    const { error: deleteError } = await supabaseBrowser().storage.from(BUCKET).remove([savedPathRef.current]);
    if (deleteError) setError('Unable to delete assessment: ' + deleteError.message);
    else {
      savedPathRef.current = null;
      setActiveFile('');
      dirtyRef.current = false;
      setDirty(false);
      hspRef.current = {};
      setPreferredName('');
      setMessage('Saved assessment permanently deleted.');
      window.setTimeout(() => sendHspInit(''), 100);
      await refreshSaved();
    }
    setBusy(false);
  }

  return (
    <main className="page-shell clinical-workspace">
      <section className="welcome-row">
        <div><p className="eyebrow">CAREBRIGHT · MANAGER WORKSPACE</p><h1>Service User Support Plan Assessment</h1><p className="muted">Parts 1 and 2, Wills and Preferences, Manual Handling and Patient Moving, Profile Bed and General Environmental Risk Assessments.</p></div>
        <button type="button" className="quiet" onClick={newAssessment} disabled={busy}>New assessment</button>
      </section>
      <p className="workspace-privacy-note">Use only on an approved, secure device. Enter a preferred name only; do not enter a full name, client number or other identifying details. Nothing is saved until an authorised manager selects Save for later. Saved working files are stored in the organisation-restricted private assessment folder.</p>
      <section className="form-panel workspace-toolbar">
        <div className="field"><label htmlFor="preferred-name">Preferred name only</label><input id="preferred-name" type="text" maxLength={80} autoComplete="off" value={preferredName} onChange={e => { const nextName = e.target.value; setPreferredName(nextName); markDirty(); sendPreferredName(nextName); }} placeholder="Enter preferred name" /></div>
        <div className="workspace-actions">
          <button type="button" onClick={saveForLater} disabled={busy}>Save for later</button>
          <button type="button" className="danger-button" onClick={deleteCurrent} disabled={busy}>{savedPathRef.current ? 'Delete saved file' : 'Discard assessment'}</button>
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
          <iframe ref={hspFrame} title="CareBright Service User Support Plan Assessment Parts 1 and 2, Wills and Preferences, Manual Handling and Environmental Risk Assessments" src="/assessments/carebright-v12.html" onLoad={() => sendHspInit()} style={{ display: 'block', width: '100%', minHeight: 1250, height: 'calc(100vh - 360px)', border: '1px solid #cbd5df', borderRadius: 10, background: '#fff' }} />
        </div>
      </section>
    </main>
  );
}
