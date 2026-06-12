import { useEffect, useRef, type MouseEvent, type PointerEvent } from "react";

interface Point {
  x: number;
  y: number;
}

export interface AnalysisPoint extends Point {
  source?: string;
  sourceLabel?: string;
  label?: string;
  fullData?: unknown;
  xMetric?: string;
  yMetric?: string;
}

const sourceColors: Record<string, string> = {
  "base initiale": "#2563eb",
  "experience utilisateur": "#15803d",
  base: "#2563eb",
  user_experiment: "#15803d",
  simulation: "#b45309",
  import: "#7c3aed",
  current: "#c2410c",
};

function bounds(points: Point[]) {
  const xs = points.map((point) => point.x).filter(Number.isFinite);
  const ys = points.map((point) => point.y).filter(Number.isFinite);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const padX = (maxX - minX || 1) * 0.08;
  const padY = (maxY - minY || 1) * 0.08;
  return { minX: minX - padX, maxX: maxX + padX, minY: minY - padY, maxY: maxY + padY };
}

export default function CanvasChart({
  points,
  mode = "scatter",
  current,
  xLabel,
  yLabel,
}: {
  points: Point[];
  mode?: "scatter" | "line";
  current?: Point;
  xLabel: string;
  yLabel: string;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const width = canvas.width;
    const height = canvas.height;
    const pad = { left: 54, right: 20, top: 22, bottom: 46 };
    const all = current ? [...points, current] : points;
    const b = bounds(all);
    const sx = (x: number) => pad.left + ((x - b.minX) / (b.maxX - b.minX)) * (width - pad.left - pad.right);
    const sy = (y: number) => height - pad.bottom - ((y - b.minY) / (b.maxY - b.minY)) * (height - pad.top - pad.bottom);

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = "#d8dee9";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad.left, pad.top);
    ctx.lineTo(pad.left, height - pad.bottom);
    ctx.lineTo(width - pad.right, height - pad.bottom);
    ctx.stroke();

    ctx.fillStyle = "#526071";
    ctx.font = "12px Segoe UI, sans-serif";
    ctx.fillText(yLabel, pad.left, 14);
    ctx.fillText(xLabel, width - pad.right - 110, height - 12);
    ctx.fillText(b.minY.toFixed(1), 8, height - pad.bottom);
    ctx.fillText(b.maxY.toFixed(1), 8, pad.top + 4);

    if (mode === "line") {
      ctx.strokeStyle = "#1f766d";
      ctx.lineWidth = 2;
      ctx.beginPath();
      points.forEach((point, index) => {
        const x = sx(point.x);
        const y = sy(point.y);
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    } else {
      ctx.fillStyle = "rgba(37, 99, 235, 0.58)";
      points.forEach((point) => {
        ctx.beginPath();
        ctx.arc(sx(point.x), sy(point.y), 3.1, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    if (current) {
      ctx.fillStyle = "#c2410c";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx(current.x), sy(current.y), 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }, [points, mode, current, xLabel, yLabel]);

  return <canvas className="chartCanvas" ref={ref} width={820} height={300} />;
}

export function AnalysisScatterChart({
  points,
  current,
  xLabel,
  yLabel,
  diagonal = false,
  zeroLine = false,
  trend = false,
  onPointClick,
}: {
  points: AnalysisPoint[];
  current?: AnalysisPoint;
  xLabel: string;
  yLabel: string;
  diagonal?: boolean;
  zeroLine?: boolean;
  trend?: boolean;
  onPointClick?: (point: AnalysisPoint) => void;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const renderRef = useRef<{
    points: AnalysisPoint[];
    sx: (x: number) => number;
    sy: (y: number) => number;
  } | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const width = canvas.width;
    const height = canvas.height;
    const pad = { left: 62, right: 26, top: 32, bottom: 52 };
    const all = current ? [...points, current] : points;
    const b = bounds(all.length ? all : [{ x: 0, y: 0 }]);
    const sx = (x: number) => pad.left + ((x - b.minX) / (b.maxX - b.minX)) * (width - pad.left - pad.right);
    const sy = (y: number) => height - pad.bottom - ((y - b.minY) / (b.maxY - b.minY)) * (height - pad.top - pad.bottom);
    renderRef.current = { points, sx, sy };

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    drawAxes(ctx, width, height, pad, xLabel, yLabel, b);

    if (diagonal) {
      const min = Math.max(b.minX, b.minY);
      const max = Math.min(b.maxX, b.maxY);
      ctx.strokeStyle = "#111827";
      ctx.setLineDash([6, 5]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sx(min), sy(min));
      ctx.lineTo(sx(max), sy(max));
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (zeroLine && b.minY <= 0 && b.maxY >= 0) {
      ctx.strokeStyle = "#111827";
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(pad.left, sy(0));
      ctx.lineTo(width - pad.right, sy(0));
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (trend && points.length > 2) drawTrend(ctx, points, sx, sy);

    points.forEach((point) => {
      ctx.fillStyle = sourceColors[point.source ?? "base initiale"] ?? "#64748b";
      ctx.globalAlpha = point.source === "base initiale" ? 0.72 : 0.92;
      ctx.beginPath();
      ctx.arc(sx(point.x), sy(point.y), point.source === "base initiale" ? 3.3 : 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    });

    if (current) {
      ctx.fillStyle = sourceColors.current;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx(current.x), sy(current.y), 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    drawLegend(ctx, points, width, pad);
  }, [points, current, xLabel, yLabel, diagonal, zeroLine, trend]);

  const selectNearestPoint = (clientX: number, clientY: number) => {
    if (!onPointClick || !renderRef.current || !ref.current || renderRef.current.points.length === 0) return;
    const canvas = ref.current;
    const rect = canvas.getBoundingClientRect();
    const clickX = (clientX - rect.left) * (canvas.width / rect.width);
    const clickY = (clientY - rect.top) * (canvas.height / rect.height);
    const nearest = renderRef.current.points
      .filter((point) => Number.isFinite(point.x) && Number.isFinite(point.y))
      .map((point) => {
        const dx = renderRef.current!.sx(point.x) - clickX;
        const dy = renderRef.current!.sy(point.y) - clickY;
        return { point, distance: Math.sqrt(dx * dx + dy * dy) };
      })
      .sort((a, b) => a.distance - b.distance)[0];
    if (nearest) onPointClick(nearest.point);
  };
  const handleClick = (event: MouseEvent<HTMLCanvasElement>) => selectNearestPoint(event.clientX, event.clientY);
  const handlePointerDown = (event: PointerEvent<HTMLCanvasElement>) => selectNearestPoint(event.clientX, event.clientY);

  return (
    <canvas
      className={`chartCanvas ${onPointClick ? "clickableChart" : ""}`}
      ref={ref}
      width={920}
      height={330}
      role={onPointClick ? "button" : undefined}
      tabIndex={onPointClick ? 0 : undefined}
      aria-label={onPointClick ? `${xLabel} / ${yLabel}` : undefined}
      onClick={handleClick}
      onPointerDown={handlePointerDown}
    />
  );
}

function drawAxes(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  pad: { left: number; right: number; top: number; bottom: number },
  xLabel: string,
  yLabel: string,
  b: ReturnType<typeof bounds>,
) {
  ctx.strokeStyle = "#d8dee9";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad.left, pad.top);
  ctx.lineTo(pad.left, height - pad.bottom);
  ctx.lineTo(width - pad.right, height - pad.bottom);
  ctx.stroke();
  ctx.fillStyle = "#526071";
  ctx.font = "12px Segoe UI, sans-serif";
  ctx.fillText(yLabel, pad.left, 18);
  ctx.fillText(xLabel, Math.max(pad.left, width - pad.right - 190), height - 14);
  ctx.fillText(b.minY.toFixed(1), 12, height - pad.bottom);
  ctx.fillText(b.maxY.toFixed(1), 12, pad.top + 4);
  ctx.fillText(b.minX.toFixed(1), pad.left, height - 30);
  ctx.fillText(b.maxX.toFixed(1), width - pad.right - 42, height - 30);
}

function drawTrend(
  ctx: CanvasRenderingContext2D,
  points: AnalysisPoint[],
  sx: (x: number) => number,
  sy: (y: number) => number,
) {
  const n = points.length;
  const meanX = points.reduce((sum, point) => sum + point.x, 0) / n;
  const meanY = points.reduce((sum, point) => sum + point.y, 0) / n;
  const numerator = points.reduce((sum, point) => sum + (point.x - meanX) * (point.y - meanY), 0);
  const denominator = points.reduce((sum, point) => sum + (point.x - meanX) ** 2, 0);
  if (denominator === 0) return;
  const slope = numerator / denominator;
  const intercept = meanY - slope * meanX;
  const minX = Math.min(...points.map((point) => point.x));
  const maxX = Math.max(...points.map((point) => point.x));
  ctx.strokeStyle = "#111827";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(sx(minX), sy(slope * minX + intercept));
  ctx.lineTo(sx(maxX), sy(slope * maxX + intercept));
  ctx.stroke();
}

function drawLegend(
  ctx: CanvasRenderingContext2D,
  points: AnalysisPoint[],
  width: number,
  pad: { left: number; right: number },
) {
  const sources = Array.from(
    new Map(points.map((point) => [point.source ?? "base", point.sourceLabel ?? point.source ?? "base"])).entries(),
  );
  let x = pad.left;
  const y = 28;
  ctx.font = "12px Segoe UI, sans-serif";
  sources.forEach(([source, label]) => {
    const color = sourceColors[source] ?? "#64748b";
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + 5, y - 4, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#526071";
    ctx.fillText(label, x + 16, y);
    x += Math.min(180, ctx.measureText(label).width + 44);
    if (x > width - pad.right - 120) x = pad.left;
  });
}
