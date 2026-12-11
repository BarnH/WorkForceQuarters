'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase/client';

export default function StartAssessment({ serviceUserId, organisationId, nextVersion }: { serviceUserId: string; organisationId: string; nextVersion: number }) {
  const router = useRouter(); const [err, setErr] = useState('');
  async function start() {
    const sb = supabaseBrowser();
    const { data: { user } } = await sb.auth.getUser();
    const { data, error } = await sb.from('support_plan_assessments').insert({
      service_user_id: serviceUserId, organisation_id: organisationId, version: nextVersion, assessor_id: user?.id,
      assessment_date: new Date().toISOString().slice(0, 10),
    }).select('id').single();
    if (error) return setErr(error.message);
    router.push(`/assessments/${data.id}`);
  }
  return <p><button onClick={start}>{nextVersion === 1 ? 'Start assessment' : `Start review (version ${nextVersion})`}</button>{err && <span className="error"> {err}</span>}</p>;
}
