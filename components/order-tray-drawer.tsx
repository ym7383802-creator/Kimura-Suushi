"use client";

import * as React from "react";
import {
  AlertCircle,
  Banknote,
  Check,
  CheckCircle2,
  Copy,
  ImagePlus,
  MessageCircle,
  Minus,
  Pencil,
  Plus,
  Smartphone,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import { SmoothImage } from "@/components/smooth-motion";
import {
  DEFAULT_BRAND_LOGO,
  DEFAULT_BUSINESS_PHONE,
  DEFAULT_OWNER_WHATSAPP,
  DRAGON_WARNING_MESSAGE,
  MINIMUM_SUSHI_PIECES,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  buildWhatsAppOrderMessage,
  buildWhatsAppOrderUrl,
  getConfiguredOwnerWhatsapp,
  isIndividualSushiCategoryName,
  type BusinessInfo,
  type CustomerOrder,
  type CustomerOrderItem,
  type OrderSettings,
  type PaymentMethod,
  type SelectedComboPiece,
  type ServiceType,
  type KimuraSushiDish,
} from "@/lib/kimura-sushi-menu";

export interface OrderLine {
  key: string;
  dish: KimuraSushiDish;
  categoryName: string;
  variantLabel: string;
  unitPrice: number;
  originalUnitPrice?: number;
  appliedOfferTitle?: string;
  quantity: number;
  selectedPieces?: SelectedComboPiece[];
}

interface OrderTrayDrawerProps {
  open: boolean;
  onClose: () => void;
  lines: OrderLine[];
  settings: OrderSettings;
  businessInfo: BusinessInfo;
  onUpdateQuantity: (lineKey: string, delta: number) => void;
  onRemoveLine: (lineKey: string) => void;
  onEditComboLine?: (line: OrderLine) => void;
  onClearOrder: () => void;
  onOrderSuccess: () => void;
  onMinimumSushiBlocked?: (count: number) => void;
}

export function OrderTrayDrawer({
  open,
  onClose,
  lines,
  settings,
  businessInfo,
  onUpdateQuantity,
  onRemoveLine,
  onEditComboLine,
  onClearOrder,
  onOrderSuccess,
  onMinimumSushiBlocked,
}: OrderTrayDrawerProps) {
  const availableServiceOptions = React.useMemo<ServiceType[]>(() => {
    const opts: ServiceType[] = [];
    if (settings.dineInEnabled) opts.push("Dine-in · Main Hall");
    if (settings.takeawayEnabled) opts.push("Takeaway · Counter Pickup");
    if (settings.deliveryEnabled) opts.push("Delivery · Local Order");
    return opts;
  }, [settings.dineInEnabled, settings.takeawayEnabled, settings.deliveryEnabled]);

  const [serviceType, setServiceType] = React.useState<ServiceType>("Delivery · Local Order");
  const [customerName, setCustomerName] = React.useState("");
  const [customerPhone, setCustomerPhone] = React.useState("");
  const [deliveryAddress, setDeliveryAddress] = React.useState("");
  const [notes, setNotes] = React.useState("");

  const [paymentMethod, setPaymentMethod] = React.useState<PaymentMethod>("cash_on_delivery");
  const [paymentReference, setPaymentReference] = React.useState("");
  const [paymentScreenshotUrl, setPaymentScreenshotUrl] = React.useState("");
  const [localProofPreviewUrl, setLocalProofPreviewUrl] = React.useState("");
  const [uploadingProof, setUploadingProof] = React.useState(false);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [preparedOrder, setPreparedOrder] = React.useState<CustomerOrder | null>(null);
  const [preparedWaUrl, setPreparedWaUrl] = React.useState<string>("#");
  const [preparedWaMessage, setPreparedWaMessage] = React.useState<string>("");
  const [preparedHasProof, setPreparedHasProof] = React.useState(false);
  const [prepMinutes, setPrepMinutes] = React.useState<number>(settings.estimatedPrepMinutes);
  const closeBtnRef = React.useRef<HTMLButtonElement | null>(null);
  const proofInputRef = React.useRef<HTMLInputElement | null>(null);
  const onCloseRef = React.useRef(onClose);

  React.useLayoutEffect(() => {
    onCloseRef.current = onClose;
  });

  React.useEffect(() => {
    if (availableServiceOptions.length > 0 && !availableServiceOptions.includes(serviceType)) {
      setServiceType(availableServiceOptions[0]);
    }
  }, [availableServiceOptions, serviceType]);

  React.useEffect(() => {
    setPreparedOrder(null);
  }, [lines]);

  React.useEffect(() => {
    if (!open) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevBodyOverscroll = document.body.style.overscrollBehavior;
    const prevHtmlOverscroll = document.documentElement.style.overscrollBehavior;
    document.body.style.overflow = "hidden";
    document.body.style.overscrollBehavior = "none";
    document.documentElement.style.overscrollBehavior = "none";

    closeBtnRef.current?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.body.style.overscrollBehavior = prevBodyOverscroll;
      document.documentElement.style.overscrollBehavior = prevHtmlOverscroll;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!open) return null;

  const vodafoneNumber =
    businessInfo.vodafoneCashNumber || businessInfo.phone || DEFAULT_BUSINESS_PHONE;
  const instaPayIdentifier =
    businessInfo.instaPayIdentifier || businessInfo.phone || DEFAULT_BUSINESS_PHONE;

  const totalItems = lines.reduce((sum, line) => sum + line.quantity, 0);
  const individualSushiCount = lines
    .filter((line) => isIndividualSushiCategoryName(line.categoryName, Boolean(line.dish.comboConfig)))
    .reduce((sum, line) => sum + line.quantity, 0);
  const belowMinSushi = individualSushiCount > 0 && individualSushiCount < MINIMUM_SUSHI_PIECES;

  const subtotal = lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
  const totalSavings = lines.reduce((sum, line) => {
    if (line.originalUnitPrice && line.originalUnitPrice > line.unitPrice) {
      return sum + (line.originalUnitPrice - line.unitPrice) * line.quantity;
    }
    return sum;
  }, 0);

  const deliveryFee =
    serviceType === "Delivery · Local Order" ? Math.max(0, settings.deliveryFeeEgp) : 0;
  const total = subtotal + deliveryFee;
  const belowMinimum = settings.minimumOrderEgp > 0 && subtotal < settings.minimumOrderEgp;
  const requiresTransferProof =
    paymentMethod === "vodafone_cash" || paymentMethod === "instapay";

  const ownerWhatsappIntl =
    getConfiguredOwnerWhatsapp(businessInfo.whatsapp, businessInfo.phone) ||
    DEFAULT_OWNER_WHATSAPP;
  const activeProofPreview = localProofPreviewUrl || paymentScreenshotUrl;

  const handleCopyNumber = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(key);
      window.setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 2200);
    } catch {
      // Fallback ignored if clipboard unavailable
    }
  };

  const handleScreenshotUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setErrorMsg("يرجى اختيار صورة التحويل بصيغة PNG أو JPG أو WebP.");
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setErrorMsg("حجم صورة التحويل يجب ألا يتعدى 4 ميجابايت.");
      return;
    }

    setErrorMsg(null);
    setUploadingProof(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("File read failed"));
        reader.readAsDataURL(file);
      });

      setLocalProofPreviewUrl(dataUrl);

      // Best-effort upload for admin review when backend storage is available
      try {
        const res = await fetch("/api/uploads/payment-proof", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ dataUrl }),
        });
        if (res.ok) {
          const payload = (await res.json().catch(() => ({}))) as { mediaUrl?: string };
          if (payload.mediaUrl) {
            setPaymentScreenshotUrl(payload.mediaUrl);
          }
        }
      } catch {
        // Keep local preview if backend storage is unavailable
      }
    } catch {
      setErrorMsg("تعذر قراءة صورة التحويل المختارة.");
    } finally {
      setUploadingProof(false);
    }
  };

  const launchWhatsAppHref = (href: string) => {
    if (!href || href === "#") return;
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    anchor.style.display = "none";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  const handleSubmitOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (lines.length === 0 || uploadingProof) return;

    if (!settings.orderingEnabled || availableServiceOptions.length === 0) {
      setErrorMsg(settings.closedMessage || "Online ordering is currently paused.");
      return;
    }

    if (belowMinSushi) {
      onMinimumSushiBlocked?.(individualSushiCount);
      setErrorMsg(DRAGON_WARNING_MESSAGE);
      return;
    }

    const trimmedName = customerName.trim();
    if (trimmedName.length < 2) {
      setErrorMsg("يرجى كتابة الاسم بالكامل (حرفين على الأقل).");
      return;
    }

    const trimmedPhone = customerPhone.trim();
    const phoneDigits = trimmedPhone.replace(/\D/g, "");
    if (phoneDigits.length < 8) {
      setErrorMsg("يرجى إدخال رقم هاتف صحيح.");
      return;
    }

    const trimmedAddress = deliveryAddress.trim();
    if (serviceType === "Delivery · Local Order" && !trimmedAddress) {
      setErrorMsg("يرجى كتابة عنوان التوصيل بالكامل.");
      return;
    }

    if (belowMinimum) {
      setErrorMsg(`الحد الأدنى للطلب هو ${settings.minimumOrderEgp.toLocaleString()} ج.م.`);
      return;
    }

    if (
      requiresTransferProof &&
      paymentReference.trim().length < 4 &&
      !paymentScreenshotUrl &&
      !localProofPreviewUrl
    ) {
      setErrorMsg("يرجى إدخال رقم مرجع التحويل أو إرفاق صورة التحويل أولاً.");
      return;
    }

    setErrorMsg(null);

    const nowIso = new Date().toISOString();
    const clientOrderId = `KS-${Date.now().toString().slice(-6)}`;
    const hasScreenshot = Boolean(paymentScreenshotUrl || localProofPreviewUrl);
    const trimmedNotes = notes.trim();
    const trimmedRef = requiresTransferProof ? paymentReference.trim() : "";

    const orderItems: CustomerOrderItem[] = lines.map((line) => ({
      dishId: line.dish.id,
      dishName: line.dish.name,
      categoryName: line.categoryName,
      variantLabel:
        line.selectedPieces && line.selectedPieces.length > 0
          ? `${line.selectedPieces.length} pcs custom`
          : line.variantLabel,
      unitPrice: line.unitPrice,
      ...(line.originalUnitPrice ? { originalUnitPrice: line.originalUnitPrice } : {}),
      ...(line.appliedOfferTitle ? { appliedOfferTitle: line.appliedOfferTitle } : {}),
      quantity: line.quantity,
      ...(line.selectedPieces && line.selectedPieces.length > 0
        ? { selectedPieces: line.selectedPieces }
        : {}),
    }));

    const prepared: CustomerOrder = {
      id: clientOrderId,
      createdAt: nowIso,
      updatedAt: nowIso,
      status: "pending",
      serviceType,
      customerName: trimmedName.slice(0, 80),
      customerPhone: trimmedPhone.slice(0, 32),
      ...(serviceType === "Delivery · Local Order" && trimmedAddress
        ? { deliveryAddress: trimmedAddress.slice(0, 240) }
        : {}),
      ...(trimmedNotes ? { notes: trimmedNotes.slice(0, 300) } : {}),
      items: orderItems,
      subtotal,
      ...(totalSavings > 0 ? { discountTotal: totalSavings } : {}),
      deliveryFee,
      total,
      paymentMethod,
      paymentStatus: paymentMethod === "cash_on_delivery" ? "cash_due" : "pending_verification",
      ...(trimmedRef ? { paymentReference: trimmedRef.slice(0, 120) } : {}),
      ...(requiresTransferProof && paymentScreenshotUrl
        ? { paymentScreenshotUrl }
        : {}),
    };

    const waMessage = buildWhatsAppOrderMessage(prepared, businessInfo.businessName, {
      hasPaymentScreenshot: hasScreenshot,
    });
    const waUrl = buildWhatsAppOrderUrl(
      ownerWhatsappIntl,
      prepared,
      businessInfo.businessName,
      { hasPaymentScreenshot: hasScreenshot },
    );

    prepared.whatsappDelivery = {
      status: "manual_link_required",
      recipient: ownerWhatsappIntl,
      waMeUrl: waUrl,
    };

    setPreparedOrder(prepared);
    setPreparedWaUrl(waUrl);
    setPreparedWaMessage(waMessage);
    setPreparedHasProof(hasScreenshot);
    setPrepMinutes(settings.estimatedPrepMinutes);

    // Launch WhatsApp click-to-chat synchronously inside user submit gesture
    launchWhatsAppHref(waUrl);

    // Optional silent best-effort log to backend (never blocks or fails customer checkout)
    void (async () => {
      try {
        await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            serviceType,
            customerName: trimmedName,
            customerPhone: trimmedPhone,
            deliveryAddress: serviceType === "Delivery · Local Order" ? trimmedAddress : "",
            notes: trimmedNotes,
            paymentMethod,
            paymentReference: trimmedRef,
            paymentScreenshotUrl: requiresTransferProof ? paymentScreenshotUrl : "",
            items: lines.map((line) => ({
              dishId: line.dish.id,
              variantLabel: line.variantLabel,
              quantity: line.quantity,
              ...(line.selectedPieces && line.selectedPieces.length > 0
                ? { selectedPieces: line.selectedPieces.map((p) => p.dishId) }
                : {}),
            })),
          }),
        });
      } catch {
        // Ignore silent background sync errors
      }
    })();
  };

  const handleCompleteAndClear = () => {
    setPreparedOrder(null);
    setPreparedWaUrl("#");
    setPreparedWaMessage("");
    setPreparedHasProof(false);
    setNotes("");
    setPaymentReference("");
    setPaymentScreenshotUrl("");
    setLocalProofPreviewUrl("");
    onClearOrder();
    onOrderSuccess();
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-tray-title"
      className="fixed inset-0 z-50 flex justify-end overflow-hidden overscroll-none"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="animate-ks-backdrop absolute inset-0 bg-background/75 backdrop-blur-sm touch-none"
      />
      <aside className="animate-ks-drawer relative z-10 flex h-dvh max-h-dvh w-full max-w-md flex-col overflow-hidden border-l border-border bg-card text-card-foreground shadow-2xl">
        <div className="flex shrink-0 items-center justify-between border-b border-border px-6 py-5">
          <div>
            <h2 id="order-tray-title" className="font-display text-xl font-medium tracking-tight">
              {businessInfo.businessName} Order
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
              {totalItems} {totalItems === 1 ? "item" : "items"} selected
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close order tray"
            className="inline-flex size-10 cursor-pointer touch-manipulation items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y px-6 py-5">
          {preparedOrder ? (
            <div className="flex flex-col items-start gap-4 rounded-2xl border border-border bg-background p-5">
              <div className="flex items-center gap-2.5">
                <MessageCircle className="size-6 shrink-0 text-emerald-500" />
                <div>
                  <p className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
                    Order Ref {preparedOrder.id} · ~{prepMinutes} mins
                  </p>
                  <h3 className="font-display text-lg font-medium text-foreground">
                    Review &amp; Send on WhatsApp
                  </h3>
                </div>
              </div>

              <div dir="rtl" className="w-full space-y-2.5 text-right">
                <p className="text-xs leading-relaxed text-muted-foreground">
                  تم تجهيز رسالة طلبك للمراجعة. اضغط على زر{" "}
                  <strong className="text-foreground">«إرسال الطلب عبر واتساب»</strong> وأرسل
                  الرسالة داخل المحادثة لتصل تفاصيل الطلب كاملة إلى{" "}
                  <strong className="text-foreground">{businessInfo.businessName}</strong>.
                </p>

                <div className="rounded-xl border border-border bg-card p-3.5 text-xs space-y-1">
                  <p className="font-medium text-foreground">
                    الإجمالي النهائي:{" "}
                    <span className="font-mono font-semibold tabular-nums">
                      {preparedOrder.total.toLocaleString()} EGP
                    </span>
                  </p>
                  <p className="text-muted-foreground">
                    طريقة الدفع: {PAYMENT_METHOD_LABELS[preparedOrder.paymentMethod].ar} ·{" "}
                    <span className="font-medium text-foreground">
                      {PAYMENT_STATUS_LABELS[preparedOrder.paymentStatus].ar}
                    </span>
                  </p>
                  {preparedOrder.paymentReference && (
                    <p className="font-mono text-muted-foreground">
                      المرجع: {preparedOrder.paymentReference}
                    </p>
                  )}
                  {preparedHasProof && (
                    <p className="text-amber-600 dark:text-amber-400">
                      ملاحظة: قم بإرفاق صورة التحويل داخل محادثة واتساب عند الإرسال.
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-border bg-secondary/40 p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-foreground">
                      معاينة رسالة واتساب
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyNumber("wa-msg", preparedWaMessage)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-secondary"
                    >
                      {copiedId === "wa-msg" ? (
                        <>
                          <Check className="size-3 text-emerald-500" />
                          <span>تم النسخ</span>
                        </>
                      ) : (
                        <>
                          <Copy className="size-3" />
                          <span>نسخ الرسالة</span>
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="max-h-48 overflow-y-auto overscroll-contain whitespace-pre-wrap break-words font-sans text-[11px] leading-relaxed text-muted-foreground">
                    {preparedWaMessage}
                  </pre>
                </div>

                <a
                  href={preparedWaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-emerald-600 px-4 py-3 text-xs font-semibold text-white shadow-sm transition-opacity hover:opacity-90"
                >
                  <MessageCircle className="size-4" />
                  <span>إرسال الطلب عبر واتساب ({ownerWhatsappIntl})</span>
                </a>
              </div>

              <div className="flex w-full flex-col gap-2 pt-1 sm:flex-row">
                <button
                  type="button"
                  onClick={handleCompleteAndClear}
                  className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-foreground px-4 py-2.5 text-xs font-medium text-background transition-opacity hover:opacity-90"
                >
                  <CheckCircle2 className="size-3.5" />
                  <span>تم الإرسال — إنهاء وتفريغ السلة</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreparedOrder(null)}
                  className="inline-flex cursor-pointer items-center justify-center rounded-full border border-border px-4 py-2.5 text-xs font-medium text-foreground transition-colors hover:bg-secondary"
                >
                  تعديل الطلب
                </button>
              </div>
            </div>
          ) : lines.length === 0 ? (
            <div className="flex h-full min-h-[16rem] flex-col items-center justify-center text-center">
              <p className="font-display text-lg font-medium text-foreground">Your order tray is empty</p>
              <p className="mt-2 max-w-xs text-sm text-muted-foreground">
                Pick any plate from the conveyor belt or open a category in the menu to add dishes to your order.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-6 inline-flex cursor-pointer items-center rounded-full border border-border px-5 py-2 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
              >
                Browse menu
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              <ul className="divide-y divide-border">
                {lines.map((line) => {
                  const lineTotal = line.unitPrice * line.quantity;
                  const isCustomCombo = Boolean(line.selectedPieces && line.selectedPieces.length > 0);
                  return (
                    <li key={line.key} className="flex items-start justify-between gap-4 py-4 first:pt-0">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="truncate text-sm font-medium text-foreground">{line.dish.name}</p>
                          <div className="text-right shrink-0">
                            {line.originalUnitPrice && line.originalUnitPrice > line.unitPrice && (
                              <span className="mr-1.5 font-mono text-[11px] line-through tabular-nums text-muted-foreground">
                                {(line.originalUnitPrice * line.quantity).toLocaleString()}
                              </span>
                            )}
                            <span className="font-mono text-sm font-semibold tabular-nums text-foreground">
                              {lineTotal.toLocaleString()} EGP
                            </span>
                          </div>
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {line.categoryName}
                          {isCustomCombo
                            ? ` · ${line.selectedPieces!.length} قطعة`
                            : line.variantLabel !== "Regular"
                              ? ` · ${line.variantLabel}`
                              : ""}
                          <span className="font-mono tabular-nums"> · {line.unitPrice.toLocaleString()} EGP each</span>
                        </p>
                        {line.appliedOfferTitle && (
                          <p className="mt-0.5 text-[11px] font-medium text-destructive">
                            Offer: {line.appliedOfferTitle}
                          </p>
                        )}

                        {isCustomCombo && (
                          <div dir="rtl" className="mt-2.5 rounded-xl border border-border bg-background/80 p-2.5 text-right">
                            <p className="text-[11px] font-medium text-muted-foreground">
                              القطع المختارة ({line.selectedPieces!.length} قطعة)
                            </p>
                            <ol className="mt-1.5 grid grid-cols-1 gap-1 text-xs text-foreground">
                              {line.selectedPieces!.map((piece, slotIdx) => (
                                <li key={`${line.key}-slot-${slotIdx}`} className="flex items-center gap-1.5 min-w-0">
                                  <span className="font-mono text-[10px] font-semibold text-muted-foreground tabular-nums shrink-0">
                                    #{slotIdx + 1}
                                  </span>
                                  <span className="truncate">{piece.dishName}</span>
                                </li>
                              ))}
                            </ol>
                          </div>
                        )}

                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <div className="inline-flex items-center rounded-full border border-border bg-background">
                              <button
                                type="button"
                                onClick={() => onUpdateQuantity(line.key, -1)}
                                aria-label={`Decrease quantity of ${line.dish.name}`}
                                className="inline-flex size-8 cursor-pointer touch-manipulation items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground"
                              >
                                <Minus className="size-3.5" />
                              </button>
                              <span className="w-7 text-center font-mono text-xs font-medium tabular-nums">
                                {line.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => onUpdateQuantity(line.key, 1)}
                                aria-label={`Increase quantity of ${line.dish.name}`}
                                className="inline-flex size-8 cursor-pointer touch-manipulation items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground"
                              >
                                <Plus className="size-3.5" />
                              </button>
                            </div>

                            {isCustomCombo && onEditComboLine && (
                              <button
                                type="button"
                                dir="rtl"
                                onClick={() => onEditComboLine(line)}
                                className="inline-flex cursor-pointer touch-manipulation items-center gap-1 rounded-full border border-border bg-background px-3 py-1.5 text-[11px] font-medium text-foreground transition-colors hover:bg-secondary"
                              >
                                <Pencil className="size-3" />
                                <span>تعديل القطع</span>
                              </button>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => onRemoveLine(line.key)}
                            aria-label={`Remove ${line.dish.name}`}
                            className="inline-flex size-8 cursor-pointer touch-manipulation items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-destructive"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {!preparedOrder && (
                <form onSubmit={handleSubmitOrder} className="border-t border-border pt-5 space-y-4">
                  {!settings.orderingEnabled ? (
                    <div className="flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
                      <AlertCircle className="mt-0.5 size-4 shrink-0" />
                      <span>{settings.closedMessage}</span>
                    </div>
                  ) : (
                    <>
                      {belowMinSushi && (
                        <div
                          dir="rtl"
                          className="flex items-center gap-3 rounded-2xl border border-border bg-secondary/50 p-3.5 text-right"
                        >
                          <SmoothImage
                            src={businessInfo.logoUrl || DEFAULT_BRAND_LOGO}
                            alt="تنين كيمورا سوشي"
                            width={566}
                            height={1269}
                            priority
                            className="h-14 w-auto aspect-[566/1269] shrink-0 object-contain select-none"
                          />
                          <p className="text-xs font-semibold leading-relaxed text-foreground">
                            {DRAGON_WARNING_MESSAGE}
                          </p>
                        </div>
                      )}

                      {errorMsg && !belowMinSushi && (
                        <div className="flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive">
                          <AlertCircle className="mt-0.5 size-4 shrink-0" />
                          <span>{errorMsg}</span>
                        </div>
                      )}

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <div>
                          <label htmlFor="customer-name" className="block text-[11px] font-medium text-muted-foreground">
                            Your Name
                          </label>
                          <input
                            id="customer-name"
                            type="text"
                            required
                            value={customerName}
                            onChange={(e) => setCustomerName(e.target.value)}
                            placeholder="Full name"
                            className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-base sm:text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          />
                        </div>
                        <div>
                          <label htmlFor="customer-phone" className="block text-[11px] font-medium text-muted-foreground">
                            Phone Number
                          </label>
                          <input
                            id="customer-phone"
                            type="tel"
                            required
                            value={customerPhone}
                            onChange={(e) => setCustomerPhone(e.target.value)}
                            placeholder="01xxxxxxxxx"
                            className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 font-mono text-base sm:text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="service-type-select" className="block text-[11px] font-medium text-muted-foreground">
                          Order Type
                        </label>
                        <select
                          id="service-type-select"
                          value={serviceType}
                          onChange={(e) => setServiceType(e.target.value as ServiceType)}
                          disabled={availableServiceOptions.length === 0}
                          className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-base sm:text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {availableServiceOptions.map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </select>
                      </div>

                      {serviceType === "Delivery · Local Order" && (
                        <div>
                          <label htmlFor="delivery-address" className="block text-[11px] font-medium text-muted-foreground">
                            Delivery Address (Required)
                          </label>
                          <input
                            id="delivery-address"
                            type="text"
                            required
                            value={deliveryAddress}
                            onChange={(e) => setDeliveryAddress(e.target.value)}
                            placeholder="Area, street, building, floor, apartment"
                            className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-base sm:text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          />
                          {businessInfo.deliveryInfo && (
                            <p className="mt-1 text-xs text-muted-foreground">{businessInfo.deliveryInfo}</p>
                          )}
                        </div>
                      )}

                      <div>
                        <label htmlFor="order-notes" className="block text-[11px] font-medium text-muted-foreground">
                          Notes / Special Requests (optional)
                        </label>
                        <input
                          id="order-notes"
                          type="text"
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          placeholder="Extra soy sauce, ginger, chopstick count, etc."
                          className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-base sm:text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        />
                      </div>

                      {/* Payment Method Selection */}
                      <div dir="rtl" className="space-y-3 rounded-2xl border border-border bg-background/80 p-3.5 text-right">
                        <p className="text-xs font-semibold text-foreground">طريقة الدفع</p>

                        <div className="grid grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setPaymentMethod("vodafone_cash");
                              setErrorMsg(null);
                            }}
                            className={`flex cursor-pointer touch-manipulation flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-[11px] font-medium transition-colors ${
                              paymentMethod === "vodafone_cash"
                                ? "border-foreground bg-foreground text-background"
                                : "border-border bg-card text-foreground hover:bg-secondary"
                            }`}
                          >
                            <Smartphone className="size-4" />
                            <span>فودافون كاش</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setPaymentMethod("instapay");
                              setErrorMsg(null);
                            }}
                            className={`flex cursor-pointer touch-manipulation flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-[11px] font-medium transition-colors ${
                              paymentMethod === "instapay"
                                ? "border-foreground bg-foreground text-background"
                                : "border-border bg-card text-foreground hover:bg-secondary"
                            }`}
                          >
                            <Wallet className="size-4" />
                            <span>إنستاباي</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setPaymentMethod("cash_on_delivery");
                              setErrorMsg(null);
                            }}
                            className={`flex cursor-pointer touch-manipulation flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-[11px] font-medium transition-colors ${
                              paymentMethod === "cash_on_delivery"
                                ? "border-foreground bg-foreground text-background"
                                : "border-border bg-card text-foreground hover:bg-secondary"
                            }`}
                          >
                            <Banknote className="size-4" />
                            <span>عند الاستلام</span>
                          </button>
                        </div>

                        {paymentMethod === "vodafone_cash" && (
                          <div className="space-y-2.5 border-t border-border pt-3 text-xs">
                            <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2">
                              <div>
                                <p className="text-[10px] text-muted-foreground">رقم فودافون كاش</p>
                                <p className="font-mono text-sm font-semibold tabular-nums text-foreground">
                                  {vodafoneNumber}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleCopyNumber("vc", vodafoneNumber)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-border bg-background px-3 py-1.5 text-[11px] font-medium text-foreground hover:bg-secondary"
                              >
                                {copiedId === "vc" ? (
                                  <>
                                    <Check className="size-3" />
                                    <span>تم النسخ</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="size-3" />
                                    <span>نسخ الرقم</span>
                                  </>
                                )}
                              </button>
                            </div>

                            <p className="leading-relaxed text-muted-foreground">
                              حوّل مبلغ <strong className="text-foreground">{total.toLocaleString()} ج.م</strong> على رقم فودافون كاش الموضح، ثم أدخل رقم مرجع العملية أو ارفع صورة التحويل. يظل الطلب قيد مراجعة الدفع حتى تأكيد الإدارة.
                            </p>
                          </div>
                        )}

                        {paymentMethod === "instapay" && (
                          <div className="space-y-2.5 border-t border-border pt-3 text-xs">
                            <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 py-2">
                              <div>
                                <p className="text-[10px] text-muted-foreground">الرقم المسجل على إنستاباي</p>
                                <p className="font-mono text-sm font-semibold tabular-nums text-foreground">
                                  {instaPayIdentifier}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleCopyNumber("ip", instaPayIdentifier)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-border bg-background px-3 py-1.5 text-[11px] font-medium text-foreground hover:bg-secondary"
                              >
                                {copiedId === "ip" ? (
                                  <>
                                    <Check className="size-3" />
                                    <span>تم النسخ</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="size-3" />
                                    <span>نسخ الرقم</span>
                                  </>
                                )}
                              </button>
                            </div>

                            <p className="leading-relaxed text-muted-foreground">
                              افتح تطبيق إنستاباي وحوّل مبلغ <strong className="text-foreground">{total.toLocaleString()} ج.م</strong> إلى الرقم الموضح أعلاه، ثم أدخل رقم مرجع التحويل أو ارفع صورة التحويل للمراجعة.
                            </p>
                          </div>
                        )}

                        {paymentMethod === "cash_on_delivery" && (
                          <p className="border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">
                            الدفع نقداً عند استلام الطلب بدون أي تحويل مسبق أو رفع صور.
                          </p>
                        )}

                        {requiresTransferProof && (
                          <div className="space-y-2.5 pt-1">
                            <div>
                              <label htmlFor="payment-ref" className="block text-[11px] font-medium text-muted-foreground">
                                رقم مرجع العملية / التحويل
                              </label>
                              <input
                                id="payment-ref"
                                type="text"
                                value={paymentReference}
                                onChange={(e) => setPaymentReference(e.target.value)}
                                placeholder="مثال: 84920145"
                                className="mt-1 w-full rounded-lg border border-input bg-card px-3 py-2 font-mono text-base sm:text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                              />
                            </div>

                            <div className="space-y-2">
                              <input
                                ref={proofInputRef}
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                onChange={handleScreenshotUpload}
                                className="hidden"
                              />
                              <button
                                type="button"
                                disabled={uploadingProof}
                                onClick={() => proofInputRef.current?.click()}
                                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-card px-3 py-2.5 text-xs font-medium text-foreground transition-colors hover:bg-secondary disabled:opacity-50"
                              >
                                <ImagePlus className="size-4" />
                                <span>
                                  {uploadingProof
                                    ? "جاري تجهيز صورة التحويل..."
                                    : activeProofPreview
                                      ? "تغيير صورة التحويل"
                                      : "إرفاق صورة التحويل (Screenshot)"}
                                </span>
                              </button>

                              {activeProofPreview && (
                                <div className="relative overflow-hidden rounded-xl border border-border bg-card p-2">
                                  <SmoothImage
                                    src={activeProofPreview}
                                    alt="صورة التحويل المرفقة"
                                    className="max-h-36 w-full rounded-lg object-contain"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setPaymentScreenshotUrl("");
                                      setLocalProofPreviewUrl("");
                                    }}
                                    aria-label="حذف صورة التحويل"
                                    className="absolute top-3 left-3 inline-flex size-7 cursor-pointer items-center justify-center rounded-full bg-background/90 text-foreground shadow"
                                  >
                                    <X className="size-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  <dl className="space-y-1.5 border-t border-border pt-3 text-sm">
                    <div className="flex justify-between text-muted-foreground">
                      <dt>Subtotal</dt>
                      <dd className="font-mono tabular-nums">{subtotal.toLocaleString()} EGP</dd>
                    </div>
                    {totalSavings > 0 && (
                      <div className="flex justify-between text-destructive">
                        <dt>Offers Savings</dt>
                        <dd className="font-mono tabular-nums">-{totalSavings.toLocaleString()} EGP</dd>
                      </div>
                    )}
                    {deliveryFee > 0 && (
                      <div className="flex justify-between text-muted-foreground">
                        <dt>Delivery fee</dt>
                        <dd className="font-mono tabular-nums">{deliveryFee.toLocaleString()} EGP</dd>
                      </div>
                    )}
                    <div className="flex justify-between text-base font-medium text-foreground">
                      <dt>Order Total</dt>
                      <dd className="font-mono tabular-nums">{total.toLocaleString()} EGP</dd>
                    </div>
                  </dl>

                  {belowMinimum && (
                    <p className="text-xs text-destructive">
                      Minimum order amount is {settings.minimumOrderEgp.toLocaleString()} EGP.
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={
                      !settings.orderingEnabled ||
                      availableServiceOptions.length === 0 ||
                      belowMinimum ||
                      uploadingProof
                    }
                    className="inline-flex w-full cursor-pointer touch-manipulation items-center justify-center gap-2 rounded-full bg-foreground px-5 py-3 text-sm font-medium text-background shadow-sm transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    <MessageCircle className="size-4" />
                    <span>{`Place order · ${total.toLocaleString()} EGP`}</span>
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
