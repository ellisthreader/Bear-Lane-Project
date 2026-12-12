import { ReactNode, useEffect, useRef, useState } from "react";

type DeferredRenderProps = {
  children: ReactNode;
  fallback?: ReactNode;
  rootMargin?: string;
  threshold?: number;
  className?: string;
};

export default function DeferredRender({
  children,
  fallback = null,
  rootMargin = "320px 0px",
  threshold = 0.01,
  className,
}: DeferredRenderProps) {
  const [visible, setVisible] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (visible) return;
    const element = containerRef.current;
    if (!element) return;
    if (typeof window === "undefined" || !("IntersectionObserver" in window)) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        setVisible(true);
      },
      { root: null, rootMargin, threshold }
    );
    observer.observe(element);

    // Don't wait for a scroll: once the first screen has painted, render the rest in
    // the background so visitors never scroll onto an empty placeholder.
    const reveal = () => setVisible(true);
    const idle = (window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    });
    let idleId: number | null = null;
    const timer = window.setTimeout(() => {
      if (idle.requestIdleCallback) {
        idleId = idle.requestIdleCallback(reveal, { timeout: 800 });
      } else {
        reveal();
      }
    }, 150);

    return () => {
      observer.disconnect();
      window.clearTimeout(timer);
      if (idleId !== null) idle.cancelIdleCallback?.(idleId);
    };
  }, [rootMargin, threshold, visible]);

  return (
    <div ref={containerRef} className={className} data-deferred-pending={visible ? undefined : ""}>
      {visible ? children : fallback}
    </div>
  );
}
