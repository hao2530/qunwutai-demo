import { lazy, Suspense } from 'react'
import { TaskProvider } from './store'
import { BottomStudio } from './BottomStudio'

const ClassicApp = lazy(() => import('./ClassicApp'))

export function App() {
  if (new URLSearchParams(window.location.search).get('layout') === 'classic') {
    return <Suspense fallback={null}><ClassicApp /></Suspense>
  }
  return <TaskProvider><BottomStudio /></TaskProvider>
}
