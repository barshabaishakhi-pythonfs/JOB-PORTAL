import { useState } from 'react'
import { api } from '../api/client.js'
import { Alert, Field } from '../components/ui.jsx'
import { useAuth } from '../context/AuthContext.jsx'

export default function Profile() {
  const { user, setUser } = useAuth()
  const [form, setForm] = useState({
    full_name: user.full_name, phone: user.phone, company_name: user.company_name,
  })
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState(null)
  const [busy, setBusy] = useState(false)
  const set = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setErrors({})
    setMessage(null)
    try {
      setUser(await api('/auth/me/', { method: 'PATCH', body: form }))
      setMessage({ type: 'success', text: 'Profile saved.' })
    } catch (err) {
      setErrors(err.fields || {})
      setMessage({ type: 'error', text: err.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="card auth-card" onSubmit={submit} noValidate>
      <h1>Your profile</h1>
      <p className="muted">{user.email} · <span className="capitalize">{user.role}</span></p>
      <Alert type={message?.type}>{message?.text}</Alert>
      <Field label="Full name" error={errors.full_name}>
        <input name="full_name" value={form.full_name} onChange={set} maxLength="120" />
      </Field>
      <Field label="Phone" error={errors.phone}>
        <input name="phone" value={form.phone} onChange={set} maxLength="20" />
      </Field>
      {user.role === 'recruiter' && (
        <Field label="Company name" error={errors.company_name}>
          <input name="company_name" value={form.company_name} onChange={set} maxLength="120" />
        </Field>
      )}
      <button className="btn btn-block" disabled={busy}>Save changes</button>
    </form>
  )
}
