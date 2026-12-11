import Link from 'next/link';
import { supabaseServer } from '@/lib/supabase/server';

export default async function Dashboard() {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  const { data: me } = await sb.from('staff_profiles')
    .select('role, organisations(name)')
    .eq('user_id', user?.id ?? '')
    .eq('active', true)
    .maybeSingle();

  if (!me) return <main className="page-shell"><h1>Home unavailable</h1><p className="muted">Your staff profile could not be loaded. Please contact your organisation administrator.</p></main>;
  const canManage = ['admin', 'manager'].includes(me.role);
  const orgName = (me as any).organisations?.name ?? 'Your organisation';

  return (
    <main className="page-shell">
      <section className="welcome-row">
        <div>
          <p className="eyebrow">CAREBRIGHT · ASSESSMENT WORKSPACE</p>
          <h1>{orgName}</h1>
          <p className="muted">A focused workspace for completing and managing CareBright assessments.</p>
        </div>
        {canManage && <Link className="button" href="/clinical-suite">Open assessment</Link>}
      </section>
      {canManage ? (
        <section className="dashboard-section">
          <div className="section-heading">
            <div><h2>CareBright Service User Support Plan Assessment</h2><p className="muted">Parts 1 and 2, Wills and Preferences, Manual Handling and Patient Moving, Profile Bed and General Environmental Risk Assessments.</p></div>
          </div>
          <div className="quick-grid">
            <Link className="quick-card" href="/clinical-suite">
              <span className="quick-icon">01</span>
              <strong>Open assessment workspace</strong>
              <span>Start a new assessment or reopen a saved working assessment. Generated narratives and summaries remain editable for manager review.</span>
            </Link>
          </div>
          <section className="dashboard-section summary-strip">
            <div><span className="metric-label">Your access</span><strong className="summary-role">{me.role.replace('_', ' ')}</strong></div>
            <div><span className="metric-label">Working identifier</span><strong className="summary-role">Preferred name only</strong></div>
            <div><span className="metric-label">Workflow</span><strong className="summary-role">Transfer completed assessments into OneTouch</strong></div>
          </section>
        </section>
      ) : (
        <section className="empty-panel"><h2>Manager access required</h2><p className="muted">The assessment workspace and saved assessment files are restricted to authorised managers and administrators.</p></section>
      )}
    </main>
  );
}
