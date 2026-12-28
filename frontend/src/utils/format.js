export const JOB_TYPES = [
  ['full_time', 'Full-time'],
  ['part_time', 'Part-time'],
  ['contract', 'Contract'],
  ['internship', 'Internship'],
]
export const WORK_MODES = [
  ['onsite', 'On-site'],
  ['remote', 'Remote'],
  ['hybrid', 'Hybrid'],
]
export const LEVELS = [
  ['entry', 'Entry level'],
  ['mid', 'Mid level'],
  ['senior', 'Senior level'],
]
export const STATUSES = [
  ['applied', 'Applied'],
  ['under_review', 'Under review'],
  ['shortlisted', 'Shortlisted'],
  ['interview', 'Interview'],
  ['offered', 'Offered'],
  ['rejected', 'Rejected'],
  ['withdrawn', 'Withdrawn'],
]

// Annual salary in Indian rupees, shown in lakhs (1 lakh = 100,000).
const lakhs = (amount) => `₹${Number((amount / 100000).toFixed(2))}L`

export function formatSalary(min, max) {
  if (min == null && max == null) return 'Salary not disclosed'
  if (min != null && max != null) return `${lakhs(min)} – ${lakhs(max)} a year`
  return min != null ? `From ${lakhs(min)} a year` : `Up to ${lakhs(max)} a year`
}

export function formatDate(value) {
  return new Date(value).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export const splitSkills = (skills = '') =>
  skills.split(',').map((skill) => skill.trim()).filter(Boolean)
