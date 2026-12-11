import Link from 'next/link';
import { supabaseServer } from '@/lib/supabase/server';
import SignOut from '@/components/SignOut';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const sb = supabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  const { data: me } = user
    ? await sb.from('staff_profiles').select('full_name, role, organisations(name)').eq('user_id', user.id).maybeSingle()
    : { data: null };

  return (
    <>
      <header className="topbar">
        <Link href="/service-users" className="brand">WorkForceQuarters</Link>
        <span className="status">{me ? `${me.full_name}, ${(me as any).organisations?.name ?? ''}` : user?.email} <SignOut /></span>
      </header>
      {me ? children : (
        <main className="wrap">
          <h1>Your account is not linked to an organisation yet</h1>
          <p>Ask your administrator to add <strong>{user?.email}</strong> as a staff member. You will see your service users once that is done.</p>
        </main>
      )}
    </>
  );
}
