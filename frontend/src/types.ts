export interface Scenario {
  id: string
  title: string
  description: string
  step_count: number
}

export interface PlanStep {
  step: number
  tool: string
  command_str: string
}

export interface PlanPreview {
  plan: PlanStep[]
  step_count: number
}

export interface ChatResponse {
  reply: string
  pending_confirmation: boolean
  preview: PlanPreview | null
  confirm_token: string | null
  completed: boolean
}

export interface JobState {
  id: string
  status: 'queued' | 'running' | 'success' | 'failed' | 'cancelled'
  created_at: string
  plan: { step: number; tool: string; status: string }[]
}

export interface LogLine {
  id: number
  stream: 'stdout' | 'stderr' | 'system'
  line: string
}

export interface JobResult {
  reply: string
  next_step: number
  scenario_id: string
  is_last: boolean
}

export type MsgRole = 'user' | 'assistant' | 'system'

export interface Message {
  id: string
  role: MsgRole
  content: string
  streaming?: boolean
  pending?: { preview: PlanPreview; token: string }
  jobId?: string
}
