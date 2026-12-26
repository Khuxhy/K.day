import { useMemo } from 'react';

const COLORS = ['var(--k-accent)', 'var(--k-done)', 'var(--k-carry)', '#ff8a65', '#c084fc', '#38bdf8'];

export function ConfettiBurst({ triggerKey }: { triggerKey: number }) {
  const pieces = useMemo(() => {
    if (!triggerKey) return [];
    return Array.from({ length: 18 }, (_, i) => {
      const angle = (Math.PI * 2 * i) / 18 + (Math.random() - 0.5) * 0.4;
      const dist = 55 + Math.random() * 65;
      return {
        id: `${triggerKey}-${i}`,
        dx: `${Math.cos(angle) * dist}px`,
        dy: `${Math.sin(angle) * dist - 20}px`,
        rot: `${Math.round((Math.random() - 0.5) * 540)}deg`,
        color: COLORS[i % COLORS.length],
        size: 5 + Math.round(Math.random() * 4),
      };
    });
  }, [triggerKey]);

  if (!triggerKey || pieces.length === 0) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center overflow-hidden">
      {pieces.map((p) => (
        <span
          key={p.id}
          className="animate-k-confetti absolute rounded-[2px]"
          style={
            {
              width: p.size,
              height: p.size,
              backgroundColor: p.color,
              '--dx': p.dx,
              '--dy': p.dy,
              '--rot': p.rot,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
