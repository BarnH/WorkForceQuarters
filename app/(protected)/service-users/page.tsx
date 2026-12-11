import Link from 'next/link';
import { supabaseServer } from '@/lib/supabase/server';
import NewServiceUser from '@/components/NewServiceUser';

export default async function ServiceUsers() {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  const { data: me } = await sb.from('staff_profiles').select('role, organisation_id').eq('user_id', user?.id ?? '').maybeSingle();
  const { data: rows, error, count } = await sb.from('service_users').select('id, full_name, preferred_name, status', { count: 'exact' }).order('full_name');
  const canAdd = me && ['admin', 'manager', 'assessor'].includes(me.role);
  return (
    <main className="page-shell">
      <div className="welcome-row"><div><p className="eyebrow">CARE MANAGEMENT</p><h1>Service users</h1><p className="muted">Manage personal records and person-centred support assessments.</p></div>{canAdd && <a className="button" href="#add-service-user">+ Add service user</a>}</div>
      <section className="directory-summary"><div><strong>{count ?? 0}</strong><span>Service users in your organisation</span></div><div><strong>{rows?.filter(r => r.status === 'active').length ?? 0}</strong><span>Currently active</span></div></section>
      {error && <p className="error">Could not load service users: {error.message}</p>}
      <section className="dashboard-section"><div className="section-heading"><div><h2>Service-user directory</h2><p className="muted">Select a person to view their record and assessment history.</p></div></div>
        {rows?.length ? <div className="activity-list">{rows.map((r) => <Link className="directory-row" key={r.id} href={`/service-users/${r.id}`}><span className="avatar">{(r.preferred_name || r.full_name).slice(0, 1).toUpperCase()}</span><span className="directory-name"><strong>{r.preferred_name || r.full_name}</strong><small>{r.preferred_name ? r.full_name : 'Service-user profile'}</small></span><span className={`state-pill state-${r.status}`}>{r.status.replace('_', ' ')}</span><span className="directory-arrow">View profile →</span></Link>)}</div> : <div className="empty-panel"><strong>No service users registered yet</strong><p className="muted">{canAdd ? 'Add the first person to create their profile and begin a person-centred assessment.' : 'No service users have been assigned to you yet.'}</p></div>}
      </section>
      {canAdd && me && <section id="add-service-user" className="dashboard-section form-panel"><div className="section-heading"><div><h2>Add a service user</h2><p className="muted">Create a secure personal record. You can start their assessment immediately afterwards.</p></div></div><NewServiceUser organisationId={me.organisation_id} /></section>}
    </main>
  );
}
