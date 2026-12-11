import { notFound } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase/server';
import AssessmentEditor from '@/components/AssessmentEditor';

export default async function Assessment({ params }: { params: { id: string } }) {
  const sb = supabaseServer();
  const { data: a } = await sb.from('support_plan_assessments').select('*, service_users(id, full_name, preferred_name, pronouns)').eq('id', params.id).maybeSingle();
  if (!a) notFound();
  const { data: pol } = await sb.from('policies').select('code, citation').eq('active', true);
  const { data: me } = await sb.from('staff_profiles').select('role').single();
  const policies = Object.fromEntries((pol ?? []).map((p) => [p.code, p.citation]));
  return <AssessmentEditor assessment={a} policies={policies} role={me?.role ?? 'home_support_worker'} />;
}
