export default function ClinicalPoliciesPage() {
  return (
    <main className="page-shell">
      <p className="eyebrow">CARE MANAGEMENT</p>
      <h1>Policies &amp; Procedures</h1>
      <p className="muted">Search CareBright policy statements, procedures, references and section citations.</p>
      <iframe title="CareBright searchable policy library" src="/clinical/policies.html" style={{ width: '100%', height: 'calc(100vh - 190px)', minHeight: 900, border: '1px solid #cbd5df', borderRadius: 10, background: '#fff' }} />
    </main>
  );
}
