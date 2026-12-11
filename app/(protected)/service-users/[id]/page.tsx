import Link from 'next/link';
import { notFound } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase/server';
import StartAssessment from '@/components/StartAssessment';

function formatDate(value: string | null) {
  if (!value) return 'Not recorded';
  return new Date(value + (value.length === 10 ? 'T00:00:00' : '')).toLocaleDateString('en-IE', {
    day: '2-digit', month: 'short', year: 'numeric'
  });
}

function calculateAge(value: string | null) {
  if (!value) return null;
  const dob = new Date(value + 'T00:00:00');
  const today = new Date();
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

function NotCaptured({ title, description }: { title: string; description: string }) {
  return <div className="profile-placeholder"><strong>{title}</strong><p>{description}</p><span>Not yet captured in WorkForceQuarters</span></div>;
}

export default async function ServiceUser({ params }: { params: { id: string } }) {
  const sb = supabaseServer();
  const { data: su, error: serviceUserError } = await sb.from('service_users').select('*').eq('id', params.id).maybeSingle();
  if (serviceUserError || !su) notFound();

  const [assessmentsResult, assignmentsResult] = await Promise.all([
    sb.from('support_plan_assessments')
      .select('id, version, status, assessment_date, updated_at, created_at')
      .eq('service_user_id', su.id)
      .order('version', { ascending: false }),
    sb.from('service_user_assignments')
      .select('assigned_at, staff_profiles(full_name, role, active)')
      .eq('service_user_id', su.id)
  ]);

  const assessments = assessmentsResult.data ?? [];
  const assignments = assignmentsResult.data ?? [];
  const latest = assessments[0];
  const age = calculateAge(su.date_of_birth);
  const canStart = !latest || latest.status === 'approved';
  const displayName = su.preferred_name || su.full_name;
  const pronounLabel = su.pronouns === 'female' ? 'She / her' : su.pronouns === 'male' ? 'He / him' : 'They / them';

  return (
    <main className="page-shell profile-page">
      <div className="profile-breadcrumb"><Link href="/service-users">← All service users</Link><span>/</span><span>{displayName}</span></div>

      <section className="profile-hero">
        <div className="profile-avatar" aria-hidden="true">{displayName.slice(0, 1).toUpperCase()}</div>
        <div className="profile-identity">
          <p className="eyebrow">SERVICE USER PROFILE</p>
          <h1>{displayName}</h1>
          {su.preferred_name && <p className="muted">Legal name: {su.full_name}</p>}
          <div className="profile-meta"><span className={`state-pill state-${su.status}`}>{su.status.replace('_', ' ')}</span><span>{pronounLabel}</span>{age !== null && <span>{age} years old</span>}</div>
        </div>
        <div className="profile-hero-actions">
          {canStart && <StartAssessment serviceUserId={su.id} organisationId={su.organisation_id} nextVersion={(latest?.version ?? 0) + 1} />}
          <span className="profile-id">Record created {formatDate(su.created_at)}</span>
        </div>
      </section>

      <nav className="profile-tabs" aria-label="Profile sections">
        <a href="#overview">Overview</a><a href="#personal-details">Personal details</a><a href="#care-information">Care information</a><a href="#assessments">Assessments &amp; plans</a><a href="#team">Assigned staff</a>
      </nav>

      <div id="overview" className="profile-overview-grid">
        <div className="profile-main-column">
          <Section title="Personal details" description="Core identity information held for this service user.">
            <div id="personal-details" className="profile-detail-grid">
              <Detail label="Full name" value={su.full_name}/>
              <Detail label="Preferred name" value={su.preferred_name}/>
              <Detail label="Date of birth" value={su.date_of_birth ? `${formatDate(su.date_of_birth)}${age !== null ? ` (Age ${age})` : ''}` : null}/>
              <Detail label="Pronouns used in their plan" value={pronounLabel}/>
              <Detail label="Client status" value={su.status.replace('_', ' ')}/>
              <Detail label="Last updated" value={formatDate(su.updated_at?.slice(0, 10) ?? null)}/>
            </div>
          </Section>

          <Section title="Care information" description="Additional information used to coordinate safe, person-centred support.">
            <div id="care-information" className="profile-information-grid">
              <NotCaptured title="Client bio and support overview" description="A concise summary of the person's circumstances, preferences, living arrangements and support needs."/>
              <NotCaptured title="Medical conditions and risks" description="Relevant diagnoses, clinical risks, mobility information and validated assessment scores."/>
              <NotCaptured title="Duties and care instructions" description="Visit-by-visit tasks, consent, preferences and guidance for staff."/>
              <NotCaptured title="Contacts and next of kin" description="Emergency contacts, relationship, contact details and GP information."/>
              <NotCaptured title="Address and contact details" description="Home address, area, county, telephone and email."/>
              <NotCaptured title="Referral and funding details" description="Referral reason, first contact date, funder and coordinator or zone."/>
            </div>
          </Section>

          <Section title="Assessments and support plans" description="Version-controlled assessments with submission and manager-approval status.">
            <div id="assessments" className="profile-assessment-summary">
              <div><strong>{assessments.length}</strong><span>Total versions</span></div>
              <div><strong>{assessments.filter(a => a.status === 'draft').length}</strong><span>Drafts</span></div>
              <div><strong>{assessments.filter(a => a.status === 'submitted').length}</strong><span>Awaiting approval</span></div>
              <div><strong>{assessments.filter(a => a.status === 'approved').length}</strong><span>Approved</span></div>
            </div>
            {assessments.length ? <div className="profile-assessment-list">{assessments.map((a) => (
              <div className="profile-assessment-row" key={a.id}>
                <div><strong>Support plan · Version {a.version}</strong><span>Last updated {formatDate(a.updated_at?.slice(0, 10) ?? null)}{a.assessment_date ? ` · Assessment date ${formatDate(a.assessment_date)}` : ''}</span></div>
                <span className={`state-pill state-${a.status}`}>{a.status}</span>
                <Link href={`/assessments/${a.id}`}>Open plan →</Link>
              </div>
            ))}</div> : <div className="empty-panel"><strong>No assessments started</strong><p className="muted">Start the first assessment to build this person's support plan and assessment history.</p></div>}
          </Section>
        </div>

        <aside className="profile-side-column">
          <Section title="Profile at a glance">
            <div className="profile-side-stats">
              <div><span>Current status</span><strong className="capitalize">{su.status.replace('_', ' ')}</strong></div>
              <div><span>Assessment versions</span><strong>{assessments.length}</strong></div>
              <div><span>Assigned staff</span><strong>{assignments.length}</strong></div>
              <div><span>Latest assessment</span><strong>{latest ? `v${latest.version} · ${latest.status}` : 'Not started'}</strong></div>
            </div>
          </Section>
          <Section title="Assigned staff" description="People currently linked to this service-user record.">
            <div id="team" className="profile-assigned-list">
              {assignments.length ? assignments.map((assignment: any, index: number) => {
                const staff = Array.isArray(assignment.staff_profiles) ? assignment.staff_profiles[0] : assignment.staff_profiles;
                return <div className="profile-assigned-person" key={index}><span className="avatar">{(staff?.full_name || 'S').slice(0, 1).toUpperCase()}</span><div><strong>{staff?.full_name || 'Staff member'}</strong><span>{staff?.role?.replace('_', ' ') || 'Staff'}</span></div><span className={staff?.active ? 'staff-active-dot' : 'staff-inactive-dot'} title={staff?.active ? 'Active' : 'Inactive'}/></div>;
              }) : <p className="muted profile-small-empty">No staff members assigned yet.</p>}
            </div>
          </Section>
          <Section title="Recent visits">
            <NotCaptured title="Visit history" description="Visit records, completed tasks and visit notes will appear here when scheduling and visit recording are added."/>
          </Section>
          <Section title="Administrative notes">
            <NotCaptured title="No notes available" description="Manager comments and service-user status history are not yet part of the current data model."/>
          </Section>
        </aside>
      </div>
    </main>
  );
}
