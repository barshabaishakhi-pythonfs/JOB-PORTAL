import { useEffect } from 'react'
import Navbar from './components/Navbar.jsx'
import { Alert, Spinner } from './components/ui.jsx'
import { useAuth } from './context/AuthContext.jsx'
import { navigate, useRoute } from './hooks/useRoute.js'
import Dashboard from './pages/Dashboard.jsx'
import Home from './pages/Home.jsx'
import JobDetail from './pages/JobDetail.jsx'
import JobForm from './pages/JobForm.jsx'
import Login from './pages/Login.jsx'
import Profile from './pages/Profile.jsx'
import Register from './pages/Register.jsx'

function Redirect({ to }) {
  useEffect(() => navigate(to), [to])
  return null
}

// UI guard only: the API enforces the same rules on every request.
function Protected({ roles, path, children }) {
  const { user } = useAuth()
  if (!user) return <Redirect to={`/login?next=${path}`} />
  if (roles && !roles.includes(user.role)) return <Alert>You do not have access to this page.</Alert>
  return children
}

function Page({ path, query }) {
  const { user } = useAuth()
  const job = path.match(/^\/jobs\/(\d+)$/)
  const edit = path.match(/^\/recruiter\/jobs\/(\d+)\/edit$/)

  if (path === '/') return <Home />
  if (job) return <JobDetail key={job[1]} id={job[1]} />
  if (path === '/login') return user ? <Redirect to={query.next || '/dashboard'} /> : <Login next={query.next} />
  if (path === '/register') {
    return user ? <Redirect to="/dashboard" /> : <Register key={query.role} initialRole={query.role} />
  }
  if (path === '/dashboard') return <Protected path={path}><Dashboard query={query} /></Protected>
  if (path === '/profile') return <Protected path={path}><Profile /></Protected>
  if (path === '/recruiter/jobs/new') {
    return <Protected path={path} roles={['recruiter']}><JobForm /></Protected>
  }
  if (edit) {
    return (
      <Protected path={path} roles={['recruiter', 'admin']}>
        <JobForm key={edit[1]} id={edit[1]} />
      </Protected>
    )
  }
  return <div className="empty card"><h3>Page not found</h3><a href="#/">Go to jobs</a></div>
}

export default function App() {
  const route = useRoute()
  const { loading } = useAuth()
  return (
    <>
      <Navbar path={route.path} />
      <main className="container">{loading ? <Spinner /> : <Page {...route} />}</main>
      <footer>HireTrack · Job Portal &amp; Applicant Tracking System</footer>
    </>
  )
}
