import { useState } from 'react'
import { api } from '../api/client.js'
import { Alert, Field, Spinner } from '../components/ui.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useFetch } from '../hooks/useFetch.js'
import { formatDate, formatSalary, splitSkills } from '../utils/format.js'
import { validateResume } from '../utils/validation.js'

function ApplyForm({ jobId, onApplied }) {
  const [file, setFile] = useState(null)
  const [coverLetter, setCoverLetter] = useState('')
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setMessage('')
    const problem = validateResume(file)
    setErrors(problem ? { resume: problem } : {})
    if (problem) return
    const body = new FormData()
    body.append('resume', file)
    body.append('cover_letter', coverLetter)
    setBusy(true)
    try {
      await api(`/jobs/${jobId}/apply/`, { method: 'POST', body })
      onApplied()
    } catch (err) {
      setErrors(err.fields || {})
      setMessage(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <h3>Apply for this job</h3>
      <Alert>{message}</Alert>
      <Field label="Resume (PDF, up to 5 MB)" error={errors.resume}>
        <input type="file" accept="application/pdf,.pdf"
          onChange={(e) => setFile(e.target.files[0] || null)} />
      </Field>
      <Field label="Cover letter (optional)" error={errors.cover_letter}>
        <textarea rows="5" maxLength="3000" value={coverLetter}
          onChange={(e) => setCoverLetter(e.target.value)} />
      </Field>
      <button className="btn btn-block" disabled={busy}>
        {busy ? 'Submitting…' : 'Submit application'}
      </button>
    </form>
  )
}

export default function JobDetail({ id }) {
  const { user } = useAuth()
  const { data: job, error, loading, reload } = useFetch(`/jobs/${id}/`)
  const [submitted, setSubmitted] = useState(false)

  if (loading && !job) return <Spinner />
  if (error) return <Alert>{error.status === 404 ? 'This job is not available.' : error.message}</Alert>

  const owns = user && (user.role === 'admin' || user.id === job.recruiter_id)
  let panel
  if (submitted || job.has_applied) {
    panel = (
      <>
        <Alert type="success">
          {submitted ? 'Application submitted.' : 'You have applied for this job.'}
        </Alert>
        <a className="btn btn-block" href="#/dashboard?tab=applications">Track your application</a>
      </>
    )
  } else if (owns) {
    panel = (
      <>
        <p>{job.applications_count} applicant(s)</p>
        <a className="btn btn-block" href={`#/recruiter/jobs/${job.id}/edit`}>Edit job</a>
        <a className="btn btn-ghost btn-block" href={`#/dashboard?tab=applications&job=${job.id}`}>
          View applicants
        </a>
      </>
    )
  } else if (!job.is_active) {
    panel = <p>This job is closed to new applications.</p>
  } else if (!user) {
    panel = (
      <>
        <p>Log in as a job seeker to apply.</p>
        <a className="btn btn-block" href={`#/login?next=/jobs/${job.id}`}>Log in to apply</a>
      </>
    )
  } else if (user.role === 'seeker') {
    panel = <ApplyForm jobId={job.id} onApplied={() => { setSubmitted(true); reload() }} />
  } else {
    panel = <p>Only job seeker accounts can apply.</p>
  }

  return (
    <div className="detail">
      <article className="card">
        <p><a href="#/">← All jobs</a></p>
        <h1>{job.title}</h1>
        <p className="muted">{job.company} · {job.location} · Posted {formatDate(job.created_at)}</p>
        <div className="tags">
          <span className="tag tag-accent">{job.job_type_label}</span>
          <span className="tag">{job.work_mode_label}</span>
          <span className="tag">{job.experience_level_label}</span>
          {!job.is_active && <span className="tag">Closed</span>}
        </div>
        <p className="salary">{formatSalary(job.salary_min, job.salary_max)}</p>
        <h3>About the role</h3>
        <p className="prewrap">{job.description}</p>
        {job.skills && (
          <>
            <h3>Skills</h3>
            <div className="tags">
              {splitSkills(job.skills).map((skill) => <span className="tag" key={skill}>{skill}</span>)}
            </div>
          </>
        )}
      </article>
      <aside className="card">{panel}</aside>
    </div>
  )
}
