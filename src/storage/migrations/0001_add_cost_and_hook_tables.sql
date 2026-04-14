-- src/storage/migrations/0001_add_cost_and_hook_tables.sql

CREATE TABLE IF NOT EXISTS session_costs (
  session_id TEXT NOT NULL,
  model TEXT NOT NULL,
  input_tokens INTEGER DEFAULT 0,
  output_tokens INTEGER DEFAULT 0,
  cache_read_tokens INTEGER DEFAULT 0,
  cache_write_tokens INTEGER DEFAULT 0,
  web_search_requests INTEGER DEFAULT 0,
  total_cost_usd TEXT DEFAULT '0',
  api_duration_ms INTEGER DEFAULT 0,
  tool_duration_ms INTEGER DEFAULT 0,
  lines_added INTEGER DEFAULT 0,
  lines_removed INTEGER DEFAULT 0,
  updated_at TEXT,
  PRIMARY KEY (session_id, model)
);

CREATE TABLE IF NOT EXISTS hook_log (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  event TEXT NOT NULL,
  hook_type TEXT NOT NULL,
  matcher TEXT,
  result_json TEXT,
  duration_ms INTEGER,
  created_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_session_costs_session ON session_costs(session_id);
CREATE INDEX IF NOT EXISTS idx_hook_log_session ON hook_log(session_id);
CREATE INDEX IF NOT EXISTS idx_hook_log_event ON hook_log(event);
