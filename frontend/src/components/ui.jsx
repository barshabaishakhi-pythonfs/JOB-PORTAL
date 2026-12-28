import { useEffect, useRef } from 'react'
import { formatDate, STATUSES } from '../utils/format.js'

export const Spinner = () => (
  <div className="spinner" role="status" aria-label="Loading" />
)

export function Alert({ type = 'error', children }) {
  if (!children) return null
  return (
    <div className={`alert alert-${type}`} role={type === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  )
}

export function Empty({ title, children }) {
  return (
    <div className="empty card">
      <h3>{title}</h3>
      {children}
    </div>
  )
}

export function Field({ label, error, hint, children }) {
  return (
    <label className={`field ${error ? 'has-error' : ''}`}>
      <span>{label}</span>
      {children}
      {hint && !error && <small>{hint}</small>}
      {error && <small className="error-text">{error}</small>}
    </label>
  )
}

export function Select({ options, placeholder, ...props }) {
  return (
    <select {...props}>
      {placeholder && <option value="">{placeholder}</option>}
      {options.map(([value, label]) => (
        <option key={value} value={value}>{label}</option>
      ))}
    </select>
  )
}

export function StatusBadge({ status }) {
  const label = STATUSES.find(([value]) => value === status)?.[1] ?? status
  return <span className={`badge badge-${status}`}>{label}</span>
}

export function Pagination({ page, count, pageSize = 9, onChange }) {
  const pages = Math.ceil((count || 0) / pageSize)
  if (pages <= 1) return null
  return (
    <nav className="pagination" aria-label="Pagination">
      <button className="btn btn-ghost" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Previous
      </button>
      <span>Page {page} of {pages}</span>
      <button className="btn btn-ghost" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Next
      </button>
    </nav>
  )
}

export function Stats({ cards }) {
  if (!cards) return null
  return (
    <div className="stats">
      {cards.map((card) => (
        <div className="card stat" key={card.label}>
          <strong>{card.value}</strong>
          <span>{card.label}</span>
        </div>
      ))}
    </div>
  )
}

export function Tabs({ tabs, active, base }) {
  return (
    <nav className="tabs">
      {tabs.map(([key, label]) => (
        <a key={key} href={`#${base}?tab=${key}`} className={active === key ? 'active' : ''}>
          {label}
        </a>
      ))}
    </nav>
  )
}

export function Timeline({ history }) {
  return (
    <ol className="timeline">
      {history.map((item, index) => (
        <li key={index}>
          <strong>{item.status_label}</strong>
          <span>{formatDate(item.created_at)}</span>
        </li>
      ))}
    </ol>
  )
}

export function ConfirmDialog({ title, message, confirmLabel, busy, onConfirm, onCancel }) {
  const ref = useRef(null)
  useEffect(() => {
    if (!ref.current.open) ref.current.showModal()
  }, [])
  return (
    <dialog ref={ref} className="dialog" onCancel={(e) => { e.preventDefault(); onCancel() }}>
      <h3>{title}</h3>
      <p>{message}</p>
      <div className="actions end">
        <button className="btn btn-ghost" onClick={onCancel} autoFocus>Cancel</button>
        <button className="btn btn-danger" onClick={onConfirm} disabled={busy}>
          {confirmLabel}
        </button>
      </div>
    </dialog>
  )
}
