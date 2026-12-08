/**
 * Damped harmonic spring solver & velocity-reactive liquid jelly deformation math.
 */

export interface SpringConfig {
  stiffness: number;
  damping: number;
  mass: number;
}

export interface SpringAxisState {
  value: number;
  velocity: number;
  target: number;
}

export const DEFAULT_LENS_SPRING: SpringConfig = {
  stiffness: 360,
  damping: 27,
  mass: 1,
};

export const DEFORM_SPRING: SpringConfig = {
  stiffness: 420,
  damping: 24,
  mass: 1,
};

/**
 * Advances a 1D damped harmonic oscillator by `dt` seconds.
 */
export function stepSpring(
  axis: SpringAxisState,
  dt: number,
  config: SpringConfig = DEFAULT_LENS_SPRING
): boolean {
  const safeDt = Math.min(0.032, Math.max(0.001, dt));
  const displacement = axis.value - axis.target;
  const springForce = -config.stiffness * displacement;
  const dampingForce = -config.damping * axis.velocity;
  const acceleration = (springForce + dampingForce) / config.mass;

  axis.velocity += acceleration * safeDt;
  axis.value += axis.velocity * safeDt;

  const isSettled = Math.abs(axis.value - axis.target) < 0.08 && Math.abs(axis.velocity) < 0.5;
  if (isSettled) {
    axis.value = axis.target;
    axis.velocity = 0;
  }
  return !isSettled;
}

/**
 * Soft rubber-band resistance when dragging slightly past track boundaries.
 */
export function rubberBand(offset: number, limit: number, constant = 0.24): number {
  if (offset === 0 || limit <= 0) return 0;
  const abs = Math.abs(offset);
  const resisted = (abs * limit * constant) / (limit + abs * constant);
  return offset < 0 ? -resisted : resisted;
}

/**
 * Computes subtle squash & stretch scale multipliers driven by horizontal velocity
 * and press state, preserving optical area.
 */
export function computeJellyDeformation(
  vxPxPerSec: number,
  isPressed: boolean
): { scaleX: number; scaleY: number } {
  const normalizedSpeed = Math.min(1, Math.abs(vxPxPerSec) / 1400);
  const pressLift = isPressed ? 1.035 : 1;
  const stretch = normalizedSpeed * 0.14;
  const squash = normalizedSpeed * 0.085;

  return {
    scaleX: (1 + stretch) * pressLift,
    scaleY: (1 - squash) * (isPressed ? 1.025 : 1),
  };
}
