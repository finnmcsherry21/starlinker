import { useContext } from 'react'
import { AppContext } from '@/state/AppState'

export function useApp() {
  const value = useContext(AppContext)
  if (!value) throw new Error('useApp must be used inside AppStateProvider')
  return value
}
