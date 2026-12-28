import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client.js'

// Loads a GET endpoint. Ignores responses that arrive after the path has changed.
export function useFetch(path) {
  const [state, setState] = useState({ data: null, error: null, loading: true, path })
  const [version, setVersion] = useState(0)
  const reload = useCallback(() => setVersion((v) => v + 1), [])

  useEffect(() => {
    let current = true
    setState((s) => ({ ...s, loading: true, error: null }))
    api(path)
      .then((data) => current && setState({ data, error: null, loading: false, path }))
      .catch((error) => current && setState({ data: null, error, loading: false, path }))
    return () => {
      current = false
    }
  }, [path, version])

  // Never hand back data that belongs to a previous path.
  const stale = state.path !== path
  return {
    data: stale ? null : state.data,
    error: stale ? null : state.error,
    loading: stale || state.loading,
    reload,
  }
}
