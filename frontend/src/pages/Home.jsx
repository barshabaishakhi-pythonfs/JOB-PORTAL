import JobSearch from '../components/JobSearch.jsx'
import { useAuth } from '../context/AuthContext.jsx'

// Links to official careers pages. These are not job listings posted on HireTrack.
const COMPANIES = [
  { name: 'TCS', url: 'https://www.tcs.com/careers/india' },
  { name: 'Infosys', url: 'https://www.infosys.com/careers/' },
  { name: 'Wipro', url: 'https://careers.wipro.com' },
]

export default function Home() {
  const { user } = useAuth()
  return (
    <>
      <div className="hero">
        <h1>Find work that moves you forward</h1>
        <p>Search open roles, apply with your resume and follow every step of your application.</p>
        {!user && (
          <div className="actions center">
            <a className="btn btn-light" href="#/register">Create a free account</a>
            <a className="btn btn-outline-light" href="#/register?role=recruiter">I’m hiring</a>
          </div>
        )}
      </div>
      <JobSearch />
      <section className="companies">
        <h2>Explore company career pages</h2>
        <p className="muted">Opens the company’s own website. HireTrack is not affiliated with these companies.</p>
        <div className="grid">
          {COMPANIES.map((c) => (
            <a key={c.name} className="card job-card" href={c.url} target="_blank" rel="noreferrer">
              <h3>{c.name}</h3>
              <span className="muted">View official openings ↗</span>
            </a>
          ))}
        </div>
      </section>
    </>
  )
}
