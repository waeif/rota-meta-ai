"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { cn } from "@/lib/cn";
import { canvasSizes, type DesignElement, type SlideDesign } from "@/lib/posts/design";

type Drag = {
  id: string;
  mode: "move" | "resize";
  px: number;
  py: number;
  x: number;
  y: number;
  w: number;
  h: number;
} | null;

type DesignStageProps = {
  slide: SlideDesign;
  /** Üst kutunun tamamını doldurur; önizlemede kullanılır. */
  fill?: boolean;
  interactive?: boolean;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  onChangeElement?: (id: string, patch: Pick<DesignElement, "x" | "y" | "w" | "h">) => void;
};

function fontFamily(font: DesignElement["font"]) {
  if (font === "mono") return "var(--font-geist-mono), ui-monospace, monospace";
  return font === "display"
    ? "var(--font-newsreader), Georgia, serif"
    : "var(--font-geist-sans), system-ui, sans-serif";
}

export function DesignStage({
  slide,
  fill = false,
  interactive = false,
  selectedId,
  onSelect,
  onChangeElement,
}: DesignStageProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<Drag>(null);
  const [boxWidth, setBoxWidth] = useState(0);
  const size = canvasSizes[slide.size];
  const ratio = size.width / size.height;

  useEffect(() => {
    const node = frameRef.current;
    if (!node) return;
    const measure = () => setBoxWidth(node.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const scale = boxWidth > 0 ? boxWidth / size.width : 0.32;

  function begin(event: ReactPointerEvent<HTMLElement>, item: DesignElement, mode: "move" | "resize") {
    if (!interactive) return;
    event.stopPropagation();
    event.preventDefault();
    onSelect?.(item.id);
    dragRef.current = {
      id: item.id,
      mode,
      px: event.clientX,
      py: event.clientY,
      x: item.x,
      y: item.y,
      w: item.w,
      h: item.h,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function move(event: ReactPointerEvent<HTMLElement>) {
    const drag = dragRef.current;
    const frame = frameRef.current;
    if (!drag || !frame || !onChangeElement) return;
    const rect = frame.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const dx = ((event.clientX - drag.px) / rect.width) * 100;
    const dy = ((event.clientY - drag.py) / rect.height) * 100;

    if (drag.mode === "move") {
      const w = drag.w;
      const h = drag.h;
      onChangeElement(drag.id, {
        x: Math.min(100 - w, Math.max(0, drag.x + dx)),
        y: Math.min(100 - h, Math.max(0, drag.y + dy)),
        w,
        h,
      });
      return;
    }

    onChangeElement(drag.id, {
      x: drag.x,
      y: drag.y,
      w: Math.min(100 - drag.x, Math.max(8, drag.w + dx)),
      h: Math.min(100 - drag.y, Math.max(5, drag.h + dy)),
    });
  }

  function end() {
    dragRef.current = null;
  }

  return (
    <div
      ref={frameRef}
      role="application"
      aria-label="Tasarım tuvali"
      onPointerDown={() => interactive && onSelect?.(null)}
      className={cn(
        "relative overflow-hidden bg-white",
        fill ? "h-full w-full" : "mx-auto rounded-lg shadow-sm ring-1 ring-black/10",
        interactive && "touch-none",
      )}
      style={
        fill
          ? undefined
          : {
              width: `min(100%, calc(680px * ${ratio}))`,
              aspectRatio: `${size.width} / ${size.height}`,
            }
      }
    >
      <div className="absolute inset-0" style={{ background: slide.background }} />
      {slide.elements.map((item) => {
        const selected = interactive && item.id === selectedId;
        return (
          <div
            key={item.id}
            className={cn("absolute", interactive && "cursor-move")}
            style={{
              left: `${item.x}%`,
              top: `${item.y}%`,
              width: `${item.w}%`,
              height: `${item.h}%`,
            }}
            onPointerDown={(event) => begin(event, item, "move")}
            onPointerMove={move}
            onPointerUp={end}
          >
            <div
              className="relative size-full overflow-hidden"
              style={selected ? { boxShadow: "inset 0 0 0 2px #8B654A" } : undefined}
            >
              {item.kind === "image" ? (
                item.src ? (
                  <Image
                    src={item.src}
                    alt=""
                    fill
                    unoptimized
                    draggable={false}
                    className={cn(
                      "pointer-events-none select-none",
                      item.fit === "contain" ? "object-contain" : "object-cover",
                    )}
                    style={{
                      objectPosition: `${item.focusX}% ${item.focusY}%`,
                      transform: `scale(${item.scale})`,
                      opacity: item.opacity,
                    }}
                  />
                ) : (
                  <div className="grid size-full place-items-center bg-[#d9c7b5] px-3 text-center text-[11px] text-[#4b382d]">
                    Fotoğraf ekle
                  </div>
                )
              ) : (
                <p
                  className={cn(
                    "pointer-events-none size-full select-none",
                    // Kod satırları kırılmaz ve girinti korunur; taşma kutuda kırpılır.
                    item.font === "mono" ? "overflow-hidden whitespace-pre" : "whitespace-pre-wrap break-words",
                  )}
                  style={{
                    color: item.color,
                    fontFamily: fontFamily(item.font),
                    fontWeight: item.font === "display" ? 500 : 400,
                    fontSize: `${Math.max(item.fontSize * scale, 8)}px`,
                    lineHeight: 1.2,
                    textAlign: item.align,
                    letterSpacing: item.role === "logo" ? "0.12em" : undefined,
                  }}
                >
                  {item.text}
                </p>
              )}
            </div>
            {selected && (
              <button
                type="button"
                aria-label="Öğeyi boyutlandır"
                onPointerDown={(event) => begin(event, item, "resize")}
                onPointerMove={move}
                onPointerUp={end}
                className="absolute bottom-1 right-1 size-4 cursor-nwse-resize rounded-sm border border-[#8B654A] bg-white"
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
