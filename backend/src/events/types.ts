
export type EventType =
  | "call.queued"
  | "call.ringing"
  | "call.answered"
  | "call.ended"
  | "agent.status_changed";

export type AgentStatus =
  | "available"
  | "on_call"
  | "break"
  | "offline";

export type CallStatus =
  | "queued"
  | "ringing"
  | "answered"
  | "completed"
  | "abandoned";

export interface EventData {
  from?: string;
  queue?: string;
  reason?: string;
  status?: AgentStatus;
  [key: string]: unknown;
}

export interface WebhookEvent {
  event_id: string;
  run_id: string;
  type: string;
  occurred_at: string;
  call_id?: string;
  agent_id?: string;
  data?: EventData;
}

export interface CallRecord {
  run_id: string;
  call_id: string;
  status: CallStatus;
  from_number?: string;
  queue?: string;
  agent_id?: string;
  queued_at?: string;
  ringing_at?: string;
  answered_at?: string;
  ended_at?: string;
  end_reason?: string;
}

export interface AgentRecord {
  run_id: string;
  agent_id: string;
  status: AgentStatus;
  updated_at: string;
}

export interface WebhookResponse {
  success: boolean;
  message?: string;
}
