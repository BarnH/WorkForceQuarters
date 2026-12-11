import { notFound } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase/server';
import ClinicalSuiteEditor from '@/components/ClinicalSuiteEditor';

export default async function ClinicalSuitePage({ params }: { params: { id: string } }) {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) notFound();

  const { data: assessment, error } = await sb
    .from('support_plan_assessments')
    .select('*, service_users(*)')
    .eq('id', params.id)
    .maybeSingle();
  if (error || !assessment?.service_users) notFound();

  const { data: staff } = await sb
    .from('staff_profiles')
    .select('role, full_name')
    .eq('user_id', user.id)
    .maybeSingle();

  return <ClinicalSuiteEditor assessment={assessment} role={staff?.role ?? 'home_support_worker'} assessorName={staff?.full_name ?? ''} />;
}
