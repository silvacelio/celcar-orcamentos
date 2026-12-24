"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Eraser, PenLine } from "lucide-react";

interface SignaturePadProps {
  label: string;
  value: string | null;
  onChange: (data: string | null) => void;
  hint?: string;
  clearLabel?: string;
}

export function SignaturePad({
  label,
  value,
  onChange,
  hint,
  clearLabel = "Limpar",
}: SignaturePadProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastRef = useRef<{ x: number; y: number } | null>(null);
  const emittedRef = useRef<string | null>(null);
  const valueRef = useRef<string | null>(value);
  const [hasInk, setHasInk] = useState(false);

  valueRef.current = value;

  const clearCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }, []);

  const setupCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    const bw = Math.round(w * dpr);
    const bh = Math.round(h * dpr);
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = "#14263f";
  }, []);

  const redraw = useCallback(
    (data: string | null) => {
      setupCanvas();
      clearCanvas();
      setHasInk(Boolean(data));
      if (!data) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const img = new Image();
      img.onload = () => {
        const rect = canvas.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.drawImage(img, 0, 0, rect.width, rect.height);
      };
      img.src = data;
    },
    [clearCanvas, setupCanvas]
  );

  useEffect(() => {
    if (emittedRef.current === value) return;
    emittedRef.current = value;
    redraw(value);
  }, [redraw, value]);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const observer = new ResizeObserver(() => {
      setupCanvas();
      if (valueRef.current) redraw(valueRef.current);
      else clearCanvas();
    });
    observer.observe(wrap);
    return () => observer.disconnect();
  }, [clearCanvas, redraw, setupCanvas]);

  const pointFromEvent = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
  };

  const onPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(event.pointerId);
    drawingRef.current = true;
    lastRef.current = pointFromEvent(event);
    setHasInk(true);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    const point = pointFromEvent(event);
    if (!canvas || !ctx || !point) return;
    const previous = lastRef.current ?? point;
    ctx.beginPath();
    ctx.moveTo(previous.x, previous.y);
    ctx.lineTo(point.x, point.y);
    ctx.stroke();
    lastRef.current = point;
  };

  const endStroke = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastRef.current = null;
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      canvas.releasePointerCapture(event.pointerId);
    } catch {
      /* pointer já liberado */
    }
    const data = canvas.toDataURL("image/png");
    emittedRef.current = data;
    onChange(data);
  };

  const handleClear = () => {
    clearCanvas();
    emittedRef.current = null;
    setHasInk(false);
    onChange(null);
  };

  return (
    <div className="min-w-0">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="field-label mb-0 whitespace-nowrap">{label}</span>
        <button
          type="button"
          className="btn btn-ghost btn-sm shrink-0 gap-1.5 px-2 py-1.5 text-[12px]"
          onClick={handleClear}
          aria-label={`${clearLabel} — assinatura`}
        >
          <Eraser size={14} />
          {clearLabel}
        </button>
      </div>
      <div ref={wrapRef} className={`sig-wrap ${hasInk ? "has-ink" : ""}`}>
        <canvas
          ref={canvasRef}
          className="sig-canvas"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endStroke}
          onPointerCancel={endStroke}
          onPointerLeave={endStroke}
          aria-label={`Área de assinatura: ${label}`}
        />
        {!hasInk && !value ? (
          <div className="sig-hint">
            <PenLine size={15} />
            <span>Assine aqui com o dedo ou o mouse</span>
          </div>
        ) : null}
      </div>
      {hint ? <p className="field-hint">{hint}</p> : null}
    </div>
  );
}
