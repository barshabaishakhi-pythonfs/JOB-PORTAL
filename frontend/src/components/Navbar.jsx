import { useAuth } from '../context/AuthContext.jsx'
import { navigate } from '../hooks/useRoute.js'

export default function Navbar({ path }) {
  const { user, logout } = useAuth()
  const link = (to, label) => (
    <a href={`#${to}`} className={path === to ? 'active' : ''}>{label}</a>
  )

  const signOut = () => {
    navigate('/')
    // Log out after the route has changed, so a protected page does not redirect to login.
    setTimeout(logout, 0)
  }

  return (
    <header className="navbar">
      <div className="container nav-inner">
        <a href="#/" className="brand"><span className="logo">H</span> HireTrack</a>
        <nav>
          {link('/', 'Find jobs')}
          {user ? (
            <>
              {link('/dashboard', 'Dashboard')}
              {link('/profile', 'Profile')}
              <button className="btn btn-ghost btn-sm" onClick={signOut}>Log out</button>
            </>
          ) : (
            <>
              {link('/login', 'Log in')}
              <a href="#/register" className="btn btn-sm">Sign up</a>
            </>
          )}
        </nav>
      </div>
    </header>
  )
}
