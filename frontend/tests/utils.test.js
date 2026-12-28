import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseErrors } from '../src/api/errors.js'
import { formatSalary, splitSkills } from '../src/utils/format.js'
import {
  MAX_RESUME_BYTES,
  validateJob,
  validateRegister,
  validateResume,
} from '../src/utils/validation.js'

const user = {
  full_name: 'Asha Rao', email: 'asha@example.com', password: 'Str0ng!pass',
  confirm: 'Str0ng!pass', role: 'seeker', company_name: '', phone: '',
}

test('registration validation', () => {
  assert.deepEqual(validateRegister(user), {})
  assert.ok(validateRegister({ ...user, role: 'recruiter' }).company_name)
  assert.ok(validateRegister({ ...user, confirm: 'nope' }).confirm)
  assert.ok(validateRegister({ ...user, password: '12345678', confirm: '12345678' }).password)
})

test('job salary range', () => {
  const job = {
    title: 'Developer', company: 'Acme', location: 'Pune',
    description: 'A description that is long enough to pass.', salary_min: '10', salary_max: '5',
  }
  assert.ok(validateJob(job).salary_max)
  assert.deepEqual(validateJob({ ...job, salary_max: '20' }), {})
})

test('resume rules', () => {
  assert.equal(validateResume({ name: 'cv.PDF', size: 100 }), '')
  assert.ok(validateResume({ name: 'cv.docx', size: 100 }))
  assert.ok(validateResume({ name: 'cv.pdf', size: MAX_RESUME_BYTES + 1 }))
  assert.ok(validateResume(null))
})

test('API error parsing', () => {
  assert.equal(parseErrors({ detail: 'Nope' }, 403).message, 'Nope')
  assert.equal(parseErrors({ email: ['Taken.'] }, 400).fields.email, 'Taken.')
  assert.match(parseErrors(null, 500).message, /server/)
})

test('formatting', () => {
  assert.equal(formatSalary(500000, 1250000), '₹5L – ₹12.5L a year')
  assert.equal(formatSalary(null, null), 'Salary not disclosed')
  assert.deepEqual(splitSkills('React, , CSS '), ['React', 'CSS'])
})
