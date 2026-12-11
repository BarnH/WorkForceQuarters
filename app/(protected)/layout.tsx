import Link from 'next/link';
import { supabaseServer } from '@/lib/supabase/server';
import SignOut from '@/components/SignOut';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  const { data: me } = user
    ? await sb.from('staff_profiles').select('full_name, role, organisations(name)').eq('user_id', user.id).maybeSingle()
    : { data: null };
  const orgName = (me as any)?.organisations?.name ?? 'WorkForceQuarters';

  return (
    <>
      <header className="topbar">
        <Link href="/dashboard" className="brand"><span className="brand-mark">WQ</span><span>WorkForceQuarters<small>{orgName}</small></span></Link>
        <div className="topbar-user"><span>{me?.full_name ?? user?.email}<small>{me?.role?.replace('_', ' ') ?? 'Staff account'}</small></span><SignOut /></div>
      </header>
      {me ? (
        <div className="app-frame">
          <aside className="sidebar" aria-label="Main navigation">
            <p className="nav-heading">WORKSPACE</p>
            <Link href="/dashboard" className="nav-link"><span>⌂</span> Main dashboard</Link>
            <Link href="/service-users" className="nav-link"><span>◎</span> Service users</Link>
            <p className="nav-heading nav-heading-spaced">CARE MANAGEMENT</p>
            <Link href="/clinical/policies" className="nav-link"><span>▤</span> Policies &amp; procedures</Link>
            <span className="nav-link nav-disabled"><span>▦</span> Assessment calendar <small>Planned</small></span>
            <span className="nav-link nav-disabled"><span>▤</span> Reports <small>Planned</small></span>
            <span className="nav-link nav-disabled"><span>♧</span> Staff management <small>Planned</small></span>
            <p className="nav-heading nav-heading-spaced">ADMINISTRATION</p>
            <span className="nav-link nav-disabled"><span>⚙</span> Organisation settings <small>Planned</small></span>
            <div className="sidebar-footer"><strong>{orgName}</strong><span>Care management workspace</span></div>
          </aside>
          <div className="main-content">{children}</div>
        </div>
      ) : <main className="page-shell"><h1>Your account is not linked to an organisation yet</h1><p>Ask your administrator to add <strong>{user?.email}</strong> as a staff member.</p></main>}
    </>
  );
}
