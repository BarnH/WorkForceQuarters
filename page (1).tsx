import Link from 'next/link';
import { notFound } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase/server';
import StartAssessment from '@/components/StartAssessment';

export default async function ServiceUser({ params }: { params: { id: string } }) {
  const sb = supabaseServer();
  const { data: su } = await sb.from('service_users').select('*').eq('id', params.id).maybeSingle();
  if (!su) notFound();
  const { data: list } = await sb.from('support_plan_assessments').select('id, version, status, assessment_date, updated_at').eq('service_user_id', su.id).order('version', { ascending: false });
  const latest = list?.[0];
  return (
    <main className="wrap">
      <p><Link href="/service-users">All service users</Link></p>
      <h1>{su.full_name}{su.preferred_name ? ` (${su.preferred_name})` : ''}</h1>
      <h2>Support plan assessments</h2>
      {list?.length ? (
        <ul className="list">
          {list.map((a) => (
            <li key={a.id}><Link href={`/assessments/${a.id}`}>Version {a.version}</Link>
              <span className="muted">{a.status}{a.assessment_date ? `, assessed ${new Date(a.assessment_date).toLocaleDateString('en-IE')}` : ''}</span></li>
          ))}
        </ul>
      ) : <p className="muted">No assessment yet.</p>}
      {(!latest || latest.status === 'approved') && (
        <StartAssessment serviceUserId={su.id} organisationId={su.organisation_id} nextVersion={(latest?.version ?? 0) + 1} />
      )}
    </main>
  );
}
