import React, { useId, useMemo } from 'react';
import { generateLensDisplacementMap, supportsSvgBackdropFilter } from './lensOptics';

interface LiquidGlassLensProps {
  lensRef: React.RefObject<HTMLDivElement | null>;
  width: number;
  height: number;
  isDragging: boolean;
  isPressed: boolean;
  reducedMotion: boolean;
}

/**
 * Optical Liquid Glass bubble renderer combining:
 * - SDF-derived SVG <feDisplacementMap> refraction + chromatic rim on Chromium
 * - Graceful multi-layer frosted specular lens fallback on Safari/Firefox
 */
export function LiquidGlassLens({
  lensRef,
  width,
  height,
  isDragging,
  isPressed,
  reducedMotion,
}: LiquidGlassLensProps) {
  const rawId = useId();
  const filterId = `lg-lens-filter-${rawId.replace(/:/g, '')}`;
  const svgSupported = useMemo(() => supportsSvgBackdropFilter(), []);

  const radius = Math.round(height / 2);
  const mapUrl = useMemo(() => {
    if (!svgSupported) return '';
    return generateLensDisplacementMap(width, height, radius, 14);
  }, [svgSupported, width, height, radius]);

  // Boost refraction scale slightly while pressed/moving for tactile liquid lens depth
  const displacementScale = reducedMotion ? 0 : isDragging ? 20 : isPressed ? 18 : 14;

  return (
    <>
      {svgSupported && mapUrl && (
        <svg
          width="0"
          height="0"
          aria-hidden="true"
          className="pointer-events-none absolute opacity-0"
        >
          <defs>
            <filter
              id={filterId}
              x="-5%"
              y="-5%"
              width="110%"
              height="110%"
              colorInterpolationFilters="sRGB"
            >
              <feImage
                href={mapUrl}
                x="0"
                y="0"
                width="100%"
                height="100%"
                preserveAspectRatio="none"
                result="lensMap"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="lensMap"
                scale={displacementScale}
                xChannelSelector="R"
                yChannelSelector="G"
                result="refracted"
              />
              <feGaussianBlur in="refracted" stdDeviation="0.45" result="softLens" />
            </filter>
          </defs>
        </svg>
      )}

      <div
        ref={lensRef}
        aria-hidden="true"
        data-dragging={isDragging ? 'true' : 'false'}
        data-pressed={isPressed ? 'true' : 'false'}
        style={
          svgSupported && mapUrl
            ? {
                backdropFilter: `url(#${filterId}) blur(2px) saturate(175%) brightness(1.06)`,
                WebkitBackdropFilter: `url(#${filterId}) blur(2px) saturate(175%) brightness(1.06)`,
              }
            : undefined
        }
        className={`lg-glass-bubble ${isDragging || isPressed ? 'lg-glass-bubble-active' : ''}`}
      >
        <span className="lg-glass-bubble-specular" />
        <span className="lg-glass-bubble-rim" />
      </div>
    </>
  );
}
