import { useState } from 'react'
import { api, downloadFile, toQuery } from '../api/client.js'
import { useFetch } from '../hooks/useFetch.js'
import { formatDate, STATUSES } from '../utils/format.js'
import { Alert, ConfirmDialog, Empty, Pagination, Select, Spinner, StatusBadge, Timeline } from './ui.jsx'

const FINAL = ['withdrawn', 'rejected', 'offered']

// One list for all three roles; the API decides which applications are returned.
export default function ApplicationList({ role, jobId, onChange }) {
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [message, setMessage] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [busy, setBusy] = useState(false)
  const { data, error, loading, reload } = useFetch(
    `/applications/${toQuery({ status, search, job: jobId, page })}`,
  )
  const manages = role !== 'seeker'

  const run = async (action, success) => {
    setBusy(true)
    setMessage(null)
    try {
      await action()
      if (success) {
        setMessage({ type: 'success', text: success })
        reload()
        onChange?.()
      }
    } catch (err) {
      // Deleting the last item on a page makes that page disappear.
      if (err.status === 404 && page > 1) setPage(page - 1)
      setMessage({ type: 'error', text: err.fields?.status || err.message })
    } finally {
      setBusy(false)
      setConfirm(null)
    }
  }

  const setApplicationStatus = (item, value) =>
    run(
      () => api(`/applications/${item.id}/status/`, { method: 'PATCH', body: { status: value } }),
      `Status updated for ${item.applicant.full_name}.`,
    )

  const askWithdraw = (item) => setConfirm({
    title: 'Withdraw application?',
    message: `You will not be able to apply for “${item.job.title}” again.`,
    label: 'Withdraw',
    action: () => run(
      () => api(`/applications/${item.id}/withdraw/`, { method: 'POST' }),
      'Application withdrawn.',
    ),
  })

  const askDelete = (item) => setConfirm({
    title: 'Delete application?',
    message: `This permanently removes ${item.applicant.full_name}'s application and resume.`,
    label: 'Delete',
    action: () => run(async () => {
      await api(`/applications/${item.id}/`, { method: 'DELETE' })
    }, 'Application deleted.'),
  })

  return (
    <section>
      <div className="toolbar">
        <input aria-label="Search applications" value={search}
          placeholder={manages ? 'Search name, email or job' : 'Search job title'}
          onChange={(e) => { setSearch(e.target.value); setPage(1) }} />
        <Select aria-label="Filter by status" options={STATUSES} placeholder="All statuses"
          value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }} />
      </div>
      <Alert type={message?.type}>{message?.text}</Alert>
      <Alert>{error?.message}</Alert>
      {loading && !data && <Spinner />}
      {data?.results.length === 0 && (
        <Empty title="No applications found">
          {role === 'seeker' && <a className="btn" href="#/">Browse jobs</a>}
        </Empty>
      )}
      <div className="stack">
        {data?.results.map((item) => (
          <article className="card application" key={item.id}>
            <div className="application-head">
              <div>
                <h3>{manages ? item.applicant.full_name : item.job.title}</h3>
                <p className="muted">
                  {manages
                    ? `${item.applicant.email}${item.applicant.phone ? ` · ${item.applicant.phone}` : ''}`
                    : `${item.job.company} · ${item.job.location}`}
                </p>
                <p>
                  {manages && <>For <a href={`#/jobs/${item.job.id}`}>{item.job.title}</a> · </>}
                  Applied {formatDate(item.created_at)}
                </p>
              </div>
              <StatusBadge status={item.status} />
            </div>
            <details>
              <summary>History and cover letter</summary>
              <Timeline history={item.history} />
              <p className="prewrap">{item.cover_letter || 'No cover letter provided.'}</p>
            </details>
            <div className="actions">
              <button className="btn btn-ghost btn-sm" disabled={busy}
                onClick={() => run(() =>
                  downloadFile(`/applications/${item.id}/resume/`, item.original_filename))}>
                Download resume
              </button>
              {!manages && <a className="btn btn-ghost btn-sm" href={`#/jobs/${item.job.id}`}>View job</a>}
              {!manages && !FINAL.includes(item.status) && (
                <button className="btn btn-danger-ghost btn-sm" onClick={() => askWithdraw(item)}>
                  Withdraw
                </button>
              )}
              {manages && item.status !== 'withdrawn' && (
                <label className="inline-field">
                  Status
                  <Select options={STATUSES.filter(([v]) => v !== 'withdrawn')} value={item.status}
                    disabled={busy} onChange={(e) => setApplicationStatus(item, e.target.value)} />
                </label>
              )}
              {role === 'admin' && (
                <button className="btn btn-danger-ghost btn-sm" onClick={() => askDelete(item)}>
                  Delete
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
      <Pagination page={page} count={data?.count} onChange={setPage} />
      {confirm && (
        <ConfirmDialog title={confirm.title} message={confirm.message}
          confirmLabel={confirm.label} busy={busy}
          onConfirm={confirm.action} onCancel={() => setConfirm(null)} />
      )}
    </section>
  )
}
