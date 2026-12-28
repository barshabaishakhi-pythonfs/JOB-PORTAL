import { useState } from 'react'
import { api } from '../api/client.js'
import { Alert, Field, Select, Spinner } from '../components/ui.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useFetch } from '../hooks/useFetch.js'
import { navigate } from '../hooks/useRoute.js'
import { JOB_TYPES, LEVELS, WORK_MODES } from '../utils/format.js'
import { validateJob } from '../utils/validation.js'

function Form({ job, company }) {
  const [form, setForm] = useState({
    title: job?.title ?? '',
    company: job?.company ?? company ?? '',
    location: job?.location ?? '',
    job_type: job?.job_type ?? 'full_time',
    work_mode: job?.work_mode ?? 'onsite',
    experience_level: job?.experience_level ?? 'entry',
    salary_min: job?.salary_min ?? '',
    salary_max: job?.salary_max ?? '',
    skills: job?.skills ?? '',
    description: job?.description ?? '',
    is_active: job?.is_active ?? true,
  })
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (e) => {
    const { name, type, checked, value } = e.target
    setForm({ ...form, [name]: type === 'checkbox' ? checked : value })
  }
  const input = (name, props) => <input name={name} value={form[name]} onChange={set} {...props} />
  const select = (name, options) => (
    <Select name={name} options={options} value={form[name]} onChange={set} />
  )

  const submit = async (event) => {
    event.preventDefault()
    const found = validateJob(form)
    setErrors(found)
    setMessage(Object.keys(found).length ? 'Please correct the highlighted fields.' : '')
    if (Object.keys(found).length) return
    const body = {
      ...form,
      salary_min: form.salary_min === '' ? null : Number(form.salary_min),
      salary_max: form.salary_max === '' ? null : Number(form.salary_max),
    }
    setBusy(true)
    try {
      await api(job ? `/jobs/${job.id}/` : '/jobs/', { method: job ? 'PATCH' : 'POST', body })
      navigate('/dashboard?tab=jobs')
    } catch (err) {
      setErrors(err.fields || {})
      setMessage(err.message)
      setBusy(false)
    }
  }

  return (
    <form className="card form-card" onSubmit={submit} noValidate>
      <h1>{job ? 'Edit job' : 'Post a new job'}</h1>
      <Alert>{message}</Alert>
      <Field label="Job title" error={errors.title}>{input('title', { maxLength: 150 })}</Field>
      <div className="row">
        <Field label="Company" error={errors.company}>{input('company', { maxLength: 120 })}</Field>
        <Field label="Location" error={errors.location}>{input('location', { maxLength: 120 })}</Field>
      </div>
      <div className="row">
        <Field label="Job type">{select('job_type', JOB_TYPES)}</Field>
        <Field label="Work mode">{select('work_mode', WORK_MODES)}</Field>
        <Field label="Experience">{select('experience_level', LEVELS)}</Field>
      </div>
      <div className="row">
        <Field label="Minimum salary (₹ a year)" error={errors.salary_min}>
          {input('salary_min', { type: 'number', min: 0, step: 1 })}
        </Field>
        <Field label="Maximum salary (₹ a year)" error={errors.salary_max}>
          {input('salary_max', { type: 'number', min: 0, step: 1 })}
        </Field>
      </div>
      <Field label="Skills" hint="Separate with commas" error={errors.skills}>
        {input('skills', { maxLength: 300 })}
      </Field>
      <Field label="Description" error={errors.description}>
        <textarea name="description" rows="9" maxLength="5000" value={form.description} onChange={set} />
      </Field>
      <label className="check">
        <input type="checkbox" name="is_active" checked={form.is_active} onChange={set} />
        Accepting applications
      </label>
      <div className="actions end">
        <a className="btn btn-ghost" href="#/dashboard?tab=jobs">Cancel</a>
        <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save job'}</button>
      </div>
    </form>
  )
}

function EditForm({ id }) {
  const { user } = useAuth()
  const { data, error, loading } = useFetch(`/jobs/${id}/`)
  if (error) return <Alert>{error.message}</Alert>
  if (loading || !data) return <Spinner />
  if (user.role !== 'admin' && data.recruiter_id !== user.id) {
    return <Alert>You can only edit your own job postings.</Alert>
  }
  return <Form job={data} />
}

export default function JobForm({ id }) {
  const { user } = useAuth()
  return id ? <EditForm id={id} /> : <Form company={user.company_name} />
}
