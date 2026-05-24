import type { Scenario, ChatResponse, JobState, LogLine, JobResult } from '../types'

const BASE = '/api/demo'

async function _json<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }))
    throw new Error(String(err.detail))
  }
  return res.json()
}

export async function fetchScenarios(): Promise<Scenario[]> {
  return _json(await fetch(`${BASE}/scenarios`))
}

export async function sendChat(scenarioId: string, step: number, message: string): Promise<ChatResponse> {
  return _json(await fetch(`${BASE}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scenario_id: scenarioId, step, message }),
  }))
}

export async function confirmPlan(token: string): Promise<{ job_ids: string[] }> {
  return _json(await fetch(`${BASE}/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ confirm_token: token }),
  }))
}

export async function fetchJob(jobId: string): Promise<JobState> {
  return _json(await fetch(`${BASE}/jobs/${jobId}`))
}

export async function fetchLogs(jobId: string, sinceId = 0): Promise<LogLine[]> {
  return _json(await fetch(`${BASE}/jobs/${jobId}/logs?since_id=${sinceId}`))
}

export async function fetchResult(jobId: string): Promise<JobResult> {
  return _json(await fetch(`${BASE}/jobs/${jobId}/result`))
}
