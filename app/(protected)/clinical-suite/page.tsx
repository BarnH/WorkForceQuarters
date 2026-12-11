import { redirect } from 'next/navigation';
import ClinicalWorkspace from '@/components/ClinicalWorkspace';
import { supabaseServer } from '@/lib/supabase/server';

export default async function ClinicalWorkspacePage() {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect('/login');

  const { data: staff } = await sb
    .from('staff_profiles')
    .select('organisation_id, role, full_name, active')
    .eq('user_id', user.id)
    .eq('active', true)
    .maybeSingle();

  if (!staff || !['admin', 'manager'].includes(staff.role)) {
    return <main className="page-shell"><h1>Access restricted</h1><p className="muted">The Clinical Suite workspace and saved assessments are available to authorised managers and administrators only.</p></main>;
  }

  return <ClinicalWorkspace organisationId={staff.organisation_id} assessorName={staff.full_name ?? ''} />;
}
