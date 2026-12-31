import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, RefreshCw, Sparkles } from 'lucide-react';
import { isDesktopApp } from '../lib/storage';

export interface AiToolStatus {
  id: string;
  name: string;
  detected: boolean;
  signedIn: boolean;
  statusLabel: string;
  detail: string;
  lastActiveMs: number | null;
}

const PREVIEW_TOOLS: AiToolStatus[] = [
  {
    id: 'claude',
    name: 'Claude Code',
    detected: true,
    signedIn: true,
    statusLabel: 'Preview',
    detail: 'Run desktop app to scan ~/.claude',
    lastActiveMs: null,
  },
  {
    id: 'codex',
    name: 'Codex',
    detected: false,
    signedIn: false,
    statusLabel: 'Preview',
    detail: 'Run desktop app to scan ~/.codex',
    lastActiveMs: null,
  },
  {
    id: 'cursor',
    name: 'Cursor',
    detected: false,
    signedIn: false,
    statusLabel: 'Preview',
    detail: 'Run desktop app to scan Cursor data',
    lastActiveMs: null,
  },
  {
    id: 'antigravity',
    name: 'Antigravity',
    detected: false,
    signedIn: false,
    statusLabel: 'Preview',
    detail: 'Run desktop app to scan ~/.gemini/antigravity',
    lastActiveMs: null,
  },
  {
    id: 'gemini',
    name: 'Gemini CLI',
    detected: false,
    signedIn: false,
    statusLabel: 'Preview',
    detail: 'Run desktop app to scan ~/.gemini',
    lastActiveMs: null,
  },
  {
    id: 'glm',
    name: 'Z.ai GLM',
    detected: false,
    signedIn: false,
    statusLabel: 'Preview',
    detail: 'Checks ZAI_API_KEY / OpenCode auth.json',
    lastActiveMs: null,
  },
];

function formatRelativeTime(ms: number | null): string | null {
  if (!ms) return null;
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

export function AiToolsView({ onBack }: { onBack: () => void }) {
  const [tools, setTools] = useState<AiToolStatus[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      if (!isDesktopApp()) {
        setTools(PREVIEW_TOOLS);
        return;
      }
      const { invoke } = await import('@tauri-apps/api/core');
      const items = await invoke<AiToolStatus[]>('get_ai_tools_status');
      setTools(items);
    } catch {
      setTools(PREVIEW_TOOLS);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const detectedCount = tools.filter((t) => t.detected).length;

  return (
    <div className="animate-k-fade-up flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-border px-3 py-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="rounded-lg p-1 text-muted transition hover:bg-surface-2 hover:text-text"
            aria-label="Back"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-text">
            <Sparkles className="h-3.5 w-3.5 text-accent" />
            AI Tools
          </span>
        </div>

        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          aria-label="Refresh AI tool status"
          className="rounded-lg p-1 text-muted transition hover:bg-surface-2 hover:text-text disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="k-scroll flex-1 space-y-2 overflow-y-auto px-3 py-3">
        <p className="text-[11px] leading-relaxed text-muted">
          Local-first status for {detectedCount}/{tools.length} detected coding tools. Tokens and
          API keys are never read out or sent anywhere.
        </p>

        {tools.map((tool) => {
          const lastActive = formatRelativeTime(tool.lastActiveMs);
          return (
            <div
              key={tool.id}
              className="rounded-xl border border-border bg-surface px-2.5 py-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      tool.signedIn
                        ? 'bg-done'
                        : tool.detected
                          ? 'bg-carry'
                          : 'bg-muted/40'
                    }`}
                  />
                  <span className="truncate text-[12px] font-medium text-text">
                    {tool.name}
                  </span>
                </div>
                <span
                  className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-medium ${
                    tool.signedIn
                      ? 'bg-done/15 text-done'
                      : tool.detected
                        ? 'bg-carry/15 text-carry'
                        : 'bg-surface-2 text-muted'
                  }`}
                >
                  {tool.statusLabel}
                </span>
              </div>

              <div className="mt-1 flex items-center justify-between gap-2 text-[10.5px] text-muted">
                <span className="truncate">{tool.detail}</span>
                {lastActive && <span className="shrink-0">{lastActive}</span>}
              </div>
            </div>
          );
        })}

        <p className="pt-1 text-[10px] leading-relaxed text-muted/80">
          Note: Exact live quota percentages are only shown when a provider exposes local,
          non-secret usage metadata.
        </p>
      </div>
    </div>
  );
}
