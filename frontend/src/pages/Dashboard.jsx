import ApplicationList from '../components/ApplicationList.jsx'
import JobSearch from '../components/JobSearch.jsx'
import JobTable from '../components/JobTable.jsx'
import { Alert, Stats, Tabs } from '../components/ui.jsx'
import UserTable from '../components/UserTable.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useFetch } from '../hooks/useFetch.js'

const DASHBOARDS = {
  seeker: {
    title: 'Job seeker dashboard',
    tabs: [['applications', 'My applications'], ['search', 'Find jobs']],
  },
  recruiter: {
    title: 'Recruiter dashboard',
    tabs: [['jobs', 'My job postings'], ['applications', 'Applicants']],
  },
  admin: {
    title: 'Admin dashboard',
    tabs: [['users', 'Users'], ['jobs', 'Jobs'], ['applications', 'Applications']],
  },
}

export default function Dashboard({ query }) {
  const { user } = useAuth()
  const { title, tabs } = DASHBOARDS[user.role]
  const tab = tabs.some(([key]) => key === query.tab) ? query.tab : tabs[0][0]
  const stats = useFetch('/dashboard/stats/')

  let content
  if (tab === 'users') content = <UserTable onChange={stats.reload} />
  else if (tab === 'jobs') content = <JobTable admin={user.role === 'admin'} onChange={stats.reload} />
  else if (tab === 'search') content = <JobSearch />
  else {
    content = (
      <>
        {query.job && (
          <p>Showing one job. <a href="#/dashboard?tab=applications">Show all applications</a></p>
        )}
        <ApplicationList key={query.job || 'all'} role={user.role} jobId={query.job}
          onChange={stats.reload} />
      </>
    )
  }

  return (
    <>
      <div className="page-head">
        <h1>{title}</h1>
        <p className="muted">Welcome, {user.full_name}</p>
      </div>
      <Alert>{stats.error?.message}</Alert>
      <Stats cards={stats.data?.cards} />
      <Tabs tabs={tabs} active={tab} base="/dashboard" />
      {content}
    </>
  )
}
