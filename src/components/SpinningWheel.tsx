import React, {
  useEffect,
  useRef,
  useImperativeHandle,
  forwardRef,
  useCallback,
  useState,
} from 'react';
import { WHEEL_WEDGES, WheelWedge } from '../data/wheelConfig';
import { soundEngine } from '../utils/soundEngine';

export interface SpinningWheelHandle {
  spin: (power?: number) => void;
  stop: () => void;
}

interface SpinningWheelProps {
  canSpin: boolean;
  onSpinStart: () => void;
  onSpinComplete: (wedge: WheelWedge) => void;
  autoMode?: boolean;
  size?: number;
}

const WEDGE_COUNT = WHEEL_WEDGES.length;
const SLICE_ANGLE = (Math.PI * 2) / WEDGE_COUNT;
const POINTER_ANGLE = -Math.PI / 2; // Top 12 o'clock

function normalizeAngle(angle: number): number {
  const twoPi = Math.PI * 2;
  return ((angle % twoPi) + twoPi) % twoPi;
}

function getWedgeAtRotation(rotation: number): WheelWedge {
  // Wedge i spans [rotation + i*SLICE_ANGLE, rotation + (i+1)*SLICE_ANGLE]
  const relative = normalizeAngle(POINTER_ANGLE - rotation);
  const index = Math.floor(relative / SLICE_ANGLE) % WEDGE_COUNT;
  return WHEEL_WEDGES[index];
}

export const SpinningWheel = forwardRef<SpinningWheelHandle, SpinningWheelProps>(
  ({ canSpin, onSpinStart, onSpinComplete }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);

    // Physics state in refs for smooth 60fps animation without React re-renders
    const rotationRef = useRef<number>(0.13); // slight initial offset away from peg
    const velocityRef = useRef<number>(0);
    const isSpinningRef = useRef<boolean>(false);
    const flapperAngleRef = useRef<number>(0);
    const flapperVelRef = useRef<number>(0);
    const lastPegIndexRef = useRef<number>(-1);
    const rafRef = useRef<number | null>(null);
    const lastTimeRef = useRef<number>(0);
    const canvasSizeRef = useRef<number>(380);
    const [canvasSize, setCanvasSize] = useState<number>(380);

    // Drag-to-spin refs
    const isDraggingRef = useRef<boolean>(false);
    const dragStartAngleRef = useRef<number>(0);
    const dragLastAngleRef = useRef<number>(0);
    const dragLastTimeRef = useRef<number>(0);
    const dragAngularVelRef = useRef<number>(0);
    const [isDraggingUI, setIsDraggingUI] = useState(false);

    // Keep latest callbacks in refs
    const onSpinStartRef = useRef(onSpinStart);
    const onSpinCompleteRef = useRef(onSpinComplete);
    const canSpinRef = useRef(canSpin);
    onSpinStartRef.current = onSpinStart;
    onSpinCompleteRef.current = onSpinComplete;
    canSpinRef.current = canSpin;

    const drawWheel = useCallback(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = window.devicePixelRatio || 1;
      const cssSize = canvasSizeRef.current;
      const pixelSize = Math.round(cssSize * dpr);

      if (canvas.width !== pixelSize || canvas.height !== pixelSize) {
        canvas.width = pixelSize;
        canvas.height = pixelSize;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, cssSize, cssSize);

      const cx = cssSize / 2;
      const cy = cssSize / 2 + 8; // slightly lowered to give top pointer breathing room
      const outerRadius = cssSize * 0.455;
      const wheelRadius = outerRadius * 0.94;
      const innerRadius = wheelRadius * 0.21;
      const rotation = rotationRef.current;

      // Ambient studio drop shadow under wheel
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy + 4, outerRadius + 4, 0, Math.PI * 2);
      ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
      ctx.shadowBlur = 24;
      ctx.fillStyle = '#050B1B';
      ctx.fill();
      ctx.restore();

      // Outer brushed gold bezel ring
      const outerGrad = ctx.createLinearGradient(
        cx - outerRadius,
        cy - outerRadius,
        cx + outerRadius,
        cy + outerRadius
      );
      outerGrad.addColorStop(0, '#FDE69A');
      outerGrad.addColorStop(0.35, '#C88E26');
      outerGrad.addColorStop(0.7, '#7C4F0D');
      outerGrad.addColorStop(1, '#F5C451');

      ctx.beginPath();
      ctx.arc(cx, cy, outerRadius, 0, Math.PI * 2);
      ctx.fillStyle = outerGrad;
      ctx.fill();

      // Dark studio inner rim
      ctx.beginPath();
      ctx.arc(cx, cy, wheelRadius + 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#071128';
      ctx.fill();

      // Draw all 24 wedges
      for (let i = 0; i < WEDGE_COUNT; i++) {
        const wedge = WHEEL_WEDGES[i];
        const startAngle = rotation + i * SLICE_ANGLE;
        const endAngle = startAngle + SLICE_ANGLE;
        const midAngle = startAngle + SLICE_ANGLE / 2;

        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, wheelRadius, startAngle, endAngle);
        ctx.closePath();

        if (wedge.isTopValue) {
          const g = ctx.createRadialGradient(cx, cy, innerRadius, cx, cy, wheelRadius);
          g.addColorStop(0, '#B97812');
          g.addColorStop(0.55, '#F5BD38');
          g.addColorStop(1, '#FFF1A8');
          ctx.fillStyle = g;
        } else if (wedge.type === 'free_spin') {
          const g = ctx.createRadialGradient(cx, cy, innerRadius, cx, cy, wheelRadius);
          g.addColorStop(0, '#047857');
          g.addColorStop(0.6, '#00C2B8');
          g.addColorStop(1, '#6EE7B7');
          ctx.fillStyle = g;
        } else {
          ctx.fillStyle = wedge.bgColor;
        }
        ctx.fill();

        // Crisp subtle metallic divider lines
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = 1.25;
        ctx.stroke();

        // Subtle inner rim depth vignette per wedge
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(midAngle);

        const isSpecialText =
          wedge.type === 'bankrupt' ||
          wedge.type === 'lose_turn' ||
          wedge.type === 'free_spin';

        const fontSize = isSpecialText
          ? Math.max(9.5, Math.round(wheelRadius * 0.068))
          : wedge.isTopValue
          ? Math.max(12, Math.round(wheelRadius * 0.095))
          : Math.max(11, Math.round(wheelRadius * 0.088));

        ctx.font = `700 ${fontSize}px "Oswald", sans-serif`;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';

        // Legibility shadow on colored wedges
        if (wedge.textColor === '#FFFFFF' || wedge.textColor === '#F8FAFC') {
          ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
          ctx.shadowBlur = 3;
          ctx.shadowOffsetX = 0.5;
          ctx.shadowOffsetY = 1;
        } else {
          ctx.shadowColor = 'transparent';
          ctx.shadowBlur = 0;
        }

        ctx.fillStyle = wedge.textColor;
        const textRadius = wheelRadius - Math.max(11, wheelRadius * 0.075);
        ctx.fillText(wedge.label, textRadius, 0.5);
        ctx.restore();
      }

      // Subtle glossy top-studio sheen over wheel
      const sheen = ctx.createRadialGradient(
        cx - wheelRadius * 0.25,
        cy - wheelRadius * 0.35,
        wheelRadius * 0.05,
        cx,
        cy,
        wheelRadius
      );
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
      sheen.addColorStop(0.55, 'rgba(255, 255, 255, 0.02)');
      sheen.addColorStop(1, 'rgba(0, 0, 0, 0.22)');
      ctx.beginPath();
      ctx.arc(cx, cy, wheelRadius, 0, Math.PI * 2);
      ctx.fillStyle = sheen;
      ctx.fill();

      // Draw 24 metallic brass pegs between wedges
      const pegRadius = Math.max(2.6, wheelRadius * 0.019);
      const pegOrbit = wheelRadius - 2.5;
      for (let i = 0; i < WEDGE_COUNT; i++) {
        const pegAngle = rotation + i * SLICE_ANGLE;
        const px = cx + Math.cos(pegAngle) * pegOrbit;
        const py = cy + Math.sin(pegAngle) * pegOrbit;

        ctx.beginPath();
        ctx.arc(px, py, pegRadius + 0.8, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fill();

        const pegGrad = ctx.createRadialGradient(
          px - pegRadius * 0.35,
          py - pegRadius * 0.35,
          0.3,
          px,
          py,
          pegRadius
        );
        pegGrad.addColorStop(0, '#FFF8D6');
        pegGrad.addColorStop(0.55, '#EAB308');
        pegGrad.addColorStop(1, '#713F12');

        ctx.beginPath();
        ctx.arc(px, py, pegRadius, 0, Math.PI * 2);
        ctx.fillStyle = pegGrad;
        ctx.fill();
      }

      // Center Hub (Brushed Gold + Deep Navy Medallion)
      ctx.beginPath();
      ctx.arc(cx, cy, innerRadius + 4, 0, Math.PI * 2);
      ctx.fillStyle = outerGrad;
      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = 10;
      ctx.fill();
      ctx.shadowBlur = 0;

      const hubGrad = ctx.createRadialGradient(
        cx - innerRadius * 0.25,
        cy - innerRadius * 0.25,
        2,
        cx,
        cy,
        innerRadius
      );
      hubGrad.addColorStop(0, canSpinRef.current ? '#1E3A8A' : '#0F1F4A');
      hubGrad.addColorStop(1, '#060D20');

      ctx.beginPath();
      ctx.arc(cx, cy, innerRadius, 0, Math.PI * 2);
      ctx.fillStyle = hubGrad;
      ctx.fill();

      ctx.strokeStyle = '#F5B942';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Hub center label
      ctx.fillStyle = canSpinRef.current ? '#FFE08A' : '#64748B';
      ctx.font = `700 ${Math.max(11, Math.round(innerRadius * 0.42))}px "Oswald", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isSpinningRef.current ? '•••' : 'SPIN', cx, cy + 1);

      // Top Pointer / Flapper at 12 o'clock
      const mountY = cy - outerRadius - 3;
      const pointerLen = Math.max(24, wheelRadius * 0.16);
      const pointerHalfW = Math.max(9, wheelRadius * 0.056);

      ctx.save();
      ctx.translate(cx, mountY);
      ctx.rotate(flapperAngleRef.current);

      // Pointer shadow
      ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 3;

      // Pointer body (gold + crimson broadcast arrow)
      ctx.beginPath();
      ctx.moveTo(0, pointerLen);
      ctx.lineTo(-pointerHalfW, -2);
      ctx.lineTo(0, -7);
      ctx.lineTo(pointerHalfW, -2);
      ctx.closePath();

      const pGrad = ctx.createLinearGradient(0, -6, 0, pointerLen);
      pGrad.addColorStop(0, '#FFE48F');
      pGrad.addColorStop(0.45, '#F5B942');
      pGrad.addColorStop(1, '#DC2626');
      ctx.fillStyle = pGrad;
      ctx.fill();

      ctx.strokeStyle = '#FFFDF5';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Pointer pivot rivet
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.arc(0, -1, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = '#0B1633';
      ctx.fill();
      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.restore();
      ctx.restore();
    }, []);

    // Physics step loop
    const stepPhysics = useCallback(
      (timestamp: number) => {
        if (!lastTimeRef.current) lastTimeRef.current = timestamp;
        const dt = Math.min(0.05, (timestamp - lastTimeRef.current) / 1000);
        lastTimeRef.current = timestamp;

        let needsNextFrame = false;

        if (isSpinningRef.current) {
          needsNextFrame = true;

          // Advance angle
          rotationRef.current += velocityRef.current * dt;

          // Smooth realistic friction curve (exponential drag + slight low-speed bearing drag)
          const speed = Math.abs(velocityRef.current);
          const sign = velocityRef.current >= 0 ? 1 : -1;
          const expDrag = Math.pow(0.56, dt); // smooth deceleration over ~3.2-4.8s
          const linearDrag = (0.28 + (speed < 1.2 ? 0.25 : 0)) * dt;
          const nextSpeed = Math.max(0, speed * expDrag - linearDrag);
          velocityRef.current = nextSpeed * sign;

          // Check peg crossing at 12 o'clock pointer
          const rel = normalizeAngle(POINTER_ANGLE - rotationRef.current);
          const pegIndex = Math.floor(rel / SLICE_ANGLE);

          if (lastPegIndexRef.current !== -1 && pegIndex !== lastPegIndexRef.current) {
            // Peg hit! Kick flapper opposite to spin direction & play crisp peg tick
            const speedNorm = Math.min(1, nextSpeed / 14);
            const kickDir = sign >= 0 ? -1 : 1;
            flapperAngleRef.current = kickDir * (0.28 + speedNorm * 0.42);
            flapperVelRef.current = kickDir * (2.5 + speedNorm * 4);
            soundEngine.playPegTick(speedNorm);
          }
          lastPegIndexRef.current = pegIndex;

          // Stop condition
          if (nextSpeed < 0.04) {
            velocityRef.current = 0;
            isSpinningRef.current = false;

            // Nudge very slightly off a peg edge if resting within 1 degree of a peg
            const mod = rel % SLICE_ANGLE;
            if (mod < 0.02) {
              rotationRef.current -= 0.03;
            } else if (SLICE_ANGLE - mod < 0.02) {
              rotationRef.current += 0.03;
            }

            const winningWedge = getWedgeAtRotation(rotationRef.current);
            onSpinCompleteRef.current(winningWedge);
          }
        }

        // Spring-damper physics for top flapper so it visibly bounces back cleanly
        if (
          Math.abs(flapperAngleRef.current) > 0.002 ||
          Math.abs(flapperVelRef.current) > 0.01
        ) {
          needsNextFrame = true;
          const springK = 240;
          const damping = 18;
          const accel =
            -springK * flapperAngleRef.current - damping * flapperVelRef.current;
          flapperVelRef.current += accel * dt;
          flapperAngleRef.current += flapperVelRef.current * dt;

          // Clamp max deflection
          flapperAngleRef.current = Math.max(
            -0.85,
            Math.min(0.85, flapperAngleRef.current)
          );
        } else {
          flapperAngleRef.current = 0;
          flapperVelRef.current = 0;
        }

        drawWheel();

        if (needsNextFrame) {
          rafRef.current = requestAnimationFrame(stepPhysics);
        } else {
          rafRef.current = null;
          lastTimeRef.current = 0;
        }
      },
      [drawWheel]
    );

    const stopWheel = useCallback(() => {
      isSpinningRef.current = false;
      velocityRef.current = 0;
      flapperAngleRef.current = 0;
      flapperVelRef.current = 0;
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      lastTimeRef.current = 0;
      drawWheel();
    }, [drawWheel]);

    const launchSpin = useCallback(
      (customPower?: number, bypassCanSpin = false) => {
        if (!bypassCanSpin && !canSpinRef.current) return;
        if (isSpinningRef.current && !bypassCanSpin) return;
        soundEngine.unlock();
        soundEngine.playSpinLaunch();

        // Variable spin velocity (radians/sec): between ~11 and ~19 rad/s for authentic variance
        const baseVel =
          customPower !== undefined
            ? Math.max(8.5, Math.min(22, customPower))
            : 11.5 + Math.random() * 7.5;

        velocityRef.current = baseVel;
        isSpinningRef.current = true;
        const rel = normalizeAngle(POINTER_ANGLE - rotationRef.current);
        lastPegIndexRef.current = Math.floor(rel / SLICE_ANGLE);
        lastTimeRef.current = 0;

        onSpinStartRef.current();

        if (!rafRef.current) {
          rafRef.current = requestAnimationFrame(stepPhysics);
        }
      },
      [stepPhysics]
    );

    useImperativeHandle(
      ref,
      () => ({
        spin: (power?: number) => launchSpin(power, true),
        stop: () => stopWheel(),
      }),
      [launchSpin, stopWheel]
    );

    // Responsive sizing via ResizeObserver
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const updateSize = () => {
        const rect = container.getBoundingClientRect();
        const available = Math.min(rect.width, rect.height || rect.width);
        const clamped = Math.max(210, Math.min(370, Math.floor(available)));
        if (clamped !== canvasSizeRef.current) {
          canvasSizeRef.current = clamped;
          setCanvasSize(clamped);
        }
        drawWheel();
      };

      updateSize();
      const observer = new ResizeObserver(updateSize);
      observer.observe(container);

      return () => {
        observer.disconnect();
      };
    }, [drawWheel]);

    // Redraw whenever canSpin or canvasSize changes
    useEffect(() => {
      drawWheel();
    }, [canSpin, canvasSize, drawWheel]);

    // Cleanup animation frame on unmount
    useEffect(() => {
      return () => {
        if (rafRef.current) {
          cancelAnimationFrame(rafRef.current);
        }
      };
    }, []);

    // Pointer drag / flick-to-spin interaction directly on the wheel
    const getPointerAngle = (e: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return 0;
      const rect = canvas.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2 + 8;
      return Math.atan2(e.clientY - cy, e.clientX - cx);
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!canSpinRef.current || isSpinningRef.current) return;
      soundEngine.unlock();

      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2 + 8;
      const dist = Math.hypot(e.clientX - cx, e.clientY - cy);

      // Click directly on center hub triggers standard spin immediately
      if (dist <= rect.width * 0.12) {
        launchSpin();
        return;
      }

      if (dist > rect.width * 0.48) return;

      canvas.setPointerCapture(e.pointerId);
      isDraggingRef.current = true;
      setIsDraggingUI(true);
      const angle = getPointerAngle(e);
      dragStartAngleRef.current = angle;
      dragLastAngleRef.current = angle;
      dragLastTimeRef.current = performance.now();
      dragAngularVelRef.current = 0;
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!isDraggingRef.current) return;
      const angle = getPointerAngle(e);
      let delta = angle - dragLastAngleRef.current;
      if (delta > Math.PI) delta -= Math.PI * 2;
      if (delta < -Math.PI) delta += Math.PI * 2;

      const now = performance.now();
      const dt = Math.max(0.008, (now - dragLastTimeRef.current) / 1000);
      rotationRef.current += delta;
      dragAngularVelRef.current = delta / dt;
      dragLastAngleRef.current = angle;
      dragLastTimeRef.current = now;

      // Live peg tick while dragging
      const rel = normalizeAngle(POINTER_ANGLE - rotationRef.current);
      const pegIndex = Math.floor(rel / SLICE_ANGLE);
      if (lastPegIndexRef.current !== -1 && pegIndex !== lastPegIndexRef.current) {
        soundEngine.playPegTick(0.25);
        flapperAngleRef.current = delta >= 0 ? -0.35 : 0.35;
      }
      lastPegIndexRef.current = pegIndex;
      drawWheel();
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      setIsDraggingUI(false);
      try {
        canvasRef.current?.releasePointerCapture(e.pointerId);
      } catch {
        // ignore if pointer wasn't captured
      }

      const speed = Math.abs(dragAngularVelRef.current);
      if (speed > 2.2) {
        // Flicked! Use player's flick speed scaled into a lively spin
        const power = Math.max(10, Math.min(22, speed * 1.45));
        launchSpin(power);
      } else {
        // Quick tap on wheel launches a normal randomized spin
        const moved = Math.abs(dragLastAngleRef.current - dragStartAngleRef.current);
        if (moved < 0.08) {
          launchSpin();
        } else {
          // Small drag release: settle flapper cleanly
          if (!rafRef.current) {
            lastTimeRef.current = 0;
            rafRef.current = requestAnimationFrame(stepPhysics);
          }
        }
      }
    };

    return (
      <div
        ref={containerRef}
        className="w-full flex-1 min-h-[210px] max-h-[375px] flex items-center justify-center relative select-none"
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{
            width: `${canvasSize}px`,
            height: `${canvasSize}px`,
            touchAction: 'none',
          }}
          className={`transition-transform duration-150 ${
            canSpin
              ? isDraggingUI
                ? 'cursor-grabbing'
                : 'cursor-grab'
              : 'cursor-default'
          }`}
          aria-label="Interactive 24-wedge spinning prize wheel"
          role="img"
        />
      </div>
    );
  }
);

SpinningWheel.displayName = 'SpinningWheel';
