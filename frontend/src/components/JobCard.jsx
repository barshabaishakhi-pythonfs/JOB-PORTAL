import { formatDate, formatSalary, splitSkills } from '../utils/format.js'

export default function JobCard({ job }) {
  return (
    <a className="card job-card" href={`#/jobs/${job.id}`}>
      <div className="job-head">
        <span className="avatar" aria-hidden="true">{job.company.charAt(0).toUpperCase()}</span>
        <div>
          <h3>{job.title}</h3>
          <p className="muted">{job.company} · {job.location}</p>
        </div>
      </div>
      <div className="tags">
        <span className="tag tag-accent">{job.job_type_label}</span>
        <span className="tag">{job.work_mode_label}</span>
        <span className="tag">{job.experience_level_label}</span>
      </div>
      <p className="salary">{formatSalary(job.salary_min, job.salary_max)}</p>
      <p className="skills muted">{splitSkills(job.skills).slice(0, 4).join(' · ')}</p>
      <div className="job-foot">
        <span className="muted">Posted {formatDate(job.created_at)}</span>
        {job.has_applied && <span className="badge badge-offered">Applied</span>}
      </div>
    </a>
  )
}
