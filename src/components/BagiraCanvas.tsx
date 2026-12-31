import { useEffect, useRef, useState } from 'react';
import { isTauri } from '../lib/storage';
import type { FloatingPoseName } from '../lib/petEvents';

interface RenderedPetFrame {
  width: number;
  height: number;
  gridCells: number;
  rgba: number[];
}

const frameCache = new Map<string, ImageData>();

function frameCadenceMs(pose: FloatingPoseName): number {
  if (pose === 'coding') return 280;
  if (pose === 'celebrate' || pose === 'jump' || pose === 'charge') return 420;
  if (pose === 'meeting' || pose === 'lowbat' || pose === 'entertainment' || pose === 'glasses') {
    return 650;
  }
  if (pose === 'drink' || pose === 'snack' || pose === 'watch') return 550;
  return 1600; // Gentle sit/loaf/sleep blink & tail flick
}

async function fetchFrame(pose: FloatingPoseName, frame: 0 | 1): Promise<ImageData | null> {
  const key = `${pose}:${frame}`;
  const cached = frameCache.get(key);
  if (cached) return cached;
  if (!isTauri()) return null;

  try {
    const { invoke } = await import('@tauri-apps/api/core');
    const res = await invoke<RenderedPetFrame>('render_pet_frame', {
      pose,
      frame,
      scale: 2,
    });
    const clamped = new Uint8ClampedArray(res.rgba);
    const imgData = new ImageData(clamped, res.width, res.height);
    frameCache.set(key, imgData);
    return imgData;
  } catch {
    return null;
  }
}

export function BagiraCanvas({
  pose,
  size = 64,
  className = '',
}: {
  pose: FloatingPoseName;
  size?: number;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [frame, setFrame] = useState<0 | 1>(0);
  const [dims, setDims] = useState<{ w: number; h: number }>({ w: 72, h: 52 });

  // Cycle real Rust-rendered frame 0 <-> frame 1 at pose-specific cadence
  useEffect(() => {
    setFrame(0);
    const id = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      setFrame((prev) => (prev === 0 ? 1 : 0));
    }, frameCadenceMs(pose));
    return () => window.clearInterval(id);
  }, [pose]);

  // Fetch & blit pure-Rust BGRA pixel buffer onto crisp canvas
  useEffect(() => {
    let active = true;
    fetchFrame(pose, frame).then((imgData) => {
      if (!active || !imgData) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      if (canvas.width !== imgData.width || canvas.height !== imgData.height) {
        canvas.width = imgData.width;
        canvas.height = imgData.height;
        setDims({ w: imgData.width, h: imgData.height });
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.putImageData(imgData, 0, 0);
    });
    return () => {
      active = false;
    };
  }, [pose, frame]);

  const height = Math.round((size * dims.h) / dims.w);

  return (
    <canvas
      ref={canvasRef}
      width={dims.w}
      height={dims.h}
      aria-label={`Bagira BGRA buffer (${pose})`}
      className={className}
      style={{
        width: size,
        height,
        imageRendering: 'pixelated',
        filter: 'drop-shadow(0 2px 4px rgba(0, 0, 0, 0.35))',
      }}
    />
  );
}
