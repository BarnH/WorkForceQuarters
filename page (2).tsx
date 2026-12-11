import Link from 'next/link';
import { supabaseServer } from '@/lib/supabase/server';
import NewServiceUser from '@/components/NewServiceUser';

export default async function ServiceUsers() {
  const sb = supabaseServer();
  const { data: me } = await sb.from('staff_profiles').select('role, organisation_id').single();
  const { data: rows, error } = await sb.from('service_users').select('id, full_name, preferred_name, status').order('full_name');
  const canAdd = me && ['admin', 'manager', 'assessor'].includes(me.role);
  return (
    <main className="wrap">
      <h1>Service users</h1>
      {error && <p className="error">Could not load service users: {error.message}</p>}
      {rows?.length ? (
        <ul className="list">
          {rows.map((r) => (
            <li key={r.id}><Link href={`/service-users/${r.id}`}>{r.full_name}{r.preferred_name ? ` (${r.preferred_name})` : ''}</Link><span className="muted">{r.status.replace('_', ' ')}</span></li>
          ))}
        </ul>
      ) : <p className="muted">{canAdd ? 'No service users yet. Add the first person below to start their assessment.' : 'No service users have been assigned to you yet.'}</p>}
      {canAdd && me && <NewServiceUser organisationId={me.organisation_id} />}
    </main>
  );
}
