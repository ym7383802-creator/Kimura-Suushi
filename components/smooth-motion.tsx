"use client";

import * as React from "react";

interface SmoothImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  priority?: boolean;
}

export function SmoothImage({
  priority = false,
  className = "",
  src,
  alt = "",
  loading,
  decoding,
  onLoad,
  onError,
  ...rest
}: SmoothImageProps) {
  const imgRef = React.useRef<HTMLImageElement | null>(null);
  const [loaded, setLoaded] = React.useState(false);

  React.useLayoutEffect(() => {
    const node = imgRef.current;
    if (!src || (node && node.complete)) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [src]);

  return (
    <img
      ref={imgRef}
      src={src}
      alt={alt}
      loading={loading ?? (priority ? "eager" : "lazy")}
      decoding={decoding ?? "async"}
      fetchPriority={priority ? "high" : undefined}
      onLoad={(e) => {
        setLoaded(true);
        onLoad?.(e);
      }}
      onError={(e) => {
        setLoaded(true);
        onError?.(e);
      }}
      className={`transition-opacity duration-300 ease-out motion-reduce:transition-none ${
        loaded ? "opacity-100" : "opacity-0"
      } ${className}`}
      {...rest}
    />
  );
}

interface ScrollRevealProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  delayMs?: number;
}

export function ScrollReveal({
  children,
  className = "",
  delayMs = 0,
  style,
  ...rest
}: ScrollRevealProps) {
  const ref = React.useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = React.useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    if (
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return true;
    }
    return typeof IntersectionObserver !== "function";
  });

  React.useEffect(() => {
    if (visible) return;
    const node = ref.current;
    if (!node) {
      setVisible(true);
      return;
    }

    const rect = node.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.96) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.05, rootMargin: "0px 0px -28px 0px" },
    );

    observer.observe(node);

    // Safety fallback ensures content is never stranded invisible
    const fallbackTimer = window.setTimeout(() => {
      setVisible(true);
      observer.disconnect();
    }, 1800);

    return () => {
      window.clearTimeout(fallbackTimer);
      observer.disconnect();
    };
  }, [visible]);

  return (
    <div
      ref={ref}
      style={{
        ...style,
        transitionDelay: visible && delayMs > 0 ? `${delayMs}ms` : undefined,
      }}
      className={`transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transform-none motion-reduce:opacity-100 motion-reduce:transition-none ${
        visible
          ? "translate-y-0 opacity-100 will-change-auto"
          : "translate-y-3 opacity-0 will-change-[opacity,transform]"
      } ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
