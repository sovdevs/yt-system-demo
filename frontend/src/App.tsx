import { useEffect, useState } from 'react'
import type { Scenario } from './types'
import { fetchScenarios } from './api/demoClient'
import { DemoScenarioPicker } from './components/DemoScenarioPicker'
import { DemoChatPanel } from './components/DemoChatPanel'

export default function App() {
  const [scenarios, setScenarios] = useState<Scenario[]>([])
  const [active, setActive] = useState<Scenario | null>(null)

  useEffect(() => {
    fetchScenarios().then(setScenarios).catch(console.error)
  }, [])

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', height: '100vh',
      background: '#0a0a0a', color: '#e0e0e0',
      fontFamily: 'ui-monospace, monospace', fontSize: 15, overflow: 'hidden',
    }}>
      {active ? (
        <DemoChatPanel scenario={active} onReset={() => setActive(null)} />
      ) : (
        <DemoScenarioPicker scenarios={scenarios} onSelect={setActive} />
      )}
    </div>
  )
}
