import { useState } from 'react'
import { Alert, Field } from '../components/ui.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { navigate } from '../hooks/useRoute.js'
import { validateRegister } from '../utils/validation.js'

export default function Register({ initialRole }) {
  const { register } = useAuth()
  const [form, setForm] = useState({
    role: initialRole === 'recruiter' ? 'recruiter' : 'seeker',
    full_name: '', email: '', phone: '', company_name: '', password: '', confirm: '',
  })
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (e) => setForm({ ...form, [e.target.name]: e.target.value })
  const input = (name, props) => <input name={name} value={form[name]} onChange={set} {...props} />

  const submit = async (event) => {
    event.preventDefault()
    const found = validateRegister(form)
    setErrors(found)
    setMessage('')
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      const { confirm: _confirm, ...body } = form
      await register(body)
      navigate('/dashboard')
    } catch (err) {
      setErrors(err.fields || {})
      setMessage(err.status === 429 ? 'Too many attempts. Wait a minute and try again.' : err.message)
      setBusy(false)
    }
  }

  return (
    <form className="card auth-card" onSubmit={submit} noValidate>
      <h1>Create your account</h1>
      <div className="segmented" role="radiogroup" aria-label="Account type">
        {[['seeker', 'I want a job'], ['recruiter', 'I’m hiring']].map(([value, label]) => (
          <label key={value} className={form.role === value ? 'active' : ''}>
            <input type="radio" name="role" value={value} checked={form.role === value} onChange={set} />
            {label}
          </label>
        ))}
      </div>
      <Alert>{message}</Alert>
      <Field label="Full name" error={errors.full_name}>
        {input('full_name', { autoComplete: 'name', maxLength: 120 })}
      </Field>
      {form.role === 'recruiter' && (
        <Field label="Company name" error={errors.company_name}>
          {input('company_name', { autoComplete: 'organization', maxLength: 120 })}
        </Field>
      )}
      <Field label="Email" error={errors.email}>
        {input('email', { type: 'email', autoComplete: 'email' })}
      </Field>
      <Field label="Phone (optional)" error={errors.phone}>
        {input('phone', { type: 'tel', autoComplete: 'tel', maxLength: 20 })}
      </Field>
      <Field label="Password" error={errors.password} hint="At least 8 characters, not a common password.">
        {input('password', { type: 'password', autoComplete: 'new-password' })}
      </Field>
      <Field label="Confirm password" error={errors.confirm}>
        {input('confirm', { type: 'password', autoComplete: 'new-password' })}
      </Field>
      <button className="btn btn-block" disabled={busy}>{busy ? 'Creating…' : 'Sign up'}</button>
      <p className="muted center">Already registered? <a href="#/login">Log in</a></p>
    </form>
  )
}
