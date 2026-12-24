export type SceneState = "loading" | "healthy" | "alert";
export type MonitorId =
  | "system"
  | "link"
  | "runtime"
  | "events"
  | "logs"
  | "traces"
  | "usage"
  | "memory"
  | "deploy"
  | "control";
export type MonitorSeverity = "normal" | "attention" | "alert";
export type ControlAction = "start" | "restart" | "stop";
export type ConsoleActorRole = "admin" | "viewer";
export type RequestState = "idle" | "requesting" | "success" | "failure";
export type LogConnectionState =
  "connecting" | "open" | "reconnecting" | "closed";

export interface RuntimeStatus {
  provider: string | null;
  model: string | null;
  guild_count: number | null;
  latency_ms: number | null;
}

export interface RuntimeEvent {
  at: string | null;
  event: string | null;
  [key: string]: unknown;
}

export interface BotStatus {
  online: boolean;
  pid: number | null;
  memory_mb: number | null;
  cpu_percent: number | null;
  uptime_seconds: number | null;
  runtime: RuntimeStatus | null;
  events: RuntimeEvent[];
  events_error: string | null;
}

export interface LogsResponse {
  logs: string[];
}

export type SourceStatus = "HEALTHY" | "STALE" | "UNAVAILABLE";

export interface TelemetryCoverage {
  mode: "retained" | "legacy_tail";
  retention_days: number;
  collection_started_at: string | null;
  oldest_at: string | null;
  newest_at: string | null;
  truncated: boolean;
  history_limited: boolean;
  cleanup_pending: boolean;
}

export interface TraceRecord {
  at?: string;
  turn_id?: string;
  event?: string;
  operation?: string;
  status?: string;
  provider?: string;
  model?: string;
  routing?: { web?: boolean; tier?: string };
  latency_ms?: number;
  tokens?: { input?: number; output?: number; total?: number };
  web_search_calls?: number;
  memory_lifecycle?: string;
  error_type?: string | null;
}

export interface TracesResponse {
  coverage?: TelemetryCoverage;
  source_status: SourceStatus;
  source: {
    status: SourceStatus;
    last_success_at: string | null;
    error_code: string | null;
  };
  traces: TraceRecord[];
  next_cursor: string | null;
}

export interface UsageGroup {
  provider?: string;
  model?: string;
  calls: number;
  errors: number;
  total_tokens: number;
  unknown_token_calls?: number;
  success_rate: number;
  p50_latency_ms: number | null;
  p95_latency_ms: number | null;
}

export interface UsageResponse {
  coverage?: TelemetryCoverage;
  source_status: SourceStatus;
  source: {
    status: SourceStatus;
    last_success_at: string | null;
    error_code: string | null;
  };
  group_by: "provider" | "model";
  groups: UsageGroup[];
}
export interface MemoryItem {
  id: number;
  owner_id: string;
  kind: string;
  disclosure: string;
  confidence: number;
  created_at: string;
}
export interface MemoryResponse {
  source_status: SourceStatus;
  memory: MemoryItem[];
  next_cursor: number | null;
}

export interface MemoryDetailResponse {
  source_status: SourceStatus;
  source: TracesResponse["source"];
  memory: Omit<MemoryItem, "created_at"> & {
    content: string;
    owner_type: string;
    origin_realm: string;
    origin_channel_id: string;
    origin_public_at_capture: boolean;
    status: string;
    superseded_by: number | null;
    created_at: string | null;
    updated_at: string | null;
    usage_state: "shadow_only";
    sources: {
      message_id: string;
      turn_id: string | null;
      message_url: string | null;
    }[];
  };
}

export interface MemoryEvaluationResponse {
  checked_at: string;
  source: TracesResponse["source"];
  evaluation: {
    source_status: "HEALTHY" | "UNAVAILABLE";
    items: {
      total: number;
      active: number;
      superseded: number;
      deleted: number;
      other_status: number;
    };
    provenance: {
      active_message_linked: number;
      active_turn_linked: number;
    };
    observation: {
      first_item_at: string | null;
      last_item_at: string | null;
      elapsed_days: number;
    };
    readiness: {
      minimum_active_items: number;
      minimum_days: number;
      ready_for_metadata_review: boolean;
      reasons: string[];
    };
  };
}

export interface ConsoleActor {
  id: string;
  role: ConsoleActorRole;
}

export interface ConsoleAuthStatus {
  oauth_enabled: boolean;
  actor: ConsoleActor | null;
}

export type DeploymentStatus =
  "queued" | "running" | "succeeded" | "failed" | "stale" | "unknown";

export interface DeploymentCheck {
  name: string;
  status: "passed" | "failed" | "skipped" | "unknown";
  at: string;
  detail: string | null;
}

export interface DeploymentRecord {
  schema_version: 1;
  deployment_id: string;
  component: string;
  target_revision: string | null;
  running_revision: string | null;
  status: DeploymentStatus;
  phase: string;
  started_at: string | null;
  finished_at: string | null;
  verified_at: string | null;
  checks: DeploymentCheck[];
  previous_revision: string | null;
  log_ref: string | null;
  error: string | null;
}

export interface DeploymentsResponse {
  console?: DeploymentRecord;
  deployments: DeploymentRecord[];
}

export type RuntimeSettingKind =
  | "bool"
  | "int"
  | "prefixes"
  | "string"
  | "channel_ids"
  | "number"
  | "context_policy";
export type RuntimeSettingSource = "db" | "startup";

export interface SettingsGuild {
  id: string;
  name: string;
  channels: { id: string; name: string }[];
}
export type StartupValue = string | number | boolean;
export interface StartupField {
  key: string;
  label: string;
  kind: string;
  minimum: number | null;
  maximum: number | null;
  options: string[];
  default: StartupValue;
  current: StartupValue;
  saved: StartupValue;
}
export type ContentKind = "instruction" | "world_fact" | "interpretation";
export interface ConsoleContent {
  id: string;
  text?: string;
  content?: string;
  keywords?: string[];
  subjects?: string[];
  awareness?: string;
  timeline?: string;
  enabled: boolean;
}
export interface StartupSettings {
  can_manage_sensitive?: boolean;
  credentials: {
    provider: string;
    current: boolean;
    saved: boolean;
    changed: boolean;
  }[];
  applied_revision: string;
  saved_revision: string | null;
  operation: {
    request_id: string;
    revision: string;
    state:
      "applying" | "applied" | "recovering" | "recovered" | "recovery_failed";
  } | null;
  groups: { name: string; fields: StartupField[] }[];
}

export interface RuntimeSetting {
  key: string;
  env_name: string;
  value: boolean | number | string | string[];
  display_value: string;
  source: RuntimeSettingSource;
  kind: RuntimeSettingKind;
  minimum: number | null;
  maximum: number | null;
  empty_allowed: boolean;
}

export interface RuntimeSettingsResponse {
  settings: RuntimeSetting[];
}

export interface PolicySetting {
  scope: string;
  memory_override: string;
  memory_effective: string;
  memory_source: string;
  chatlog_override: string;
  chatlog_effective: string;
  chatlog_source: string;
  capture_override: string;
  capture_effective: string;
  capture_source: string;
}

export interface PolicySettingsResponse {
  policies: PolicySetting[];
}

export interface RuntimeSettingWriteResult {
  key: string;
  env_name: string;
  value: RuntimeSetting["value"];
  display_value: string;
  source: RuntimeSettingSource;
  changed_at: string | null;
}

export type RuntimeConfigAuditActor = "console" | "discord" | "system";
export type RuntimeConfigAuditAction =
  "runtime_config.set" | "runtime_config.reset";
export type RuntimeConfigAuditOutcome = "success" | "failure";

export interface RuntimeConfigAuditEvent {
  id: string;
  occurred_at: string;
  actor_kind: RuntimeConfigAuditActor;
  actor_id: string;
  action: RuntimeConfigAuditAction;
  target: string;
  outcome: RuntimeConfigAuditOutcome;
  request_id: string | null;
}

export interface RuntimeConfigAuditResponse {
  events: RuntimeConfigAuditEvent[];
}

export interface MonitorStatus {
  id: MonitorId;
  label: string;
  severity: MonitorSeverity;
  summary: string;
  badge?: number;
}

export interface ControlResult {
  action: ControlAction;
  state: RequestState;
  message: string;
}

export type PostCheckState = "idle" | "pending" | "healthy" | "failed";

export interface OperationRecord {
  id: string;
  kind: ControlAction;
  requestedAt: string;
  result: Exclude<RequestState, "idle" | "requesting">;
  postCheck: Exclude<PostCheckState, "idle">;
  relatedMonitor: "control";
}

export interface PersistentOperationRecord {
  operation_id: string;
  kind: string;
  actor_kind: string;
  actor_id: string;
  request_id: string;
  requested_at: string;
  completed_at: string;
  result: "success" | "failure";
  post_check: "healthy" | "failed";
  service_state: string;
  error: string | null;
}
