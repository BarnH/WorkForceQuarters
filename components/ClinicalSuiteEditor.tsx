'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { supabaseBrowser } from '@/lib/supabase/client';

type SuiteState = { controls?: unknown[]; outputs?: Record<string, string> };
type ClinicalPayload = Record<string, unknown>;
const CHANNEL = 'WFQ_CLINICAL_SUITE';
const EDIT_ROLES = ['admin', 'manager', 'assessor'];

function clinicalScores(answers: ClinicalPayload) {
  const value = (key: string) => {
    const raw = answers[key];
    return raw === null || raw === undefined || raw === '' ? '' : String(raw);
  };
  return {
    morse: value('morseScore'),
    barthel: value('barthelTotal').match(/\\d+(?:\\.\\d+)?\\s*\\/\\s*100/)?.[0] ?? value('barthelTotal'),
    waterlow: value('waterlowScore'),
  };
}

export default function ClinicalSuiteEditor({ assessment, role, assessorName }: {
  assessment: any;
  role: string;
  assessorName: string;
}) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queueRef = useRef<Promise<void>>(Promise.resolve());
  const latestSuiteRef = useRef<SuiteState>(assessment.answers?.__clinicalSuite ?? {});
  const latestAnswersRef = useRef<ClinicalPayload>(assessment.answers ?? {});
  const readyRef = useRef(false);
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'unsaved' | 'error'>('saved');
  const [error, setError] = useState('');
  const [frameReady, setFrameReady] = useState(false);

  const serviceUser = Array.isArray(assessment.service_users)
    ? assessment.service_users[0]
    : assessment.service_users;
  const locked = assessment.status !== 'draft' || !EDIT_ROLES.includes(role);
  const payload = useMemo(() => ({
    profile: {
      full_name: serviceUser?.full_name ?? '',
      preferred_name: serviceUser?.preferred_name ?? '',
      date_of_birth: serviceUser?.date_of_birth ?? '',
      gender: serviceUser?.gender ?? '',
      marital_status: serviceUser?.marital_status ?? '',
      pronouns: serviceUser?.pronouns ?? '',
      address_line_1: serviceUser?.address_line_1 ?? '',
      town: serviceUser?.town ?? '',
      county: serviceUser?.county ?? '',
    },
    hspAnswers: assessment.answers ?? {},
    clinicalScores: clinicalScores(assessment.answers ?? {}),
    assessmentDate: assessment.assessment_date ?? '',
    assessorName,
    saved: assessment.answers?.__clinicalSuite ?? {},
    locked,
  }), [assessment.answers, assessment.assessment_date, serviceUser, assessorName, locked]);

  const sendInit = useCallback(() => {
    iframeRef.current?.contentWindow?.postMessage({
      channel: CHANNEL,
      type: 'WFQ_CLINICAL_INIT',
      payload,
    }, window.location.origin);
  }, [payload]);

  const persist = useCallback((suiteState: SuiteState) => {
    const task = queueRef.current.then(async () => {
      setSaveState('saving');
      setError('');
      const nextAnswers = { ...latestAnswersRef.current, __clinicalSuite: suiteState };
      const { error: saveError } = await supabaseBrowser()
        .from('support_plan_assessments')
        .update({ answers: nextAnswers })
        .eq('id', assessment.id);
      if (saveError) {
        setSaveState('error');
        setError('Unable to save the Clinical Suite: ' + saveError.message);
        throw saveError;
      }
      latestSuiteRef.current = suiteState;
      latestAnswersRef.current = nextAnswers;
      setSaveState('saved');
    });
    queueRef.current = task.catch(() => undefined);
    return task;
  }, [assessment.id]);

  const scheduleSave = useCallback((state: SuiteState) => {
    latestSuiteRef.current = state;
    setSaveState('unsaved');
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      void persist(latestSuiteRef.current).catch(() => undefined);
    }, 850);
  }, [persist]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== iframeRef.current?.contentWindow) return;
      const message = event.data;
      if (!message || message.channel !== CHANNEL) return;
      if (message.type === 'WFQ_READY') {
        readyRef.current = true;
        setFrameReady(true);
        sendInit();
      } else if (message.type === 'WFQ_CLINICAL_DATA' && message.payload && !locked) {
        scheduleSave(message.payload as SuiteState);
      }
    };
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [locked, scheduleSave, sendInit]);

  useEffect(() => {
    if (readyRef.current) sendInit();
  }, [sendInit]);

  const saveLabel = {
    saved: 'All changes saved',
    saving: 'Saving changes…',
    unsaved: 'Unsaved changes',
    error: 'Save failed',
  }[saveState];

  return (
    <main className="page-shell">
      <p><Link href={'/assessments/' + assessment.id}>← Back to Health Support Plan</Link></p>
      <section className="welcome-row">
        <div>
          <p className="eyebrow">CAREBRIGHT CLINICAL SUITE</p>
          <h1>{serviceUser?.preferred_name || serviceUser?.full_name || 'Service user'}</h1>
          <p className="muted">Care planning and call instructions · HSP version {assessment.version} · {assessment.status}</p>
          <p className="muted">{locked ? 'Read-only record' : saveLabel}</p>
        </div>
      </section>
      {locked && <p className="notice">This Health Support Plan is not an editable draft, or your role does not permit editing. The Clinical Suite is read-only.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <iframe
        ref={iframeRef}
        title="CareBright Clinical Suite — Biography, assessment note and call care plans"
        src="/clinical/care-plan-suite.html"
        onLoad={sendInit}
        style={{ width: '100%', minHeight: 'calc(100vh - 220px)', height: '1500px', border: '1px solid #cbd5df', borderRadius: 10, background: '#f4f7fa' }}
      />
      {!frameReady && <p className="muted">Loading the Clinical Suite…</p>}
    </main>
  );
}
