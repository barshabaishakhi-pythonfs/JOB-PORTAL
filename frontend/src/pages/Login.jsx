import { useState } from 'react'
import { Alert, Field } from '../components/ui.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { navigate } from '../hooks/useRoute.js'
import { validateLogin } from '../utils/validation.js'

export default function Login({ next }) {
  const { login } = useAuth()
  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (e) => setForm({ ...form, [e.target.name]: e.target.value })

  const submit = async (event) => {
    event.preventDefault()
    const found = validateLogin(form)
    setErrors(found)
    setMessage('')
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      await login(form)
      navigate(next?.startsWith('/') ? next : '/dashboard')
    } catch (err) {
      setMessage(err.status === 429 ? 'Too many attempts. Wait a minute and try again.' : err.message)
      setBusy(false)
    }
  }

  return (
    <form className="card auth-card" onSubmit={submit} noValidate>
      <h1>Welcome back</h1>
      <Alert>{message}</Alert>
      <Field label="Email" error={errors.email}>
        <input type="email" name="email" autoComplete="email" value={form.email} onChange={set} />
      </Field>
      <Field label="Password" error={errors.password}>
        <input type="password" name="password" autoComplete="current-password"
          value={form.password} onChange={set} />
      </Field>
      <button className="btn btn-block" disabled={busy}>{busy ? 'Signing in…' : 'Log in'}</button>
      <p className="muted center">New here? <a href="#/register">Create an account</a></p>
    </form>
  )
}
