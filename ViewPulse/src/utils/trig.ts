/**
 * Trig.js - Trigonometric Mathematics & Harmonic Motion Engine
 * Provides pure trigonometric algorithms, sine/cosine wave generators,
 * polar coordinate transforms, and Fourier smoothing for modern data visualizations.
 */

export interface Point2D {
  x: number;
  y: number;
}

/**
 * Convert Polar coordinates (radius, angle in degrees) to 2D Cartesian (x, y)
 */
export function polarToCartesian(
  centerX: number,
  centerY: number,
  radius: number,
  angleInDegrees: number
): Point2D {
  const angleInRadians = ((angleInDegrees - 90) * Math.PI) / 180.0;
  return {
    x: centerX + radius * Math.cos(angleInRadians),
    y: centerY + radius * Math.sin(angleInRadians),
  };
}

/**
 * Generate SVG Path for a harmonic sinusoidal wave
 */
export function generateTrigWavePath(
  width: number,
  height: number,
  frequency: number = 2,
  amplitude: number = 20,
  phase: number = 0,
  samples: number = 60
): string {
  const centerY = height / 2;
  const step = width / samples;
  const points: string[] = [];

  for (let i = 0; i <= samples; i++) {
    const x = i * step;
    // Harmonic combination of fundamental sine + minor 2nd harmonic
    const theta = (x / width) * Math.PI * 2 * frequency + phase;
    const y = centerY + Math.sin(theta) * amplitude + Math.cos(theta * 2) * (amplitude * 0.25);
    points.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`);
  }

  return points.join(' ');
}

/**
 * Trigonometric Damped Harmonic Oscillator (Spring easing)
 * y(t) = e^(-decay * t) * cos(omega * t)
 */
export function trigDampedOscillator(t: number, decay: number = 4, omega: number = 12): number {
  const clampedT = Math.max(0, Math.min(1, t));
  return 1 - Math.exp(-decay * clampedT) * Math.cos(omega * clampedT);
}

/**
 * Smooth trigonometric curve interpolation through data points
 */
export function trigSmoothSpline(points: Point2D[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  let path = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;

  for (let i = 0; i < points.length - 1; i++) {
    const current = points[i];
    const next = points[i + 1];
    const prev = points[i - 1] || current;
    const nextNext = points[i + 2] || next;

    // Trigonometric Catmull-Rom tangent vectors
    const cp1x = current.x + (next.x - prev.x) / 6;
    const cp1y = current.y + (next.y - prev.y) / 6;
    const cp2x = next.x - (nextNext.x - current.x) / 6;
    const cp2y = next.y - (nextNext.y - current.y) / 6;

    path += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${next.x.toFixed(1)} ${next.y.toFixed(1)}`;
  }

  return path;
}
