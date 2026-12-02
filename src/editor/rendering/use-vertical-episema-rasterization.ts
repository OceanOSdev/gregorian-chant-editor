import { useLayoutEffect, useRef, type RefObject } from 'react';
import { paintedScreenMatrix, type ScreenMatrix } from './client-to-svg-point';
import { verticalEpisemaScreenShift } from './vertical-episema-rasterization';

const selector = '.score__vertical-episema';
const property = '--vertical-episema-shift';

function clear(svg: SVGSVGElement) {
  svg.querySelectorAll<SVGRectElement>(selector).forEach((tick) => {
    tick.style.removeProperty(property);
  });
}

/** An effective CSS `zoom`, or 1 when missing or invalid. */
function cssZoom(element: Element | null | undefined) {
  const zoom = element?.currentCSSZoom;
  return zoom !== undefined && Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
}

function align(svg: SVGSVGElement) {
  const reported = svg.getScreenCTM();
  if (!reported || window.matchMedia('print').matches) return;
  const viewBox = svg.viewBox.baseVal;
  // Firefox leaves an effective CSS zoom out of every getScreenCTM()'s
  // linear part (keeping the painted translation); Chromium includes it
  // (issues #139, #146). Decide once from the outer <svg>'s painted box, then
  // correct each tick parent's own matrix the same way.
  const zoom = cssZoom(svg);
  const rootMatrix = paintedScreenMatrix(
    reported,
    viewBox,
    svg.getBoundingClientRect(),
    zoom,
  );
  const painted = (matrix: DOMMatrix): ScreenMatrix =>
    rootMatrix === reported
      ? matrix
      : {
          a: matrix.a * zoom,
          b: matrix.b * zoom,
          c: matrix.c * zoom,
          d: matrix.d * zoom,
          e: matrix.e,
          f: matrix.f,
        };
  const canvasLeft = new DOMPoint(viewBox.x, viewBox.y).matrixTransform(
    rootMatrix,
  ).x;
  const canvasRight = new DOMPoint(
    viewBox.x + viewBox.width,
    viewBox.y,
  ).matrixTransform(rootMatrix).x;
  const viewport = svg.closest('.score-viewport');
  const clip = viewport?.getBoundingClientRect();
  // clientLeft/clientWidth are the viewport's own CSS pixels; client rects
  // include its CSS zoom.
  const viewportZoom = cssZoom(viewport);
  const viewportLeft = clip
    ? clip.left + (viewport?.clientLeft ?? 0) * viewportZoom
    : canvasLeft;
  const viewportRight = viewport
    ? viewportLeft + viewport.clientWidth * viewportZoom
    : canvasRight;
  const visual = window.visualViewport;
  const clipLeft = Math.max(canvasLeft, viewportLeft);
  const clipRight = Math.min(canvasRight, viewportRight);
  // Read the parent's matrix: the tick's own CSS alignment must not accumulate.
  const shifts = [...svg.querySelectorAll<SVGRectElement>(selector)].map(
    (tick) => {
      const parent = tick.parentElement;
      const screen =
        parent instanceof SVGGraphicsElement ? parent.getScreenCTM() : null;
      const matrix = screen ? painted(screen) : null;
      if (!matrix || matrix.b !== 0 || matrix.c !== 0 || matrix.a <= 0)
        return { tick, shift: 0 };
      const left = new DOMPoint(
        tick.x.baseVal.value,
        tick.y.baseVal.value,
      ).matrixTransform(matrix).x;
      const shift = verticalEpisemaScreenShift({
        left,
        width: tick.width.baseVal.value * matrix.a,
        unitsToCss: matrix.a,
        devicePixelRatio: window.devicePixelRatio,
        visualScale: visual?.scale ?? 1,
        visualOffsetX: visual?.offsetLeft ?? 0,
        clipLeft,
        clipRight,
      });
      return { tick, shift };
    },
  );
  for (const { tick, shift } of shifts)
    tick.style.setProperty(property, `${shift}px`);
}

/** Screen-only hinting, shared by committed ink and the same SVG's preview. */
export function useVerticalEpisemaRasterization(
  score: RefObject<SVGSVGElement | null>,
) {
  const printing = useRef(false);
  // Every React commit can replace ink (layout, fonts, history or cursor ghost).
  useLayoutEffect(() => {
    if (score.current && !printing.current) align(score.current);
  });
  useLayoutEffect(() => {
    const svg = score.current;
    if (!svg) return;
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!printing.current) align(svg);
      });
    };
    const beforePrint = () => {
      printing.current = true;
      clear(svg);
    };
    const afterPrint = () => {
      printing.current = false;
      schedule();
    };
    const media = window.matchMedia('print');
    const mediaChanged = () => (media.matches ? beforePrint() : afterPrint());
    let density = window.matchMedia(`(resolution: ${devicePixelRatio}dppx)`);
    const densityChanged = () => {
      density.removeEventListener('change', densityChanged);
      density = window.matchMedia(`(resolution: ${devicePixelRatio}dppx)`);
      density.addEventListener('change', densityChanged);
      schedule();
    };
    const resize = new ResizeObserver(schedule);
    resize.observe(svg);
    document.addEventListener('scroll', schedule, true);
    document.fonts.addEventListener('loadingdone', schedule);
    window.addEventListener('resize', schedule);
    window.visualViewport?.addEventListener('resize', schedule);
    window.visualViewport?.addEventListener('scroll', schedule);
    window.addEventListener('beforeprint', beforePrint);
    window.addEventListener('afterprint', afterPrint);
    media.addEventListener('change', mediaChanged);
    density.addEventListener('change', densityChanged);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      document.removeEventListener('scroll', schedule, true);
      document.fonts.removeEventListener('loadingdone', schedule);
      window.removeEventListener('resize', schedule);
      window.visualViewport?.removeEventListener('resize', schedule);
      window.visualViewport?.removeEventListener('scroll', schedule);
      window.removeEventListener('beforeprint', beforePrint);
      window.removeEventListener('afterprint', afterPrint);
      media.removeEventListener('change', mediaChanged);
      density.removeEventListener('change', densityChanged);
      clear(svg);
    };
  }, [score]);
}
