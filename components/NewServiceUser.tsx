'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase/client';

export default function NewServiceUser({ organisationId }: { organisationId: string }) {
  const router = useRouter();
  const [f, setF] = useState({ full_name: '', preferred_name: '', pronouns: 'unspecified', date_of_birth: '' });
  const [err, setErr] = useState('');
  async function save(e: React.FormEvent) {
    e.preventDefault(); setErr('');
    const { data, error } = await supabaseBrowser().from('service_users')
      .insert({ ...f, organisation_id: organisationId, date_of_birth: f.date_of_birth || null, preferred_name: f.preferred_name || null }).select('id').single();
    if (error) return setErr(error.message);
    router.push(`/service-users/${data.id}`);
  }
  return (
    <form onSubmit={save}>
      <h2>Add a service user</h2>
      <div className="field"><label htmlFor="fn">Full name</label><input id="fn" type="text" required value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></div>
      <div className="field"><label htmlFor="pn">Name they like to be called</label><input id="pn" type="text" value={f.preferred_name} onChange={(e) => setF({ ...f, preferred_name: e.target.value })} /></div>
      <div className="field"><label htmlFor="pr">Pronouns used in their plan</label>
        <select id="pr" value={f.pronouns} onChange={(e) => setF({ ...f, pronouns: e.target.value })}>
          <option value="female">She / her</option><option value="male">He / him</option><option value="unspecified">They / them</option>
        </select></div>
      <div className="field"><label htmlFor="db">Date of birth</label><input id="db" type="date" value={f.date_of_birth} onChange={(e) => setF({ ...f, date_of_birth: e.target.value })} /></div>
      {err && <p className="error" role="alert">{err}</p>}
      <button type="submit">Add service user</button>
    </form>
  );
}
