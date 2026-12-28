import { useEffect, useState } from 'react'

// A tiny hash router: URLs look like #/jobs/5?tab=x and need no server configuration.
function parse() {
  const [path, search = ''] = window.location.hash.slice(1).split('?')
  return { path: path || '/', query: Object.fromEntries(new URLSearchParams(search)) }
}

export function navigate(to) {
  window.location.hash = to
}

export function useRoute() {
  const [route, setRoute] = useState(parse)
  useEffect(() => {
    let previous = parse().path
    const onChange = () => {
      const next = parse()
      if (next.path !== previous) window.scrollTo(0, 0)
      previous = next.path
      setRoute(next)
    }
    window.addEventListener('hashchange', onChange)
    onChange()
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}
