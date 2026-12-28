import { useState } from 'react'
import { api, toQuery } from '../api/client.js'
import { useFetch } from '../hooks/useFetch.js'
import { formatDate } from '../utils/format.js'
import { Alert, ConfirmDialog, Empty, Pagination, Spinner } from './ui.jsx'

// Job management for recruiters (own postings) and admins (all postings).
export default function JobTable({ admin = false, onChange }) {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [target, setTarget] = useState(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)
  const path = admin
    ? `/jobs/${toQuery({ all: 'true', search, page })}`
    : `/jobs/mine/${toQuery({ search, page })}`
  const { data, error, loading, reload } = useFetch(path)

  const run = async (action, success) => {
    setBusy(true)
    setMessage(null)
    try {
      await action()
      setMessage({ type: 'success', text: success })
      if (data.results.length === 1 && page > 1 && success === 'Job deleted.') setPage(page - 1)
      else reload()
      onChange?.()
    } catch (err) {
      setMessage({ type: 'error', text: err.message })
    } finally {
      setBusy(false)
      setTarget(null)
    }
  }

  const toggle = (job) => run(
    () => api(`/jobs/${job.id}/`, { method: 'PATCH', body: { is_active: !job.is_active } }),
    job.is_active ? 'Job closed to new applications.' : 'Job reopened.',
  )

  return (
    <section>
      <div className="toolbar">
        <input aria-label="Search jobs" placeholder="Search jobs" value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1) }} />
        {!admin && <a className="btn" href="#/recruiter/jobs/new">+ Post a job</a>}
      </div>
      <Alert type={message?.type}>{message?.text}</Alert>
      <Alert>{error?.message}</Alert>
      {loading && !data && <Spinner />}
      {data?.results.length === 0 && <Empty title="No job postings found" />}
      {data?.results.length > 0 && (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr><th>Job</th><th>Posted</th><th>Applicants</th><th>State</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {data.results.map((job) => (
                <tr key={job.id}>
                  <td data-label="Job">
                    <a href={`#/jobs/${job.id}`}><strong>{job.title}</strong></a>
                    <div className="muted">{job.company} · {job.location}</div>
                  </td>
                  <td data-label="Posted">{formatDate(job.created_at)}</td>
                  <td data-label="Applicants">
                    <a href={`#/dashboard?tab=applications&job=${job.id}`}>
                      {job.applications_count} view
                    </a>
                  </td>
                  <td data-label="State">
                    <span className={`badge ${job.is_active ? 'badge-offered' : 'badge-withdrawn'}`}>
                      {job.is_active ? 'Open' : 'Closed'}
                    </span>
                  </td>
                  <td data-label="Actions">
                    <div className="actions">
                      <a className="btn btn-ghost btn-sm" href={`#/recruiter/jobs/${job.id}/edit`}>Edit</a>
                      <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => toggle(job)}>
                        {job.is_active ? 'Close' : 'Reopen'}
                      </button>
                      <button className="btn btn-danger-ghost btn-sm" onClick={() => setTarget(job)}>
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} count={data?.count} onChange={setPage} />
      {target && (
        <ConfirmDialog title="Delete job posting?"
          message={`“${target.title}” and all of its applications will be permanently deleted.`}
          confirmLabel="Delete" busy={busy} onCancel={() => setTarget(null)}
          onConfirm={() => run(
            () => api(`/jobs/${target.id}/`, { method: 'DELETE' }), 'Job deleted.')} />
      )}
    </section>
  )
}
