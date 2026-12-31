import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, RefreshCw, Sparkles } from 'lucide-react';
import { isDesktopApp } from '../lib/storage';

export interface QuotaWindow {
  title: string;
  minutes: number;
  usedPercent: number;
  leftPercent: number;
  resetsText: string | null;
}

export interface ActiveAiQuota {
  id: string;
  name: string;
  windows: QuotaWindow[];
}

const PREVIEW_QUOTAS: ActiveAiQuota[] = [
  {
    id: 'claude',
    name: 'Claude',
    windows: [
      { title: '5 h', minutes: 300, usedPercent: 38, leftPercent: 62, resetsText: '23:55' },
      { title: '7 d', minutes: 10080, usedPercent: 64, leftPercent: 36, resetsText: '04/01 12:00' },
    ],
  },
];

function barColor(usedPercent: number): string {
  if (usedPercent >= 90) return 'bg-danger';
  if (usedPercent >= 50) return 'bg-carry';
  return 'bg-done';
}

export function AiToolsView({ onBack }: { onBack: () => void }) {
  const [quotas, setQuotas] = useState<ActiveAiQuota[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async (force = false) => {
    setLoading(true);
    try {
      if (!isDesktopApp()) {
        setQuotas(PREVIEW_QUOTAS);
        return;
      }
      const { invoke } = await import('@tauri-apps/api/core');
      const items = await invoke<ActiveAiQuota[]>('get_ai_tools_status', { force });
      setQuotas(items);
    } catch {
      setQuotas([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh(false);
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
            AI Usage
          </span>
        </div>

        <button
          type="button"
          onClick={() => refresh(true)}
          disabled={loading}
          aria-label="Refresh AI usage"
          className="rounded-lg p-1 text-muted transition hover:bg-surface-2 hover:text-text disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="k-scroll flex-1 space-y-2 overflow-y-auto px-3 py-3">
        {!loading && quotas.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center text-[11.5px] text-muted">
            No active AI session limits right now
          </div>
        ) : (
          quotas.map((provider) => (
            <div
              key={provider.id}
              className="space-y-2 rounded-xl border border-border bg-surface px-3 py-2.5"
            >
              <div className="text-[12.5px] font-semibold text-text">{provider.name}</div>

              <div className="space-y-2">
                {provider.windows.map((w) => (
                  <div key={`${provider.id}-${w.title}`} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2 text-[11px]">
                      <span className="font-medium text-text">{w.title}</span>
                      <span className="text-muted">
                        <span className="font-semibold text-text">{w.leftPercent}% left</span>
                        {w.resetsText ? ` · resets ${w.resetsText}` : ''}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${barColor(w.usedPercent)}`}
                        style={{ width: `${Math.max(2, w.usedPercent)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
