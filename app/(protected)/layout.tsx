import Link from 'next/link';
import { supabaseServer } from '@/lib/supabase/server';
import SignOut from '@/components/SignOut';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  const { data: me } = user
    ? await sb.from('staff_profiles').select('full_name, role, organisations(name)').eq('user_id', user.id).eq('active', true).maybeSingle()
    : { data: null };
  const orgName = (me as any)?.organisations?.name ?? 'WorkForceQuarters';
  const canManage = me && ['admin', 'manager'].includes(me.role);

  return (
    <>
      <header className="topbar">
        <Link href="/dashboard" className="brand"><span className="brand-mark">WQ</span><span>CareBrightWorkForce<small>{orgName}</small></span></Link>
        <div className="topbar-user"><span>{me?.full_name ?? user?.email}<small>{me?.role?.replace('_', ' ') ?? 'Staff account'}</small></span><SignOut /></div>
      </header>
      {me ? (
        <div className="app-frame">
          <aside className="sidebar" aria-label="Main navigation">
            <p className="nav-heading">WORKSPACE</p>
            <Link href="/dashboard" className="nav-link"><span>⌂</span> Home <small>Overview</small></Link>
            {canManage && <Link href="/clinical-suite" className="nav-link"><span>✚</span> Clinical Suite</Link>}
            <p className="nav-heading nav-heading-spaced">CARE MANAGEMENT</p>
            <span className="nav-link nav-disabled"><span>▦</span> Weekly Schedule &amp; KPI <small>Planned</small></span>
            <span className="nav-link nav-disabled"><span>▤</span> Monthly Report <small>Planned</small></span>
            <span className="nav-link nav-disabled"><span>♧</span> Staff management <small>Planned</small></span>
            <p className="nav-heading nav-heading-spaced">ADMINISTRATION</p>
            <span className="nav-link nav-disabled"><span>⚙</span> Organisation settings <small>Planned</small></span>
            <div className="sidebar-footer"><strong>{orgName}</strong><span>Browser-based management workspace</span></div>
          </aside>
          <div className="main-content">{children}</div>
        </div>
      ) : <main className="page-shell"><h1>Your account is not linked to an organisation yet</h1><p>Ask your administrator to add <strong>{user?.email}</strong> as a staff member.</p></main>}
    </>
  );
}
