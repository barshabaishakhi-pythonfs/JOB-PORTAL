import { useState } from 'react'
import { api, toQuery } from '../api/client.js'
import { useAuth } from '../context/AuthContext.jsx'
import { useFetch } from '../hooks/useFetch.js'
import { formatDate } from '../utils/format.js'
import { Alert, ConfirmDialog, Pagination, Select, Spinner } from './ui.jsx'

const ROLES = [['seeker', 'Job seekers'], ['recruiter', 'Recruiters'], ['admin', 'Admins']]

export default function UserTable({ onChange }) {
  const { user: me } = useAuth()
  const [search, setSearch] = useState('')
  const [role, setRole] = useState('')
  const [page, setPage] = useState(1)
  const [target, setTarget] = useState(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)
  const { data, error, loading, reload } = useFetch(
    `/admin/users/${toQuery({ search, role, page })}`,
  )

  const run = async (action, success, removed = false) => {
    setBusy(true)
    setMessage(null)
    try {
      await action()
      setMessage({ type: 'success', text: success })
      if (removed && data.results.length === 1 && page > 1) setPage(page - 1)
      else reload()
      onChange?.()
    } catch (err) {
      setMessage({ type: 'error', text: err.message })
    } finally {
      setBusy(false)
      setTarget(null)
    }
  }

  return (
    <section>
      <div className="toolbar">
        <input aria-label="Search users" placeholder="Search name or email" value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1) }} />
        <Select aria-label="Filter by role" options={ROLES} placeholder="All roles" value={role}
          onChange={(e) => { setRole(e.target.value); setPage(1) }} />
      </div>
      <Alert type={message?.type}>{message?.text}</Alert>
      <Alert>{error?.message}</Alert>
      {loading && !data && <Spinner />}
      {data && (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr><th>User</th><th>Role</th><th>Joined</th><th>State</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {data.results.map((user) => (
                <tr key={user.id}>
                  <td data-label="User">
                    <strong>{user.full_name}</strong>
                    <div className="muted">{user.email}</div>
                  </td>
                  <td data-label="Role" className="capitalize">{user.role}</td>
                  <td data-label="Joined">{formatDate(user.date_joined)}</td>
                  <td data-label="State">
                    <span className={`badge ${user.is_active ? 'badge-offered' : 'badge-rejected'}`}>
                      {user.is_active ? 'Active' : 'Disabled'}
                    </span>
                  </td>
                  <td data-label="Actions">
                    {user.id === me.id ? <span className="muted">You</span> : (
                      <div className="actions">
                        <button className="btn btn-ghost btn-sm" disabled={busy}
                          onClick={() => run(
                            () => api(`/admin/users/${user.id}/`,
                              { method: 'PATCH', body: { is_active: !user.is_active } }),
                            `${user.full_name} ${user.is_active ? 'disabled' : 'enabled'}.`)}>
                          {user.is_active ? 'Disable' : 'Enable'}
                        </button>
                        <button className="btn btn-danger-ghost btn-sm" onClick={() => setTarget(user)}>
                          Delete
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} count={data?.count} onChange={setPage} />
      {target && (
        <ConfirmDialog title="Delete user?"
          message={`${target.full_name}, their jobs and applications will be permanently deleted.`}
          confirmLabel="Delete" busy={busy} onCancel={() => setTarget(null)}
          onConfirm={() => run(
            () => api(`/admin/users/${target.id}/`, { method: 'DELETE' }), 'User deleted.', true)} />
      )}
    </section>
  )
}
