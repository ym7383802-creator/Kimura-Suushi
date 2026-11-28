"use client";

import * as React from "react";
import { DEFAULT_BRAND_LOGO, DRAGON_WARNING_MESSAGE, MINIMUM_SUSHI_PIECES } from "@/lib/kimura-sushi-menu";
import { SmoothImage } from "@/components/smooth-motion";

interface DragonWarningModalProps {
  open: boolean;
  currentCount: number;
  logoUrl?: string;
  onClose: () => void;
}

export function DragonWarningModal({
  open,
  currentCount,
  logoUrl,
  onClose,
}: DragonWarningModalProps) {
  const closeButtonRef = React.useRef<HTMLButtonElement | null>(null);
  const onCloseRef = React.useRef(onClose);

  React.useLayoutEffect(() => {
    onCloseRef.current = onClose;
  });

  React.useEffect(() => {
    if (!open) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevBodyOverscroll = document.body.style.overscrollBehavior;
    document.body.style.overflow = "hidden";
    document.body.style.overscrollBehavior = "none";

    closeButtonRef.current?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.body.style.overscrollBehavior = prevBodyOverscroll;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!open) return null;

  const dragonSrc = logoUrl || DEFAULT_BRAND_LOGO;
  const remaining = Math.max(0, MINIMUM_SUSHI_PIECES - currentCount);

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="dragon-warning-title"
      className="fixed inset-0 z-[70] flex items-center justify-center overscroll-contain p-4 sm:p-6"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="animate-ks-backdrop absolute inset-0 bg-background/80 backdrop-blur-sm touch-none"
      />
      <div
        dir="rtl"
        className="animate-ks-modal relative z-10 w-full max-w-md overflow-hidden rounded-3xl border border-border bg-card p-6 sm:p-8 text-center text-card-foreground shadow-2xl"
      >
        <div className="mx-auto flex justify-center">
          <SmoothImage
            src={dragonSrc}
            alt="تنين كيمورا سوشي"
            width={566}
            height={1269}
            priority
            className="h-44 w-auto aspect-[566/1269] sm:h-52 object-contain select-none drop-shadow-[0_12px_24px_rgba(0,0,0,0.28)]"
          />
        </div>

        <h2
          id="dragon-warning-title"
          className="mt-5 font-display text-xl sm:text-2xl font-semibold leading-snug text-foreground"
        >
          {DRAGON_WARNING_MESSAGE}
        </h2>

        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          {currentCount > 0
            ? `القطع المختارة حالياً: ${currentCount} قطعة — متبقي ${remaining} ${remaining === 1 ? "قطعة" : "قطع"} للوصول للحد الأدنى.`
            : "الحد الأدنى لطلب قطع السوشي الفردية هو 6 قطع على الأقل."}
        </p>

        <div className="mt-6">
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            className="inline-flex w-full cursor-pointer touch-manipulation items-center justify-center rounded-full bg-foreground px-6 py-3 text-sm font-medium text-background shadow-sm transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            اختيار باقي القطع
          </button>
        </div>
      </div>
    </div>
  );
}
