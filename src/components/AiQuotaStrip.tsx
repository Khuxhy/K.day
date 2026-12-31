import { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { isDesktopApp, triggerFloatingPet } from '../lib/storage';
import { evaluateAiUsageThreshold, type AiThreshold } from '../lib/petEvents';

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

function accentColor(leftPercent: number): string {
  if (leftPercent <= 10) return 'bg-danger';
  if (leftPercent <= 35) return 'bg-carry';
  return 'bg-done';
}

function shortLabel(title: string): string {
  if (title === '5 h') return '5h';
  if (title === '7 d') return '7d';
  if (title === '30 d') return '30d';
  return title;
}

const AI_NOTIFIED_STORAGE_KEY = 'kday-ai-notified-v1';

function loadNotifiedMap(): Map<string, Set<AiThreshold>> {
  const map = new Map<string, Set<AiThreshold>>();
  try {
    const raw = localStorage.getItem(AI_NOTIFIED_STORAGE_KEY);
    if (!raw) return map;
    const parsed = JSON.parse(raw) as Record<string, AiThreshold[]>;
    for (const [k, list] of Object.entries(parsed)) {
      if (Array.isArray(list)) map.set(k, new Set(list));
    }
  } catch {
    // Ignore storage issues
  }
  return map;
}

function saveNotifiedMap(map: Map<string, Set<AiThreshold>>) {
  try {
    const obj: Record<string, AiThreshold[]> = {};
    for (const [k, set] of map.entries()) {
      obj[k] = Array.from(set);
    }
    localStorage.setItem(AI_NOTIFIED_STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // Ignore storage issues
  }
}

export function AiQuotaStrip() {
  const [quotas, setQuotas] = useState<ActiveAiQuota[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const notifiedRef = useRef<Map<string, Set<AiThreshold>>>(loadNotifiedMap());

  const load = useCallback(async (force = false) => {
    if (!isDesktopApp()) return;
    if (force) setRefreshing(true);
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const items = await invoke<ActiveAiQuota[]>('get_ai_tools_status', { force });
      setQuotas(items);

      // Trigger floating Bagira ONCE per threshold per reset window (persisted across reloads!)
      let changed = false;
      for (const provider of items) {
        const primary = provider.windows[0];
        if (!primary) continue;
        const winKey = `${provider.id}:${primary.title}:${primary.resetsText ?? 'none'}`;
        let seen = notifiedRef.current.get(winKey);
        if (!seen) {
          seen = new Set<AiThreshold>();
          notifiedRef.current.set(winKey, seen);
        }
        const crossed = evaluateAiUsageThreshold(provider.name, primary.usedPercent, seen);
        if (crossed) {
          seen.add(crossed.threshold);
          changed = true;
          triggerFloatingPet(
            crossed.reaction.message,
            crossed.reaction.pose,
            crossed.reaction.durationMs,
          );
        }
      }
      if (changed) saveNotifiedMap(notifiedRef.current);
    } catch {
      // Quietly keep previous state on transient failure
    } finally {
      if (force) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!isDesktopApp()) return;
    load(false);
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') load(false);
    }, 5 * 60_000);
    return () => window.clearInterval(id);
  }, [load]);

  if (quotas.length === 0) return null;

  return (
    <div className="mx-3 mb-2 space-y-1.5 rounded-xl border border-border/80 bg-surface/75 px-2.5 py-2 backdrop-blur-sm">
      {quotas.map((provider) => (
        <div key={provider.id} className="flex items-center gap-2">
          <span className="shrink-0 text-[10px] font-semibold tracking-tight text-text/90">
            {provider.name}
          </span>

          <div className="flex min-w-0 flex-1 items-center gap-2">
            {provider.windows.slice(0, 2).map((w) => (
              <div
                key={`${provider.id}-${w.title}`}
                className="flex min-w-0 flex-1 items-center gap-1.5"
                title={`${w.title}: ${w.leftPercent}% left${w.resetsText ? ` · resets ${w.resetsText}` : ''}`}
              >
                <span className="shrink-0 text-[9.5px] font-medium text-muted">
                  {shortLabel(w.title)}
                </span>
                <div className="h-[3px] min-w-[20px] flex-1 overflow-hidden rounded-full bg-surface-2">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${accentColor(w.leftPercent)}`}
                    style={{ width: `${Math.max(3, w.leftPercent)}%` }}
                  />
                </div>
                <span className="shrink-0 tabular-nums text-[9.5px] font-semibold text-text/85">
                  {w.leftPercent}%
                </span>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => load(true)}
            disabled={refreshing}
            aria-label="Refresh AI quota"
            title="Refresh AI quota"
            className="shrink-0 rounded p-0.5 text-muted/70 transition hover:bg-surface-2 hover:text-text disabled:opacity-40"
          >
            <RefreshCw className={`h-2.5 w-2.5 ${refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>
      ))}
    </div>
  );
}
