import { useEffect, useState } from 'react'
import { toQuery } from '../api/client.js'
import { useFetch } from '../hooks/useFetch.js'
import { JOB_TYPES, LEVELS, WORK_MODES } from '../utils/format.js'
import JobCard from './JobCard.jsx'
import { Alert, Empty, Pagination, Select, Spinner } from './ui.jsx'

const EMPTY = {
  search: '', location: '', job_type: '', work_mode: '',
  experience_level: '', min_salary: '', ordering: 'newest',
}
const SALARIES = [
  ['300000', '₹3L+'], ['600000', '₹6L+'], ['1000000', '₹10L+'], ['2000000', '₹20L+'],
]
const ORDER = [
  ['newest', 'Newest first'], ['oldest', 'Oldest first'],
  ['salary_high', 'Salary: high to low'], ['salary_low', 'Salary: low to high'],
]

export default function JobSearch() {
  const [filters, setFilters] = useState(EMPTY)
  const [applied, setApplied] = useState(EMPTY)
  const [page, setPage] = useState(1)

  // Debounce so typing does not send a request per keystroke.
  useEffect(() => {
    if (filters === applied) return undefined
    const timer = setTimeout(() => {
      setApplied(filters)
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [filters, applied])

  const { data, error, loading } = useFetch(`/jobs/${toQuery({ ...applied, page })}`)
  const set = (name) => (event) => setFilters({ ...filters, [name]: event.target.value })

  return (
    <section>
      <form className="card filters" onSubmit={(e) => e.preventDefault()} role="search">
        <input aria-label="Search" placeholder="Job title, skill or company" value={filters.search}
          onChange={set('search')} className="span-2" />
        <input aria-label="Location" placeholder="Location" value={filters.location}
          onChange={set('location')} />
        <Select aria-label="Job type" options={JOB_TYPES} placeholder="All job types"
          value={filters.job_type} onChange={set('job_type')} />
        <Select aria-label="Work mode" options={WORK_MODES} placeholder="Any work mode"
          value={filters.work_mode} onChange={set('work_mode')} />
        <Select aria-label="Experience" options={LEVELS} placeholder="Any experience"
          value={filters.experience_level} onChange={set('experience_level')} />
        <Select aria-label="Minimum salary" options={SALARIES} placeholder="Any salary"
          value={filters.min_salary} onChange={set('min_salary')} />
        <Select aria-label="Sort by" options={ORDER} value={filters.ordering}
          onChange={set('ordering')} />
        <button type="button" className="btn btn-ghost" onClick={() => setFilters(EMPTY)}>
          Clear filters
        </button>
      </form>

      <Alert>{error?.message}</Alert>
      {loading && <Spinner />}
      {!loading && data && (
        <>
          <p className="muted">{data.count} {data.count === 1 ? 'job' : 'jobs'} found</p>
          {data.results.length === 0 ? (
            <Empty title="No jobs match your filters">
              <p className="muted">Try a broader search or clear the filters.</p>
            </Empty>
          ) : (
            <div className="grid">
              {data.results.map((job) => <JobCard key={job.id} job={job} />)}
            </div>
          )}
          <Pagination page={page} count={data.count} onChange={setPage} />
        </>
      )}
    </section>
  )
}
