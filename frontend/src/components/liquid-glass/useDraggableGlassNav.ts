import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  DEFAULT_LENS_SPRING,
  DEFORM_SPRING,
  computeJellyDeformation,
  rubberBand,
  stepSpring,
  type SpringAxisState,
} from './springPhysics';

export interface LiquidGlassNavItem {
  id: string;
  label: string;
  ariaLabel?: string;
}

interface MeasuredSlot {
  id: string;
  x: number;
  width: number;
  centerX: number;
}

interface UseDraggableGlassNavOptions {
  items: LiquidGlassNavItem[];
  activeId: string;
  onSelect: (id: string) => void;
  reducedMotionOverride?: boolean;
}

/**
 * Physics & pointer interaction controller for the Liquid Glass draggable lens.
 * Updates DOM transforms directly via requestAnimationFrame (zero per-frame React state).
 */
export function useDraggableGlassNav({
  items,
  activeId,
  onSelect,
  reducedMotionOverride,
}: UseDraggableGlassNavOptions) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const lensRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const slotsRef = useRef<MeasuredSlot[]>([]);
  const containerSizeRef = useRef<{ width: number; height: number }>({ width: 0, height: 0 });

  const [lensSize, setLensSize] = useState<{ width: number; height: number }>({
    width: 72,
    height: 46,
  });
  const [isDragging, setIsDragging] = useState(false);
  const [isPressed, setIsPressed] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  // Sync OS reduced-motion media query
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setPrefersReducedMotion(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);

  const reducedMotion = reducedMotionOverride ?? prefersReducedMotion;

  // Physics axes kept outside React state for 60–120fps mutation
  const xSpringRef = useRef<SpringAxisState>({ value: 0, velocity: 0, target: 0 });
  const wSpringRef = useRef<SpringAxisState>({ value: 72, velocity: 0, target: 72 });
  const sxSpringRef = useRef<SpringAxisState>({ value: 1, velocity: 0, target: 1 });
  const sySpringRef = useRef<SpringAxisState>({ value: 1, velocity: 0, target: 1 });

  const rafIdRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const initializedRef = useRef<boolean>(false);

  const dragSessionRef = useRef<{
    active: boolean;
    hasMoved: boolean;
    pointerId: number;
    startClientX: number;
    startLensX: number;
    lastClientX: number;
    lastTimestamp: number;
    velocityX: number;
    pressedState: boolean;
    originItemId: string | null;
  }>({
    active: false,
    hasMoved: false,
    pointerId: -1,
    startClientX: 0,
    startLensX: 0,
    lastClientX: 0,
    lastTimestamp: 0,
    velocityX: 0,
    pressedState: false,
    originItemId: null,
  });

  const applyLensDom = useCallback(() => {
    const el = lensRef.current;
    if (!el) return;
    const x = xSpringRef.current.value;
    const w = wSpringRef.current.value;
    const sx = sxSpringRef.current.value;
    const sy = sySpringRef.current.value;

    el.style.width = `${w.toFixed(2)}px`;
    el.style.transform = `translate3d(${x.toFixed(2)}px, -50%, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;

    // Normalized light reflection offset along the lens surface [0%..100%]
    const trackW = Math.max(1, containerSizeRef.current.width);
    const centerPct = Math.max(5, Math.min(95, ((x + w / 2) / trackW) * 100));
    el.style.setProperty('--lg-light-x', `${centerPct.toFixed(1)}%`);
  }, []);

  const startLoop = useCallback(() => {
    if (rafIdRef.current !== null) return;
    lastTimeRef.current = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - lastTimeRef.current) / 1000));
      lastTimeRef.current = now;

      if (reducedMotion) {
        xSpringRef.current.value = xSpringRef.current.target;
        xSpringRef.current.velocity = 0;
        wSpringRef.current.value = wSpringRef.current.target;
        wSpringRef.current.velocity = 0;
        sxSpringRef.current.value = 1;
        sySpringRef.current.value = 1;
        applyLensDom();
        rafIdRef.current = null;
        return;
      }

      const dragging = dragSessionRef.current.active && dragSessionRef.current.hasMoved;
      const vx = dragging ? dragSessionRef.current.velocityX : xSpringRef.current.velocity;
      const deform = computeJellyDeformation(vx, dragSessionRef.current.pressedState);
      sxSpringRef.current.target = deform.scaleX;
      sySpringRef.current.target = deform.scaleY;

      // Direct tracking during active drag; spring solve otherwise
      let moving = false;
      if (!dragging) {
        moving = stepSpring(xSpringRef.current, dt, DEFAULT_LENS_SPRING) || moving;
      } else {
        // Light follow smoothing while dragging so cursor stays glued without jitter
        const diff = xSpringRef.current.target - xSpringRef.current.value;
        xSpringRef.current.value += diff * Math.min(1, dt * 36);
        moving = Math.abs(diff) > 0.08 || Math.abs(dragSessionRef.current.velocityX) > 2;
        dragSessionRef.current.velocityX *= Math.pow(0.04, dt);
      }

      moving = stepSpring(wSpringRef.current, dt, DEFAULT_LENS_SPRING) || moving;
      moving = stepSpring(sxSpringRef.current, dt, DEFORM_SPRING) || moving;
      moving = stepSpring(sySpringRef.current, dt, DEFORM_SPRING) || moving;

      applyLensDom();

      if (moving || dragSessionRef.current.active) {
        rafIdRef.current = requestAnimationFrame(tick);
      } else {
        rafIdRef.current = null;
      }
    };

    rafIdRef.current = requestAnimationFrame(tick);
  }, [applyLensDom, reducedMotion]);

  const findNearestSlot = useCallback((lensCenterX: number): MeasuredSlot | null => {
    const slots = slotsRef.current;
    if (slots.length === 0) return null;
    let best = slots[0];
    let bestDist = Math.abs(lensCenterX - best.centerX);
    for (let i = 1; i < slots.length; i++) {
      const dist = Math.abs(lensCenterX - slots[i].centerX);
      if (dist < bestDist) {
        best = slots[i];
        bestDist = dist;
      }
    }
    return best;
  }, []);

  const measureLayout = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const tRect = track.getBoundingClientRect();
    if (tRect.width <= 0 || tRect.height <= 0) return;

    containerSizeRef.current = { width: tRect.width, height: tRect.height };

    const measured: MeasuredSlot[] = [];
    for (const item of items) {
      const btn = itemRefs.current.get(item.id);
      if (!btn) continue;
      const bRect = btn.getBoundingClientRect();
      if (bRect.width <= 0) continue;
      const x = bRect.left - tRect.left;
      measured.push({
        id: item.id,
        x,
        width: bRect.width,
        centerX: x + bRect.width / 2,
      });
    }

    slotsRef.current = measured;
    const activeSlot = measured.find((s) => s.id === activeId) ?? measured[0];
    if (!activeSlot) return;

    const targetHeight = Math.max(36, Math.round(tRect.height - 6));
    setLensSize((prev) =>
      Math.abs(prev.width - Math.round(activeSlot.width)) > 1 ||
      Math.abs(prev.height - targetHeight) > 1
        ? { width: Math.round(activeSlot.width), height: targetHeight }
        : prev
    );

    if (!dragSessionRef.current.active) {
      xSpringRef.current.target = activeSlot.x;
      wSpringRef.current.target = activeSlot.width;

      if (!initializedRef.current) {
        initializedRef.current = true;
        xSpringRef.current.value = activeSlot.x;
        wSpringRef.current.value = activeSlot.width;
        applyLensDom();
      } else {
        startLoop();
      }
    }
  }, [items, activeId, applyLensDom, startLoop]);

  useLayoutEffect(() => {
    measureLayout();
  }, [measureLayout]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const onResize = () => measureLayout();
    window.addEventListener('resize', onResize);

    if (typeof ResizeObserver === 'undefined') {
      return () => window.removeEventListener('resize', onResize);
    }

    const observer = new ResizeObserver(measureLayout);
    observer.observe(track);
    return () => {
      window.removeEventListener('resize', onResize);
      observer.disconnect();
    };
  }, [measureLayout]);

  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, []);

  const setItemRef = useCallback((id: string) => (el: HTMLButtonElement | null) => {
    if (el) {
      itemRefs.current.set(id, el);
    } else {
      itemRefs.current.delete(id);
    }
  }, []);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const track = trackRef.current;
      const slots = slotsRef.current;
      if (!track || slots.length === 0) return;

      const tRect = track.getBoundingClientRect();
      const sortedByX = [...slots].sort((a, b) => a.x - b.x);
      const minX = sortedByX[0].x;
      const maxX = sortedByX[sortedByX.length - 1].x;

      const targetBtn = (e.target as HTMLElement)?.closest('button[data-nav-id]') as
        | HTMLButtonElement
        | null;
      const originItemId = targetBtn?.getAttribute('data-nav-id') ?? null;

      // Capture pointer on track to track smooth continuous drag even outside bar bounds
      const pointerLocalX = e.clientX - tRect.left;
      const currentW = wSpringRef.current.value;
      const lensLeft = xSpringRef.current.value;
      const pointerInsideLens =
        pointerLocalX >= lensLeft - 10 && pointerLocalX <= lensLeft + currentW + 10;

      dragSessionRef.current = {
        active: true,
        hasMoved: false,
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startLensX: pointerInsideLens
          ? lensLeft
          : Math.max(minX, Math.min(maxX, pointerLocalX - currentW / 2)),
        lastClientX: e.clientX,
        lastTimestamp: performance.now(),
        velocityX: 0,
        pressedState: true,
        originItemId,
      };

      setIsPressed(true);
      startLoop();

      const onPointerMove = (ev: PointerEvent) => {
        const session = dragSessionRef.current;
        if (!session.active || ev.pointerId !== session.pointerId) return;

        const dxTotal = ev.clientX - session.startClientX;
        if (!session.hasMoved && Math.abs(dxTotal) < 5) {
          return;
        }

        if (!session.hasMoved) {
          session.hasMoved = true;
          setIsDragging(true);
          // Re-anchor lens smoothly under finger/cursor when drag begins from another tab
          const freshLocalX = ev.clientX - track.getBoundingClientRect().left;
          const centered = freshLocalX - wSpringRef.current.value / 2;
          session.startLensX = Math.max(minX, Math.min(maxX, centered));
          session.startClientX = ev.clientX;
        }

        const now = performance.now();
        const dt = Math.max(0.004, (now - session.lastTimestamp) / 1000);
        const instantVx = (ev.clientX - session.lastClientX) / dt;
        session.velocityX = session.velocityX * 0.45 + instantVx * 0.55;
        session.lastClientX = ev.clientX;
        session.lastTimestamp = now;

        const rawX = session.startLensX + (ev.clientX - session.startClientX);
        let boundedX = rawX;
        if (rawX < minX) {
          boundedX = minX + rubberBand(rawX - minX, 42);
        } else if (rawX > maxX) {
          boundedX = maxX + rubberBand(rawX - maxX, 42);
        }

        xSpringRef.current.target = boundedX;
        const centerX = boundedX + wSpringRef.current.value / 2;
        const nearest = findNearestSlot(centerX);
        if (nearest) {
          wSpringRef.current.target = nearest.width;
          setPreviewId((prev) => (prev === nearest.id ? prev : nearest.id));
        }

        startLoop();
      };

      const onPointerEnd = (ev: PointerEvent) => {
        const session = dragSessionRef.current;
        if (!session.active || ev.pointerId !== session.pointerId) return;

        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerEnd);
        window.removeEventListener('pointercancel', onPointerEnd);

        const didDrag = session.hasMoved;
        const throwVx = Math.max(-900, Math.min(900, session.velocityX));
        session.active = false;
        session.hasMoved = false;
        session.pressedState = false;

        setIsDragging(false);
        setIsPressed(false);
        setPreviewId(null);

        if (didDrag) {
          // Project slight momentum before choosing final nearest slot so fast flicks feel crisp
          const projectedCenter =
            xSpringRef.current.value + wSpringRef.current.value / 2 + throwVx * 0.045;
          const targetSlot = findNearestSlot(projectedCenter);
          if (targetSlot) {
            xSpringRef.current.target = targetSlot.x;
            xSpringRef.current.velocity = throwVx * 0.35;
            wSpringRef.current.target = targetSlot.width;
            if (targetSlot.id !== activeId) {
              onSelect(targetSlot.id);
            }
          }
        } else if (session.originItemId) {
          const clickedSlot = slotsRef.current.find((s) => s.id === session.originItemId);
          if (clickedSlot) {
            xSpringRef.current.target = clickedSlot.x;
            wSpringRef.current.target = clickedSlot.width;
          }
          if (session.originItemId !== activeId) {
            onSelect(session.originItemId);
          }
        }

        startLoop();
      };

      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerEnd);
      window.addEventListener('pointercancel', onPointerEnd);
    },
    [activeId, findNearestSlot, onSelect, startLoop]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>, currentId: string) => {
      const slots = [...slotsRef.current].sort((a, b) => a.centerX - b.centerX);
      if (slots.length === 0) return;
      const idx = slots.findIndex((s) => s.id === currentId);
      if (idx === -1) return;

      let nextIdx: number | null = null;
      if (e.key === 'ArrowLeft') {
        nextIdx = (idx - 1 + slots.length) % slots.length;
      } else if (e.key === 'ArrowRight') {
        nextIdx = (idx + 1) % slots.length;
      } else if (e.key === 'Home') {
        const firstId = items[0]?.id;
        if (firstId) nextIdx = slots.findIndex((s) => s.id === firstId);
      } else if (e.key === 'End') {
        const lastId = items[items.length - 1]?.id;
        if (lastId) nextIdx = slots.findIndex((s) => s.id === lastId);
      }

      if (nextIdx !== null && nextIdx >= 0) {
        e.preventDefault();
        const target = slots[nextIdx];
        onSelect(target.id);
        itemRefs.current.get(target.id)?.focus();
      }
    },
    [items, onSelect]
  );

  return {
    trackRef,
    lensRef,
    setItemRef,
    lensSize,
    isDragging,
    isPressed,
    highlightedId: previewId ?? activeId,
    reducedMotion,
    handlePointerDown,
    handleKeyDown,
  };
}
