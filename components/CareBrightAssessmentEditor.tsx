'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { supabaseBrowser } from '@/lib/supabase/client';

type Payload = Record<string, unknown>;
type SaveState = 'saved' | 'saving' | 'unsaved' | 'error';
const CHANNEL = 'WFQ_CAREBRIGHT_V12';
const EDIT_ROLES = ['admin', 'manager', 'assessor'];
const APPROVE_ROLES = ['admin', 'manager'];

export default function CareBrightAssessmentEditor({ assessment, role, assessorName }: {
  assessment: any; role: string; assessorName: string;
}) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const latestPayloadRef = useRef<Payload>(assessment.answers ?? {});
  const hasPendingRef = useRef(false);
  const frameReadyRef = useRef(false);
  const [status, setStatus] = useState<string>(assessment.status);
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [error, setError] = useState('');
  const [frameReady, setFrameReady] = useState(false);

  const serviceUser = assessment.service_users;
  const displayName = serviceUser?.preferred_name || serviceUser?.full_name || 'Service user';
  const locked = status !== 'draft' || !EDIT_ROLES.includes(role);
  const canApprove = status === 'submitted' && APPROVE_ROLES.includes(role);
  const framePayload = useMemo(() => ({
    answers: {
      ...(assessment.answers ?? {}),
      __generatedText: (assessment.answers as any)?.__generatedText ?? assessment.generated_text ?? {},
      __manualText: (assessment.answers as any)?.__manualText ?? assessment.manual_text ?? {},
    },
    profile: {
      full_name: serviceUser?.full_name ?? '',
      preferred_name: serviceUser?.preferred_name ?? '',
      pronouns: serviceUser?.pronouns ?? '',
    },
    assessmentDate: assessment.assessment_date ?? '',
    assessorName,
    locked,
  }), [assessment.answers, assessment.assessment_date, assessment.generated_text, assessment.manual_text, serviceUser, assessorName, locked]);

  const sendToFrame = useCallback((message: Record<string, unknown>) => {
    iframeRef.current?.contentWindow?.postMessage({ channel: CHANNEL, ...message }, window.location.origin);
  }, []);

  const persist = useCallback((payload: Payload) => {
    const task = queueRef.current.then(async () => {
      setSaveState('saving');
      setError('');
      const generated = payload.__generatedText && typeof payload.__generatedText === 'object' ? payload.__generatedText : {};
      const manual = payload.__manualText && typeof payload.__manualText === 'object' ? payload.__manualText : {};
      const { error: saveError } = await supabaseBrowser().from('support_plan_assessments')
        .update({ answers: payload, generated_text: generated, manual_text: manual, generator_version: 'carebright-v12' })
        .eq('id', assessment.id);
      if (saveError) {
        setSaveState('error');
        setError('Unable to save this assessment: ' + saveError.message);
        throw saveError;
      }
      if (JSON.stringify(payload) === JSON.stringify(latestPayloadRef.current)) hasPendingRef.current = false;
      setSaveState('saved');
    });
    queueRef.current = task.catch(() => undefined);
    return task;
  }, [assessment.id]);

  const flushSave = useCallback(async () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (hasPendingRef.current) await persist(latestPayloadRef.current);
    else await queueRef.current;
  }, [persist]);

  const scheduleSave = useCallback((payload: Payload) => {
    latestPayloadRef.current = payload;
    hasPendingRef.current = true;
    setSaveState('unsaved');
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      void persist(latestPayloadRef.current).catch(() => undefined);
    }, 900);
  }, [persist]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== iframeRef.current?.contentWindow) return;
      const message = event.data;
      if (!message || message.channel !== CHANNEL) return;
      if (message.type === 'WFQ_READY') {
        frameReadyRef.current = true;
        setFrameReady(true);
        sendToFrame({ type: 'WFQ_LOCK', locked });
      } else if (message.type === 'WFQ_DATA' && message.payload && !locked) {
        scheduleSave(message.payload as Payload);
      }
    };
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [locked, scheduleSave, sendToFrame]);

  const initialiseFrame = useCallback(() => {
    frameReadyRef.current = false;
    setFrameReady(false);
    sendToFrame({ type: 'WFQ_INIT', payload: framePayload });
  }, [framePayload, sendToFrame]);

  useEffect(() => {
    if (frameReadyRef.current) sendToFrame({ type: 'WFQ_LOCK', locked });
  }, [locked, sendToFrame]);

  async function submitForApproval() {
    try {
      await flushSave();
      const { error: submitError } = await supabaseBrowser().from('support_plan_assessments')
        .update({ status: 'submitted' }).eq('id', assessment.id);
      if (submitError) throw submitError;
      setStatus('submitted');
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to submit the assessment.');
    }
  }

  async function approveAssessment() {
    try {
      const { error: approvalError } = await supabaseBrowser().from('support_plan_assessments')
        .update({ status: 'approved' }).eq('id', assessment.id);
      if (approvalError) throw approvalError;
      setStatus('approved');
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to approve the assessment.');
    }
  }

  const saveLabel: Record<SaveState, string> = {
    saved: 'All changes saved', saving: 'Saving changes…', unsaved: 'Unsaved changes', error: 'Save failed',
  };

  return (
    <main className="wrap">
      <p><Link href={'/service-users/' + serviceUser?.id}>← {serviceUser?.full_name ?? 'Service user profile'}</Link></p>
      <div className="assessment-toolbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap' }}>
        <div>
          <h1>Health Support Plan and Risk Assessments</h1>
          <p className="status">{displayName} · Version {assessment.version} · {status}{status === 'draft' ? ' · ' + saveLabel[saveState] : ''}</p>
        </div>
        <div className="assessment-actions" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <Link className="button" href={'/assessments/' + assessment.id + '/clinical'}>Open Clinical Suite</Link>
          {status === 'draft' && EDIT_ROLES.includes(role) && (
            <button type="button" onClick={submitForApproval} disabled={saveState === 'saving' || saveState === 'unsaved'}>
              Submit for approval
            </button>
          )}
          {canApprove && <button type="button" onClick={approveAssessment}>Approve assessment</button>}
        </div>
      </div>
      {locked && status === 'draft' && <p className="muted">This assessment is read-only for your current staff role. An administrator, manager or assessor can edit a draft.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <iframe
        ref={iframeRef}
        title="CareBright Health Support Plans 1 and 2, Manual Handling and Environmental Risk Assessment"
        src="/assessments/carebright-v12.html"
        onLoad={initialiseFrame}
        className="carebright-assessment-frame"
        style={{ width: '100%', height: 'calc(100vh - 230px)', minHeight: 1050, border: '1px solid #cbd5df', borderRadius: 10, background: '#f4f7fa' }}
      />
      {!frameReady && <p className="muted">Loading the CareBright assessment form…</p>}
    </main>
  );
}
