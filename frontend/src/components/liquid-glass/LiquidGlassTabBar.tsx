import type { ComponentType } from 'react';
import { LiquidGlassLens } from './LiquidGlassLens';
import { useDraggableGlassNav, type LiquidGlassNavItem } from './useDraggableGlassNav';

export interface LiquidGlassTabItem extends LiquidGlassNavItem {
  icon: ComponentType<{ className?: string }>;
}

interface LiquidGlassTabBarProps {
  items: LiquidGlassTabItem[];
  activeId: string;
  onSelect: (id: string) => void;
  className?: string;
  ariaLabel?: string;
  reducedMotionOverride?: boolean;
  onDragStateChange?: (state: { isDragging: boolean; highlightedId: string }) => void;
}

/**
 * Apple iOS 26–inspired Draggable Liquid Glass Navigation Bar.
 * Supports click-to-move, continuous pointer dragging with jelly velocity deformation,
 * spring snapping to nearest item, RTL/LTR keyboard navigation, and reduced motion.
 */
export function LiquidGlassTabBar({
  items,
  activeId,
  onSelect,
  className = '',
  ariaLabel = 'ناوبری اصلی',
  reducedMotionOverride,
}: LiquidGlassTabBarProps) {
  const {
    trackRef,
    lensRef,
    setItemRef,
    lensSize,
    isDragging,
    isPressed,
    highlightedId,
    reducedMotion,
    handlePointerDown,
    handleKeyDown,
  } = useDraggableGlassNav({
    items,
    activeId,
    onSelect,
    reducedMotionOverride,
  });

  return (
    <nav
      aria-label={ariaLabel}
      className={`lg-glass-track rounded-full p-1 select-none ${className}`}
    >
      <div
        ref={trackRef}
        role="tablist"
        aria-label={ariaLabel}
        onPointerDown={handlePointerDown}
        className={`relative flex items-center justify-around gap-1 touch-none ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        <LiquidGlassLens
          lensRef={lensRef}
          width={lensSize.width}
          height={lensSize.height}
          isDragging={isDragging}
          isPressed={isPressed}
          reducedMotion={reducedMotion}
        />

        {items.map((item) => {
          const Icon = item.icon;
          const isActive = highlightedId === item.id;
          return (
            <button
              key={item.id}
              ref={setItemRef(item.id)}
              data-nav-id={item.id}
              type="button"
              role="tab"
              aria-selected={activeId === item.id}
              aria-label={item.ariaLabel ?? item.label}
              tabIndex={activeId === item.id ? 0 : -1}
              onKeyDown={(e) => handleKeyDown(e, item.id)}
              className={`lg-glass-tab relative z-20 flex flex-1 flex-col items-center justify-center gap-0.5 min-h-[46px] min-w-[44px] rounded-full px-2 py-1 text-[10px] font-bold transition-transform duration-150 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--apple-blue)] ${
                isActive ? 'lg-glass-tab-active scale-[1.03]' : ''
              }`}
            >
              <Icon className="h-4.5 w-4.5 pointer-events-none" />
              <span className="truncate pointer-events-none">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
