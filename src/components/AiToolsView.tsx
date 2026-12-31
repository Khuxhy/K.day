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
    statusLabel: 'Connected',
    detail: '2h ago',
    lastActiveMs: null,
  },
];

function formatRelativeTime(ms: number | null): string | null {
  if (!ms) return null;
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h`;
  return `${Math.floor(diffSec / 86400)}d`;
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
      // Only show tools actually detected/used on this machine (like Muelle)
      setTools(
        items
          .filter((t) => t.detected)
          .sort((a, b) => (b.lastActiveMs ?? 0) - (a.lastActiveMs ?? 0)),
      );
    } catch {
      setTools([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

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
          aria-label="Refresh AI tools"
          className="rounded-lg p-1 text-muted transition hover:bg-surface-2 hover:text-text disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="k-scroll flex-1 space-y-1.5 overflow-y-auto px-3 py-3">
        {!loading && tools.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center text-[11.5px] text-muted">
            No active AI tools detected
          </div>
        ) : (
          tools.map((tool) => {
            const lastActive = formatRelativeTime(tool.lastActiveMs);
            return (
              <div
                key={tool.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface px-2.5 py-2"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      tool.signedIn ? 'bg-done' : 'bg-carry'
                    }`}
                  />
                  <span className="truncate text-[12px] font-medium text-text">
                    {tool.name}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {lastActive && (
                    <span className="text-[10.5px] text-muted">{lastActive}</span>
                  )}
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-medium ${
                      tool.signedIn
                        ? 'bg-done/15 text-done'
                        : 'bg-carry/15 text-carry'
                    }`}
                  >
                    {tool.statusLabel}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
