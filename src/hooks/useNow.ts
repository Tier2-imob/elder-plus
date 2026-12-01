import { useEffect, useState } from 'react'

/** The current moment, refreshed every `everyMs` (a minute by default), so "already late" stays true to the clock. */
export function useNow(everyMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), everyMs)
    return () => clearInterval(id)
  }, [everyMs])
  return now
}
