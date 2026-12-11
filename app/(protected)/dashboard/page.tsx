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

  if (!me) return <main className="page-shell"><h1>Home unavailable</h1><p className="muted">Your staff profile could not be loaded. Please contact your organisation administrator.</p></main>;
  const canManage = ['admin', 'manager'].includes(me.role);
  const orgName = (me as any).organisations?.name ?? 'Your organisation';
  const [staff, saved] = canManage ? await Promise.all([
    sb.from('staff_profiles').select('user_id', { count: 'exact', head: true }).eq('organisation_id', me.organisation_id).eq('active', true),
    sb.storage.from('manager-assessments').list(me.organisation_id, { limit: 100, sortBy: { column: 'updated_at', order: 'desc' } }),
  ]) : [{ count: null, error: null }, { data: [], error: null }];
  const savedCount = (saved.data ?? []).filter((item: any) => item.name?.endsWith('.json')).length;

  return (
    <main className="page-shell">
      <section className="welcome-row">
        <div><p className="eyebrow">HOME · OVERVIEW</p><h1>{orgName}</h1><p className="muted">CareBright workforce and management workspace.</p></div>
        {canManage && <Link className="button" href="/clinical-suite">Open Clinical Suite</Link>}
      </section>
      {canManage ? <>
        <section className="metrics-grid" aria-label="Workspace overview">
          <div className="metric-card"><span className="metric-label">Active staff</span><strong className="metric-value">{staff.count ?? 0}</strong><span className="metric-detail">Staff profiles in this organisation</span></div>
          <div className="metric-card"><span className="metric-label">Saved assessments</span><strong className="metric-value">{savedCount}</strong><span className="metric-detail">Private manager workspace files</span></div>
        </section>
        <section className="dashboard-section">
          <div className="section-heading"><div><h2>Clinical Suite</h2><p className="muted">Support plan assessments, clinical scoring, care plans, goals, policies and risk assessments.</p></div></div>
          <div className="quick-grid">
            <Link className="quick-card" href="/clinical-suite"><span className="quick-icon">01</span><strong>Service User Support Plan Assessment</strong><span>Parts 1 and 2, personalised goals and Wills and Preferences.</span></Link>
            <Link className="quick-card" href="/clinical-suite"><span className="quick-icon">02</span><strong>Manual Handling &amp; Risk Assessments</strong><span>Morse, Waterlow, Barthel, moving and handling, profile bed and environmental risk.</span></Link>
            <Link className="quick-card" href="/clinical-suite"><span className="quick-icon">03</span><strong>Care Plans &amp; Policies</strong><span>Clinical notes, call plans, person-centred goals and policy references.</span></Link>
          </div>
        </section>
        {saved.error && <p className="error">Saved assessment count could not be retrieved. Open the Clinical Suite to check storage access.</p>}
        <section className="dashboard-section summary-strip"><div><span className="metric-label">Your access</span><strong className="summary-role">{me.role.replace('_', ' ')}</strong></div><div><span className="metric-label">Data handling</span><strong className="summary-role">No service-user database profiles</strong></div><div><span className="metric-label">Workflow</span><strong className="summary-role">Transfer completed plans into OneTouch</strong></div></section>
      </> : <section className="empty-panel"><h2>Staff workspace</h2><p className="muted">The Clinical Suite and manager assessment files are restricted to authorised managers and administrators.</p></section>}
      <section className="dashboard-section"><h2>Care Management</h2><div className="quick-grid"><div className="quick-card unavailable"><span className="quick-icon">Planned</span><strong>Weekly Schedule &amp; KPI</strong><span>Plan the week and track month-to-date goals.</span></div><div className="quick-card unavailable"><span className="quick-icon">Planned</span><strong>Monthly Report</strong><span>Log events and build the Requirement × Area report.</span></div><div className="quick-card unavailable"><span className="quick-icon">Planned</span><strong>Staff management</strong><span>Organisation staff administration.</span></div></div></section>
    </main>
  );
}
