// Client-side checks for quick feedback. The API validates everything again.
export const MAX_RESUME_BYTES = 5 * 1024 * 1024
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE = /^\+?[0-9 ()-]{7,20}$/

const clean = (errors) => Object.fromEntries(Object.entries(errors).filter(([, v]) => v))

export function validateLogin({ email, password }) {
  return clean({
    email: !EMAIL.test(email.trim()) && 'Enter a valid email address.',
    password: !password && 'Enter your password.',
  })
}

export function validateRegister(form) {
  return clean({
    full_name: form.full_name.trim().length < 2 && 'Enter your full name.',
    email: !EMAIL.test(form.email.trim()) && 'Enter a valid email address.',
    password:
      (form.password.length < 8 && 'Use at least 8 characters.') ||
      (/^\d+$/.test(form.password) && 'Password cannot be only numbers.'),
    confirm: form.confirm !== form.password && 'Passwords do not match.',
    company_name:
      form.role === 'recruiter' && !form.company_name.trim() && 'Enter your company name.',
    phone: form.phone && !PHONE.test(form.phone) && 'Enter a valid phone number.',
  })
}

export function validateJob(form) {
  const min = form.salary_min === '' ? null : Number(form.salary_min)
  const max = form.salary_max === '' ? null : Number(form.salary_max)
  const bad = (n) => n !== null && (!Number.isInteger(n) || n < 0 || n > 1_000_000_000)
  return clean({
    title: form.title.trim().length < 3 && 'Title must be at least 3 characters.',
    company: !form.company.trim() && 'Enter the company name.',
    location: !form.location.trim() && 'Enter a location.',
    description:
      form.description.trim().length < 30 && 'Description must be at least 30 characters.',
    salary_min: bad(min) && 'Enter a whole number up to 1,000,000,000.',
    salary_max:
      (bad(max) && 'Enter a whole number up to 1,000,000,000.') ||
      (min !== null && max !== null && min > max && 'Must be at least the minimum salary.'),
  })
}

export function validateResume(file) {
  if (!file) return 'Attach your resume as a PDF.'
  if (!file.name.toLowerCase().endsWith('.pdf')) return 'Resume must be a PDF file.'
  if (file.size === 0) return 'This file is empty.'
  if (file.size > MAX_RESUME_BYTES) return 'Resume must be 5 MB or smaller.'
  return ''
}
