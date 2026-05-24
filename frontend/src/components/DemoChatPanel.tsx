import { useEffect, useRef, useState } from 'react'
import type { Message, PlanPreview, JobState, LogLine, Scenario } from '../types'
import { sendChat, confirmPlan, fetchJob, fetchLogs, fetchResult } from '../api/demoClient'
import { DemoJobPanel } from './DemoJobPanel'

let _msgId = 0
const nextId = () => String(++_msgId)

const CONTACT = 'mailto:devs@cogtrix.eu'

// ── Token streaming ───────────────────────────────────────────────────────────

async function streamInto(
  text: string,
  onTick: (partial: string) => void,
  wpm = 900,
) {
  const words = text.split(' ')
  const delay = 60000 / wpm
  let partial = ''
  for (const word of words) {
    await new Promise(r => setTimeout(r, delay + Math.random() * 20))
    partial += (partial ? ' ' : '') + word
    onTick(partial)
  }
}

// ── Plan preview ──────────────────────────────────────────────────────────────

function PlanCard({
  preview,
  onConfirm,
  onCancel,
  confirming,
}: {
  preview: PlanPreview
  onConfirm: () => void
  onCancel: () => void
  confirming: boolean
}) {
  return (
    <div className="mt-3 border border-cyan-900 rounded-lg bg-neutral-900 p-3 w-full">
      <div className="text-neutral-400 text-xs mb-2 uppercase tracking-widest">
        Plan — {preview.step_count} step{preview.step_count !== 1 ? 's' : ''}
      </div>
      {preview.plan.map(step => (
        <div key={step.step} className="mb-2">
          <span className="text-cyan-500 text-sm font-medium">{step.step + 1}. {step.tool}</span>
          <div className="text-cyan-200 text-sm font-mono mt-1 ml-3 break-all leading-5 bg-neutral-800 rounded px-2 py-1">
            $ {step.command_str}
          </div>
        </div>
      ))}
      <div className="flex gap-2 mt-3">
        <button
          onClick={onConfirm}
          disabled={confirming}
          className="bg-cyan-700 hover:bg-cyan-600 disabled:opacity-40 text-white text-sm font-medium px-4 py-1.5 rounded transition-colors"
        >
          {confirming ? '…' : 'Confirm & Run'}
        </button>
        <button
          onClick={onCancel}
          className="text-neutral-500 hover:text-neutral-200 text-sm px-3 py-1.5 transition-colors"
        >
          Cancel
        </button>
      </div>
    </div>
  )
}

// ── CTA banner ────────────────────────────────────────────────────────────────

function CtaBanner() {
  return (
    <div className="mx-4 my-4 border border-cyan-800 rounded-xl bg-cyan-950/40 px-6 py-5 text-center">
      <div className="text-cyan-300 font-bold text-base mb-1">Ready to run this on your own channels?</div>
      <div className="text-neutral-400 text-sm mb-4">
        yt-system processes any YouTube channel — transcription, signal extraction, and dashboards in minutes.
      </div>
      <a
        href={CONTACT}
        className="inline-block bg-cyan-700 hover:bg-cyan-600 text-white font-semibold text-sm px-6 py-2.5 rounded-lg transition-colors"
      >
        Get in touch →
      </a>
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────────

interface Props {
  scenario: Scenario
  onReset: () => void
}

export function DemoChatPanel({ scenario, onReset }: Props) {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [step, setStep] = useState(0)
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(false)

  // Job state
  const [job, setJob] = useState<JobState | null>(null)
  const [logs, setLogs] = useState<LogLine[]>([])
  const [activeJobId, setActiveJobId] = useState<string | null>(null)

  const bottomRef = useRef<HTMLDivElement>(null)
  const logCursor = useRef(0)
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Prefill suggested prompt when step advances
  useEffect(() => {
    // step hint comes via welcome message — input is prefilled separately
  }, [step])

  // Scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Intro message
  useEffect(() => {
    const intro = `Running: ${scenario.title}\n\nType the suggested prompt below and click Send — or edit it to explore.`
    setMessages([{ id: nextId(), role: 'system', content: intro }])
    setInput('Find recent videos about expat life in Cambodia')
  }, [scenario])

  // ── Job polling ─────────────────────────────────────────────────────────────

  function startPolling(jobId: string) {
    if (pollingRef.current) clearInterval(pollingRef.current)
    pollingRef.current = setInterval(async () => {
      const [jobData, newLogs] = await Promise.all([
        fetchJob(jobId),
        fetchLogs(jobId, logCursor.current),
      ])
      if (newLogs.length > 0) {
        logCursor.current = newLogs[newLogs.length - 1].id
        setLogs(prev => [...prev, ...newLogs])
      }
      setJob(jobData)
      if (jobData.status === 'success' || jobData.status === 'failed') {
        clearInterval(pollingRef.current!)
        pollingRef.current = null
        if (jobData.status === 'success') onJobComplete(jobId)
      }
    }, 600)
  }

  async function onJobComplete(jobId: string) {
    const result = await fetchResult(jobId)

    // Stream assistant reply
    const msgId = nextId()
    setMessages(prev => [...prev, { id: msgId, role: 'assistant', content: '', streaming: true }])
    await streamInto(result.reply, partial =>
      setMessages(prev => prev.map(m => m.id === msgId ? { ...m, content: partial } : m))
    )
    setMessages(prev => prev.map(m => m.id === msgId ? { ...m, streaming: false } : m))

    if (result.is_last) {
      setDone(true)
      setSending(false)
    } else {
      setStep(result.next_step)
      setSending(false)
      // Prefill next suggested prompt
      const PROMPTS: Record<number, string> = {
        1: 'Extract signals from these videos',
        2: 'Give me a summary dashboard of the key insights',
      }
      setInput(PROMPTS[result.next_step] ?? '')
    }
  }

  // ── Send ────────────────────────────────────────────────────────────────────

  async function handleSend() {
    const msg = input.trim()
    if (!msg || sending) return
    setInput('')
    setSending(true)

    setMessages(prev => [...prev, { id: nextId(), role: 'user', content: msg }])

    const res = await sendChat(scenario.id, step, msg)

    if (res.completed) {
      setDone(true)
      setSending(false)
      return
    }

    // Show plan preview
    const planMsgId = nextId()
    setMessages(prev => [...prev, {
      id: planMsgId,
      role: 'assistant',
      content: res.reply,
      pending: { preview: res.preview!, token: res.confirm_token! },
    }])
  }

  async function handleConfirm(token: string, planMsgId: string) {
    // Remove pending state from message
    setMessages(prev => prev.map(m =>
      m.id === planMsgId ? { ...m, pending: undefined } : m
    ))

    const { job_ids } = await confirmPlan(token)
    const jobId = job_ids[0]
    setActiveJobId(jobId)
    logCursor.current = 0
    setLogs([])
    const jobData = await fetchJob(jobId)
    setJob(jobData)
    startPolling(jobId)
  }

  function handleCancel(planMsgId: string) {
    setMessages(prev => prev.map(m =>
      m.id === planMsgId ? { ...m, pending: undefined, content: m.content + '\n[Cancelled]' } : m
    ))
    setSending(false)
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="flex h-full min-h-0">
      {/* Chat side */}
      <div className="flex flex-col flex-1 min-w-0 border-r border-neutral-800">
        {/* Header */}
        <div className="px-4 py-3 border-b border-neutral-800 bg-neutral-950 flex items-center gap-3 shrink-0">
          <span className="text-cyan-400 font-bold text-xs tracking-widest uppercase">yt-system</span>
          <span className="text-neutral-600 text-xs">·</span>
          <span className="text-neutral-400 text-xs">{scenario.title}</span>
          <button
            onClick={onReset}
            className="ml-auto text-neutral-600 hover:text-neutral-300 text-xs border border-neutral-800 hover:border-neutral-600 px-2 py-0.5 rounded transition-colors"
          >
            ← Scenarios
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
          {messages.map(msg => (
            <div key={msg.id} className={msg.role === 'user' ? 'text-right' : 'text-left'}>
              {msg.role === 'system' ? (
                <div className="text-neutral-600 text-xs italic px-2">{msg.content}</div>
              ) : (
                <div className={[
                  'rounded-lg px-4 py-2.5 text-sm',
                  msg.role === 'user'
                    ? 'inline-block max-w-[85%] bg-cyan-900/40 text-cyan-200'
                    : 'block bg-neutral-800 text-neutral-200',
                ].join(' ')}>
                  <div style={{ whiteSpace: 'pre-line' }}>{msg.content}</div>
                  {msg.streaming && <span className="text-yellow-500 animate-pulse">▌</span>}
                  {msg.jobId && (
                    <div className="mt-1 text-neutral-500 text-xs">job: {msg.jobId}</div>
                  )}
                  {msg.pending && (
                    <PlanCard
                      preview={msg.pending.preview}
                      confirming={false}
                      onConfirm={() => handleConfirm(msg.pending!.token, msg.id)}
                      onCancel={() => handleCancel(msg.id)}
                    />
                  )}
                </div>
              )}
            </div>
          ))}

          {done && <CtaBanner />}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <div className="border-t-2 border-neutral-700 px-4 py-4 flex gap-3 bg-neutral-950 shrink-0">
          <input
            type="text"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') handleSend() }}
            disabled={sending || done}
            placeholder={done ? 'Demo complete' : 'Type or use the suggested prompt…'}
            className="flex-1 bg-neutral-900 border border-neutral-600 rounded-lg px-4 py-3 text-sm text-neutral-100 placeholder-neutral-500 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500/30 disabled:opacity-50"
          />
          <button
            onClick={handleSend}
            disabled={sending || done || !input.trim()}
            className="bg-cyan-700 hover:bg-cyan-600 disabled:opacity-40 text-white text-sm font-medium px-5 py-3 rounded-lg transition-colors shrink-0"
          >
            {sending ? '…' : 'Send'}
          </button>
        </div>
      </div>

      {/* Jobs side */}
      <div className="w-[420px] shrink-0 flex flex-col bg-neutral-950">
        <DemoJobPanel job={job} logs={logs} />
      </div>
    </div>
  )
}
