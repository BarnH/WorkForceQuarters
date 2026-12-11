import Link from 'next/link';
import { supabaseServer } from '@/lib/supabase/server';

export default async function Dashboard() {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  const { data: me } = await sb.from('staff_profiles')
    .select('organisation_id, role, organisations(name)')
    .eq('user_id', user?.id ?? '')
    .eq('active', true)
    .maybeSingle();

  if (!me) return <main className="page-shell"><h1>Dashboard unavailable</h1><p className="muted">Your staff profile could not be loaded. Please contact your organisation administrator.</p></main>;
  if (!['admin', 'manager'].includes(me.role)) return <main className="page-shell"><h1>Management workspace</h1><p className="muted">The Clinical Suite and saved assessment workspace are restricted to authorised managers and administrators.</p></main>;

  const orgName = (me as any).organisations?.name ?? 'Your organisation';
  const [staff, saved] = await Promise.all([
    sb.from('staff_profiles').select('user_id', { count: 'exact', head: true }).eq('organisation_id', me.organisation_id).eq('active', true),
    sb.storage.from('manager-assessments').list(me.organisation_id, { limit: 100, sortBy: { column: 'updated_at', order: 'desc' } }),
  ]);
  const savedCount = (saved.data ?? []).filter((item: any) => item.name?.endsWith('.json')).length;

  return (
    <main className="page-shell">
      <section className="welcome-row">
        <div><p className="eyebrow">MANAGEMENT OVERVIEW</p><h1>{orgName}</h1><p className="muted">Care assessment preparation and management planning for transfer into OneTouch.</p></div>
        <Link className="button" href="/clinical-suite">Open Clinical Suite</Link>
      </section>
      <section className="metrics-grid" aria-label="Workspace overview">
        <div className="metric-card"><span className="metric-label">Active staff</span><strong className="metric-value">{staff.count ?? 0}</strong><span className="metric-detail">Staff profiles in this organisation</span></div>
        <div className="metric-card"><span className="metric-label">Saved assessments</span><strong className="metric-value">{savedCount}</strong><span className="metric-detail">Private manager workspace files</span></div>
      </section>
      <section className="dashboard-section">
        <div className="section-heading"><div><h2>Clinical Suite</h2><p className="muted">Prepare Health Support Plans 1 and 2, Manual Handling, Environmental Risk and clinical call plans.</p></div></div>
        <div className="quick-grid">
          <Link className="quick-card" href="/clinical-suite"><span className="quick-icon">01</span><strong>Start a new assessment</strong><span>Enter a preferred name and begin planning. No service-user profile is created.</span></Link>
          <Link className="quick-card" href="/clinical-suite"><span className="quick-icon">02</span><strong>Saved assessments</strong><span>Reopen, update or delete an assessment saved by an authorised manager.</span></Link>
          <Link className="quick-card" href="/clinical/policies"><span className="quick-icon">03</span><strong>Policies &amp; procedures</strong><span>Search CareBright policy references while completing the assessment.</span></Link>
        </div>
      </section>
      {saved.error && <p className="error">Saved assessment count could not be retrieved. Open the Clinical Suite to check storage access.</p>}
      <section className="dashboard-section summary-strip"><div><span className="metric-label">Your access</span><strong className="summary-role">{me.role.replace('_', ' ')}</strong></div><div><span className="metric-label">Data handling</span><strong className="summary-role">No service-user database records</strong></div><div><span className="metric-label">Workflow</span><strong className="summary-role">Copy completed plans into OneTouch</strong></div></section>
    </main>
  );
}
