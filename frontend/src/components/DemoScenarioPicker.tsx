import type { Scenario } from '../types'

const ICONS: Record<string, string> = {
  cambodia_expat: '🇰🇭',
  ai_business:    '🤖',
  historical:     '📜',
  subtitle:       '🎬',
}

interface Props {
  scenarios: Scenario[]
  onSelect: (scenario: Scenario) => void
}

export function DemoScenarioPicker({ scenarios, onSelect }: Props) {
  return (
    <div className="flex flex-col items-center justify-center h-full px-8 py-12">
      <div className="mb-2 text-cyan-400 font-bold text-xs tracking-widest uppercase">yt-system</div>
      <h1 className="text-3xl font-bold text-neutral-100 mb-3 tracking-tight">Interactive Demo</h1>
      <p className="text-neutral-400 text-base mb-12 text-center max-w-md">
        Watch the AI workflow in action — click a scenario below to begin.
      </p>

      <div className="flex flex-col gap-5 w-full max-w-xl">
        {scenarios.map(sc => (
          <div
            key={sc.id}
            className="border-2 border-neutral-700 hover:border-cyan-500 bg-neutral-950 hover:bg-neutral-900 rounded-xl px-6 py-5 transition-all cursor-pointer group"
            onClick={() => onSelect(sc)}
          >
            <div className="flex items-center gap-4">
              <span className="text-4xl">{ICONS[sc.id] ?? '▶'}</span>
              <div className="flex-1">
                <div className="text-white font-bold text-lg group-hover:text-cyan-300 transition-colors">
                  {sc.title}
                </div>
                <div className="text-neutral-400 text-sm mt-1 leading-relaxed">{sc.description}</div>
                <div className="text-neutral-600 text-xs mt-1.5">{sc.step_count} steps · ~2 min</div>
              </div>
              <button
                onClick={e => { e.stopPropagation(); onSelect(sc) }}
                className="shrink-0 bg-cyan-700 hover:bg-cyan-500 text-white font-bold text-sm px-5 py-2.5 rounded-lg transition-colors whitespace-nowrap"
              >
                ▶ Start
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-12 text-neutral-700 text-xs text-center">
        Guided simulation · No real downloads · No API cost
      </div>
    </div>
  )
}
