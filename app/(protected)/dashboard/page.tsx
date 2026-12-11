import Link from 'next/link';
import { supabaseServer } from '@/lib/supabase/server';

function Metric({ label, value, detail, href }: { label: string; value: number | string; detail: string; href?: string }) {
  const content = <><span className="metric-label">{label}</span><strong className="metric-value">{value}</strong><span className="metric-detail">{detail}</span></>;
  return href ? <Link className="metric-card" href={href}>{content}</Link> : <div className="metric-card">{content}</div>;
}

export default async function Dashboard() {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  const { data: me } = await sb.from('staff_profiles')
    .select('organisation_id, role, organisations(name)')
    .eq('user_id', user?.id ?? '')
    .maybeSingle();

  if (!me) return <main className="page-shell"><h1>Dashboard unavailable</h1><p className="muted">Your staff profile could not be loaded. Please contact your organisation administrator.</p></main>;

  const orgId = me.organisation_id;
  const [staff, serviceUsers, drafts, submitted, approved, recent] = await Promise.all([
    sb.from('staff_profiles').select('user_id', { count: 'exact', head: true }).eq('organisation_id', orgId).eq('active', true),
    sb.from('service_users').select('id', { count: 'exact', head: true }).eq('organisation_id', orgId),
    sb.from('support_plan_assessments').select('id', { count: 'exact', head: true }).eq('organisation_id', orgId).eq('status', 'draft'),
    sb.from('support_plan_assessments').select('id', { count: 'exact', head: true }).eq('organisation_id', orgId).eq('status', 'submitted'),
    sb.from('support_plan_assessments').select('id', { count: 'exact', head: true }).eq('organisation_id', orgId).eq('status', 'approved'),
    sb.from('support_plan_assessments').select('id, version, status, updated_at, service_users(full_name, preferred_name)').eq('organisation_id', orgId).order('updated_at', { ascending: false }).limit(6)
  ]);

  const orgName = (me as any).organisations?.name ?? 'Your organisation';
  const recentRows = recent.data ?? [];

  return (
    <main className="page-shell">
      <section className="welcome-row">
        <div><p className="eyebrow">MANAGEMENT OVERVIEW</p><h1>{orgName}</h1><p className="muted">A live overview of your service users, staff and support-planning activity.</p></div>
        <Link className="button" href="/service-users">View service users</Link>
      </section>

      <section aria-label="Organisation statistics" className="metrics-grid">
        <Metric label="Active service users" value={serviceUsers.count ?? 0} detail="People receiving support" href="/service-users" />
        <Metric label="Active staff" value={staff.count ?? 0} detail="Staff profiles in this organisation" />
        <Metric label="Draft assessments" value={drafts.count ?? 0} detail="Work in progress" />
        <Metric label="Awaiting approval" value={submitted.count ?? 0} detail="Submitted for manager review" />
      </section>

      <section className="dashboard-section">
        <div className="section-heading"><div><h2>Quick access</h2><p className="muted">Go directly to frequently used areas.</p></div></div>
        <div className="quick-grid">
          <Link className="quick-card" href="/service-users"><span className="quick-icon">01</span><strong>Service users</strong><span>Directory, profiles and assessments</span></Link>
          <Link className="quick-card" href="/service-users"><span className="quick-icon">02</span><strong>Start an assessment</strong><span>Open a service-user profile to begin</span></Link>
          <div className="quick-card unavailable"><span className="quick-icon">03</span><strong>Assessment calendar</strong><span>Planned module · not yet available</span></div>
          <div className="quick-card unavailable"><span className="quick-icon">04</span><strong>Reports</strong><span>Planned module · not yet available</span></div>
          <div className="quick-card unavailable"><span className="quick-icon">05</span><strong>Staff management</strong><span>Planned module · not yet available</span></div>
          <div className="quick-card unavailable"><span className="quick-icon">06</span><strong>Organisation settings</strong><span>Planned module · not yet available</span></div>
        </div>
      </section>

      <section className="dashboard-section">
        <div className="section-heading"><div><h2>Assessment activity</h2><p className="muted">The latest support-plan work recorded in your organisation.</p></div><Link href="/service-users">Browse service users</Link></div>
        {recent.error ? <p className="error">Assessment activity could not be loaded.</p> : recentRows.length ? (
          <div className="activity-list">{recentRows.map((item: any) => {
            const person = Array.isArray(item.service_users) ? item.service_users[0] : item.service_users;
            return <div className="activity-row" key={item.id}><div><strong>{person?.preferred_name || person?.full_name || 'Service user'}</strong><span className="muted">Version {item.version} · Updated {new Date(item.updated_at).toLocaleDateString('en-IE')}</span></div><span className={`state-pill state-${item.status}`}>{item.status.replace('_', ' ')}</span></div>;
          })}</div>
        ) : <div className="empty-panel"><strong>No assessment activity yet</strong><p className="muted">When you create assessments, their latest activity will appear here.</p><Link className="button" href="/service-users">Open service users</Link></div>}
      </section>

      <section className="dashboard-section summary-strip">
        <div><span className="metric-label">Approved assessments</span><strong className="summary-number">{approved.count ?? 0}</strong></div>
        <div><span className="metric-label">Manager review queue</span><strong className="summary-number">{submitted.count ?? 0}</strong></div>
        <div><span className="metric-label">Your access</span><strong className="summary-role">{me.role.replace('_', ' ')}</strong></div>
      </section>
      {(staff.error || serviceUsers.error || drafts.error || submitted.error || approved.error) && <p className="error">Some dashboard figures could not be retrieved. Check your organisation access or contact support.</p>}
    </main>
  );
}
