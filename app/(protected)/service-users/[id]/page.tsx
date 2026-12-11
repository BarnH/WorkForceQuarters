import Link from 'next/link';
import { notFound } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase/server';
import StartAssessment from '@/components/StartAssessment';

function formatDate(value: string | null) {
  if (!value) return 'Not recorded';
  return new Date(value + (value.length === 10 ? 'T00:00:00' : '')).toLocaleDateString('en-IE', { day: '2-digit', month: 'short', year: 'numeric' });
}
function calculateAge(value: string | null) {
  if (!value) return null;
  const dob = new Date(value + 'T00:00:00'); const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  if (today.getMonth() < dob.getMonth() || (today.getMonth() === dob.getMonth() && today.getDate() < dob.getDate())) age--;
  return age;
}
function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return <section className="profile-section"><div className="profile-section-heading"><div><h2>{title}</h2>{description && <p className="muted">{description}</p>}</div></div>{children}</section>;
}
function Detail({ label, value }: { label: string; value: string | number | null | undefined }) {
  return <div className="profile-detail"><span>{label}</span><strong>{value || 'Not recorded'}</strong></div>;
}
function Empty({ children }: { children: string }) { return <p className="muted profile-small-empty">{children}</p>; }

export default async function ServiceUser({ params }: { params: { id: string } }) {
  const sb = supabaseServer();
  const { data: su, error } = await sb.from('service_users').select('*').eq('id', params.id).maybeSingle();
  if (error || !su) notFound();

  const [assessmentsResult, assignmentsResult, contactsResult, conditionsResult, instructionsResult, notesResult, tagsResult] = await Promise.all([
    sb.from('support_plan_assessments').select('id, version, status, assessment_date, updated_at, created_at').eq('service_user_id', su.id).order('version', { ascending: false }),
    sb.from('service_user_assignments').select('assigned_at, staff_profiles(full_name, role, active)').eq('service_user_id', su.id),
    sb.from('service_user_contacts').select('*').eq('service_user_id', su.id).order('is_primary', { ascending: false }),
    sb.from('service_user_medical_conditions').select('*').eq('service_user_id', su.id).order('created_at'),
    sb.from('service_user_care_instructions').select('*').eq('service_user_id', su.id).eq('active', true).order('created_at'),
    sb.from('service_user_notes').select('*').eq('service_user_id', su.id).order('created_at', { ascending: false }),
    sb.from('service_user_tags').select('*').eq('service_user_id', su.id).order('tag')
  ]);
  const assessments = assessmentsResult.data ?? [], assignments = assignmentsResult.data ?? [];
  const contacts = contactsResult.data ?? [], conditions = conditionsResult.data ?? [];
  const instructions = instructionsResult.data ?? [], notes = notesResult.data ?? [], tags = tagsResult.data ?? [];
  const latest = assessments[0], age = calculateAge(su.date_of_birth);
  const displayName = su.preferred_name || su.full_name;
  const pronouns = su.pronouns === 'female' ? 'She / her' : su.pronouns === 'male' ? 'He / him' : 'They / them';
  const address = [su.address_line_1, su.address_line_2, su.town, su.county, su.eircode].filter(Boolean).join(', ');
  const canStart = !latest || latest.status === 'approved';

  return <main className="page-shell profile-page">
    <div className="profile-breadcrumb"><Link href="/service-users">← All service users</Link><span>/</span><span>{displayName}</span></div>
    <section className="profile-hero">
      <div className="profile-avatar" aria-hidden="true">{displayName.slice(0, 1).toUpperCase()}</div>
      <div className="profile-identity"><p className="eyebrow">SERVICE USER PROFILE</p><h1>{displayName}</h1>
        {su.preferred_name && <p className="muted">Legal name: {su.full_name}</p>}
        <div className="profile-meta"><span className={`state-pill state-${su.status}`}>{su.status.replace('_', ' ')}</span><span>{pronouns}</span>{age !== null && <span>{age} years old</span>}{su.client_reference && <span>Ref: {su.client_reference}</span>}</div>
        {tags.length > 0 && <div className="profile-tags">{tags.map(t => <span key={t.id}>{t.tag}</span>)}</div>}
      </div>
      <div className="profile-hero-actions">{canStart && <StartAssessment serviceUserId={su.id} organisationId={su.organisation_id} nextVersion={(latest?.version ?? 0) + 1}/>}<span className="profile-id">Created {formatDate(su.created_at)}</span></div>
    </section>

    <nav className="profile-tabs" aria-label="Profile sections">
      <a href="#personal-details">Personal details</a><a href="#care-information">Care information</a><a href="#contacts">Contacts</a><a href="#duties">Duties / care</a><a href="#assessments">Assessments &amp; plans</a><a href="#team">Assigned staff</a><a href="#admin-notes">Admin notes</a>
    </nav>

    <div className="profile-overview-grid">
      <div className="profile-main-column">
        <Section title="Personal details" description="Identity, demographics and contact information.">
          <div id="personal-details" className="profile-detail-grid">
            <Detail label="Full legal name" value={su.full_name}/><Detail label="Name they like to be called" value={su.preferred_name}/>
            <Detail label="Client reference" value={su.client_reference}/><Detail label="Gender" value={su.gender}/>
            <Detail label="Date of birth" value={su.date_of_birth ? `${formatDate(su.date_of_birth)}${age !== null ? ` (Age ${age})` : ''}` : null}/>
            <Detail label="Marital status" value={su.marital_status}/><Detail label="Pronouns" value={pronouns}/>
            <Detail label="Job type" value={su.job_type}/><Detail label="Client status" value={su.status.replace('_', ' ')}/>
            <Detail label="Area" value={su.area}/><Detail label="Work group" value={su.work_group}/><Detail label="Branch" value={su.branch}/>
            <Detail label="Address" value={address}/><Detail label="Home phone" value={su.home_phone}/><Detail label="Mobile phone" value={su.mobile_phone}/><Detail label="Email" value={su.email}/>
            <Detail label="Call priority" value={su.call_priority}/><Detail label="Risk flags" value={(su.risk_flags ?? []).join(', ')}/>
          </div>
        </Section>

        <Section title="Client bio" description="Person-centred overview of the person's circumstances, preferences and support needs.">
          {su.client_bio ? <p className="profile-prose">{su.client_bio}</p> : <Empty>No client biography has been recorded.</Empty>}
        </Section>

        <Section title="Medical conditions and risk information" description="Recorded diagnoses and additional clinical context.">
          {conditions.length ? <div className="profile-record-list">{conditions.map(c => <article key={c.id}><strong>{c.condition_name}</strong>{c.details && <p>{c.details}</p>}<span>Recorded {formatDate(c.created_at)}</span></article>)}</div> : <Empty>No medical conditions have been recorded.</Empty>}
        </Section>

        <Section title="Duties and care instructions" description="Active instructions intended to guide staff in delivering agreed support.">
          <div id="duties" className="profile-detail-grid"><Detail label="Care comments" value={su.duties_care_comments}/></div>
          {instructions.length ? <div className="profile-record-list">{instructions.map(i => <article key={i.id}><div className="profile-record-heading"><strong>{i.visit_type.replace('_', ' ')}</strong><span className="state-pill state-active">Active</span></div><p className="profile-prose">{i.instructions}</p><span>Effective {formatDate(i.effective_from)} – {formatDate(i.effective_to)}</span></article>)}</div> : <Empty>No separate care instructions have been recorded.</Empty>}
        </Section>

        <Section title="Referral and funding" description="Referral pathway and administrative funding information.">
          <div className="profile-detail-grid"><Detail label="Referral reason" value={su.referral_reason}/><Detail label="First contact date" value={formatDate(su.first_contact_date)}/><Detail label="Coordinator / zone" value={su.coordinator_zone}/><Detail label="Funder" value={su.funder}/><Detail label="Invoicee" value={su.invoicee}/></div>
        </Section>

        <Section title="Assessments and support plans" description="Version-controlled records and manager approval status.">
          <div id="assessments" className="profile-assessment-summary">
            <div><strong>{assessments.length}</strong><span>Total versions</span></div><div><strong>{assessments.filter(a => a.status === 'draft').length}</strong><span>Drafts</span></div><div><strong>{assessments.filter(a => a.status === 'submitted').length}</strong><span>Awaiting approval</span></div><div><strong>{assessments.filter(a => a.status === 'approved').length}</strong><span>Approved</span></div>
          </div>
          {assessments.length ? <div className="profile-assessment-list">{assessments.map(a => <div className="profile-assessment-row" key={a.id}><div><strong>Support plan · Version {a.version}</strong><span>Updated {formatDate(a.updated_at?.slice(0, 10) ?? null)}{a.assessment_date ? ` · Assessment date ${formatDate(a.assessment_date)}` : ''}</span></div><span className={`state-pill state-${a.status}`}>{a.status}</span><div className="profile-assessment-links"><Link href={`/assessments/${a.id}`}>Open HSP →</Link><Link href={`/assessments/${a.id}/clinical`}>Clinical Suite →</Link></div></div>)}</div> : <div className="empty-panel"><strong>No assessments started</strong><p className="muted">Start the first assessment to build this person's support plan and assessment history.</p></div>}
        </Section>
      </div>

      <aside className="profile-side-column">
        <Section title="Profile at a glance"><div className="profile-side-stats"><div><span>Current status</span><strong className="capitalize">{su.status.replace('_', ' ')}</strong></div><div><span>Assessment versions</span><strong>{assessments.length}</strong></div><div><span>Assigned staff</span><strong>{assignments.length}</strong></div><div><span>Latest assessment</span><strong>{latest ? `v${latest.version} · ${latest.status}` : 'Not started'}</strong></div></div></Section>
        <Section title="Contacts" description="Next of kin, emergency contacts and GP.">
          <div id="contacts">{contacts.length ? <div className="profile-record-list">{contacts.map(c => <article key={c.id}><div className="profile-record-heading"><strong>{c.full_name}</strong><span className="profile-contact-type">{c.contact_type.replace('_', ' ')}</span></div><p>{[c.relationship,c.phone,c.email].filter(Boolean).join(' · ') || 'No further contact details'}</p>{c.address && <p>{c.address}</p>}{c.is_primary && <span>Primary contact</span>}</article>)}</div> : <Empty>No contacts have been recorded.</Empty>}</div>
        </Section>
        <Section title="Assigned staff" description="Staff linked to this service-user record.">
          <div id="team" className="profile-assigned-list">{assignments.length ? assignments.map((a: any, index: number) => { const staff = Array.isArray(a.staff_profiles) ? a.staff_profiles[0] : a.staff_profiles; return <div className="profile-assigned-person" key={index}><span className="avatar">{(staff?.full_name || 'S').slice(0,1).toUpperCase()}</span><div><strong>{staff?.full_name || 'Staff member'}</strong><span>{staff?.role?.replace('_',' ') || 'Staff'}</span></div><span className={staff?.active ? 'staff-active-dot' : 'staff-inactive-dot'} title={staff?.active ? 'Active' : 'Inactive'}/></div>; }) : <Empty>No staff members assigned yet.</Empty>}</div>
        </Section>
        <Section title="Administrative comments" description="Supervisor comments and service-user status notes.">
          <div id="admin-notes"><Detail label="Supervisor comments" value={su.supervisors_comments}/><Detail label="Client status notes" value={su.client_status_notes}/></div>
          {notes.length ? <div className="profile-record-list">{notes.map(n => <article key={n.id}><div className="profile-record-heading"><strong>{n.note_type.replace('_',' ')}</strong><span>{formatDate(n.created_at?.slice(0,10))}</span></div><p>{n.content}</p></article>)}</div> : <Empty>No dated administrative notes have been recorded.</Empty>}
        </Section>
        <Section title="Recent visits"><Empty>Visit history will appear here when visit scheduling and visit recording are implemented.</Empty></Section>
      </aside>
    </div>
  </main>;
}
