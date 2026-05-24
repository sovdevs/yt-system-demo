import { useEffect, useRef } from 'react'
import type { JobState, LogLine } from '../types'

interface Props {
  job: JobState | null
  logs: LogLine[]
}

const STATUS_COLOR: Record<string, string> = {
  queued:  'text-neutral-500',
  running: 'text-yellow-400',
  success: 'text-green-400',
  failed:  'text-red-400',
}
const STATUS_DOT: Record<string, string> = {
  queued:  '○',
  running: '◉',
  success: '●',
  failed:  '✕',
}
const LOG_COLOR: Record<string, string> = {
  stdout: 'text-neutral-200',
  stderr: 'text-red-400',
  system: 'text-cyan-500',
}

const DL_RE = /\[download\]\s+([\d.]+)%\s+of\s+(\S+)\s+at\s+(\S+)\s+ETA\s+(\S+)/

function processLogs(logs: LogLine[]) {
  let dl: { pct: number; size: string; speed: string; eta: string } | null = null
  const visible: LogLine[] = []
  for (const log of logs) {
    const m = log.line.match(DL_RE)
    if (m) dl = { pct: parseFloat(m[1]), size: m[2], speed: m[3], eta: m[4] }
    else visible.push(log)
  }
  return { visible, dl }
}

export function DemoJobPanel({ job, logs }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [logs])

  if (!job) {
    return (
      <div className="flex flex-col h-full">
        <div className="px-4 py-3 border-b border-neutral-800 text-neutral-500 text-xs uppercase tracking-widest">
          Jobs
        </div>
        <div className="flex-1 flex items-center justify-center text-neutral-700 text-sm">
          Tool activity will appear here
        </div>
      </div>
    )
  }

  const { visible, dl } = processLogs(logs)

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-4 py-3 border-b border-neutral-800 flex items-center gap-3 shrink-0">
        <span className={STATUS_COLOR[job.status]}>{STATUS_DOT[job.status]}</span>
        <span className="text-neutral-300 font-mono text-sm">{job.id}</span>
        <span className={`text-sm ${STATUS_COLOR[job.status]}`}>{job.status}</span>
        {job.plan.length > 0 && (
          <span className="text-neutral-600 text-sm truncate">
            {job.plan.map(s => s.tool).join(' → ')}
          </span>
        )}
      </div>

      {/* Step indicators */}
      {job.plan.length > 1 && (
        <div className="px-4 py-2 border-b border-neutral-900 flex gap-4 flex-wrap shrink-0">
          {job.plan.map(step => (
            <span key={step.step} className={`text-sm ${STATUS_COLOR[step.status] ?? 'text-neutral-500'}`}>
              {STATUS_DOT[step.status] ?? '○'} {step.tool}
            </span>
          ))}
        </div>
      )}

      {/* Logs */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-0.5 font-mono">
        {visible.map(log => (
          <div key={log.id} className={`text-sm leading-6 ${LOG_COLOR[log.stream] ?? 'text-neutral-400'}`}>
            {log.line}
          </div>
        ))}

        {dl && (
          <div className="py-2">
            <div className="flex justify-between text-xs text-neutral-400 mb-1">
              <span>[download] {dl.pct.toFixed(1)}% of {dl.size}</span>
              <span>{dl.speed} · ETA {dl.eta}</span>
            </div>
            <div className="h-1.5 bg-neutral-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-cyan-600 rounded-full transition-all duration-500"
                style={{ width: `${Math.min(dl.pct, 100)}%` }}
              />
            </div>
          </div>
        )}

        {job.status === 'running' && !dl && (
          <div className="text-yellow-600 text-sm animate-pulse">▌</div>
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  )
}
