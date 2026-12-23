import { Link } from "@inertiajs/react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  ExternalLink,
  Loader2,
  LocateFixed,
  PackageCheck,
  RefreshCw,
  Send,
  Truck,
  Type,
  UserRound,
} from "lucide-react";
import {
  AdminPage,
  Button,
  Card,
  Chip,
  Dialog,
  EmptyState,
  Field,
  IconButton,
  Input,
  SearchInput,
  SegmentedTabs,
  Textarea,
  buttonClass,
} from "@/Components/Admin/ui";
import DesignPreview from "@/Pages/Design/Components/DesignPreview";
import { renderSnapshotToPng, renderTextLayerToPng } from "@/Pages/Design/utils/renderSnapshotToPng";
import type { PricePreviewLayer, PricePreviewSnapshot } from "@/Pages/Design/Canvas/Canvas";
import { AdminOrdersProvider, useAdminOrders, type AdminOrderItem } from "@/Context/AdminOrdersContext";
import { AdminOrderReturnsProvider, useAdminOrderReturns } from "@/Context/AdminOrderReturnsContext";
import AdminOrderReturnsPanel, { FloatingNotices, ProgressSteps, ViewFilter } from "@/Pages/Admin/Orders/ReturnsPanel";
import { designTypeLabel, normalizeDesignType } from "@/Utils/designType";

declare global {
  interface Window {
    google?: any;
  }
}

const STATUS_STEPS = ["Order placed", "Preparing", "Packed", "Dispatched", "Delivered"];
const GOOGLE_MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string) || "YOUR_GOOGLE_MAPS_API_KEY";

type AdminCoords = { lat: number; lng: number };
type DropoffPoint = {
  id: string;
  placeId?: string | null;
  name: string;
  address: string;
  mapsUrl: string;
  distanceMiles?: number | null;
  openingHours?: string | null;
  openNow?: boolean | null;
};

const VIEW_LABELS: Record<string, string> = {
  front: "Front",
  back: "Back",
  leftSleeve: "Left sleeve",
  rightSleeve: "Right sleeve",
};

const PARCEL_SIZE_PRESETS: Record<
  "very_small" | "small" | "medium" | "large",
  { label: string; description: string; image: string }
> = {
  very_small: {
    label: "Very small",
    description: "Fits through a letterbox. Great for t-shirts, thin clothing, documents.",
    image: "/images/Admin/parcels/Verysmall.png",
  },
  small: {
    label: "Small",
    description: "Good for shoes, hoodies, small boxed items.",
    image: "/images/Admin/parcels/Small.png",
  },
  medium: {
    label: "Medium",
    description: "Good for multiple clothing items and bulkier goods.",
    image: "/images/Admin/parcels/Medium.png",
  },
  large: {
    label: "Large",
    description: "Good for large multi-item orders.",
    image: "/images/Admin/parcels/Large.png",
  },
};

const formatMoney = (value?: number | null) => `£${Number(value || 0).toFixed(2)}`;

const formatDate = (value?: string | null) => {
  if (!value) return "N/A";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

const formatDateOnly = (value?: string | null) => {
  if (!value) return "N/A";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
};

const londonDateKey = () => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const day = parts.find((part) => part.type === "day")?.value || "01";
  const month = parts.find((part) => part.type === "month")?.value || "01";
  const year = parts.find((part) => part.type === "year")?.value || "1970";

  return `${year}-${month}-${day}`;
};

const normalizedStatus = (status?: string | null) => (status || "").toLowerCase().replace(/\s+/g, "_").trim();

const toDisplayStatus = (status?: string | null) => {
  const s = normalizedStatus(status);
  if (s.includes("cancel")) return "Cancelled";
  if (s.includes("deliver")) return "Delivered";
  if (s.includes("dispatch") || s.includes("out_for_delivery") || s.includes("outfordelivery")) return "Dispatched";
  if (s.includes("pack")) return "Packed";
  if (s.includes("production") || s.includes("process")) return "Preparing";
  return "Order placed";
};

const statusToStepIndex = (status?: string | null) => {
  const s = normalizedStatus(status);
  if (s.includes("cancel")) return 0;
  if (s.includes("deliver")) return 4;
  if (s.includes("dispatch") || s.includes("out_for_delivery") || s.includes("outfordelivery")) return 3;
  if (s.includes("pack")) return 2;
  if (s.includes("production") || s.includes("process")) return 1;
  return 0;
};

const statusTone = (status?: string | null): "danger" | "success" | "info" | "gold" => {
  const s = normalizedStatus(status);
  if (s.includes("cancel")) return "danger";
  if (s.includes("deliver")) return "success";
  if (s.includes("dispatch") || s.includes("out_for_delivery") || s.includes("outfordelivery")) return "info";
  return "gold";
};

const asSnapshot = (value: unknown): PricePreviewSnapshot | undefined => {
  if (!value || typeof value !== "object") return undefined;
  const maybeSnapshot = value as PricePreviewSnapshot;
  if (!maybeSnapshot.baseImage || !Array.isArray(maybeSnapshot.layers)) return undefined;
  return maybeSnapshot;
};

const downloadDataUrl = (dataUrl: string, fileName: string) => {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
};

const detectCourierProvider = (service?: string | null) => {
  const value = (service || "").trim().toLowerCase();
  if (!value) return "Courier";
  if (value.includes("royal")) return "Royal Mail";
  if (value.includes("evri") || value.includes("hermes")) return "Evri";
  if (value.includes("dpd")) return "DPD";
  if (value.includes("ups")) return "UPS";
  if (value.includes("dhl")) return "DHL";
  if (value.includes("fedex")) return "FedEx";
  if (value.includes("yodel")) return "Yodel";
  return service?.trim() || "Courier";
};

const dropoffQueriesForCourier = (courier: string) => {
  const value = courier.toLowerCase();
  if (value.includes("royal")) return ["Royal Mail delivery office", "Post Office parcel drop off"];
  if (value.includes("evri")) return ["Evri parcelshop", "Evri drop off point"];
  if (value.includes("dpd")) return ["DPD pickup shop", "DPD drop off point"];
  if (value.includes("ups")) return ["UPS Access Point"];
  if (value.includes("dhl")) return ["DHL Service Point"];
  if (value.includes("fedex")) return ["FedEx drop off"];
  return [`${courier} drop off point`, `${courier} parcel shop`];
};

const toRadians = (value: number) => (value * Math.PI) / 180;
const distanceInMiles = (from: AdminCoords, to: AdminCoords) => {
  const earthKm = 6371;
  const dLat = toRadians(to.lat - from.lat);
  const dLng = toRadians(to.lng - from.lng);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(toRadians(from.lat)) * Math.cos(toRadians(to.lat)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return (earthKm * c) * 0.621371;
};

const getAdminCoords = async (): Promise<AdminCoords> => {
  if (!("geolocation" in navigator)) {
    throw new Error("Geolocation is not available in this browser.");
  }

  return new Promise<AdminCoords>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({ lat: position.coords.latitude, lng: position.coords.longitude });
      },
      () => reject(new Error("Location permission is required to find nearby drop-off points.")),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 120000 }
    );
  });
};

const loadGoogleMapsPlaces = async () => {
  if (window.google?.maps?.places) return window.google;

  if (window.google?.maps && typeof window.google.maps.importLibrary === "function") {
    await window.google.maps.importLibrary("places");
    if (window.google?.maps?.places) return window.google;
  }

  if (!GOOGLE_MAPS_API_KEY || GOOGLE_MAPS_API_KEY === "YOUR_GOOGLE_MAPS_API_KEY") {
    throw new Error("Google Maps API key is missing.");
  }

  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-google-maps="admin-orders-dropoff"]');
    if (existing) {
      if (window.google?.maps?.places) {
        resolve();
        return;
      }
      const onLoad = () => resolve();
      const onError = () => reject(new Error("Unable to load Google Maps."));
      existing.addEventListener("load", onLoad, { once: true });
      existing.addEventListener("error", onError, { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_MAPS_API_KEY}&libraries=places&loading=async`;
    script.async = true;
    script.defer = true;
    script.dataset.googleMaps = "admin-orders-dropoff";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Unable to load Google Maps."));
    document.head.appendChild(script);
  });

  if (!window.google?.maps?.places) {
    throw new Error("Google Places library is unavailable.");
  }

  return window.google;
};

const findNearestDropoffPoints = async (courier: string, origin: AdminCoords): Promise<DropoffPoint[]> => {
  const googleApi = await loadGoogleMapsPlaces();
  const map = new googleApi.maps.Map(document.createElement("div"));
  const placesService = new googleApi.maps.places.PlacesService(map);
  const queries = dropoffQueriesForCourier(courier);
  const collected: DropoffPoint[] = [];
  const weekdayName = new Intl.DateTimeFormat("en-GB", { weekday: "long" }).format(new Date()).toLowerCase();

  const runQuery = (query: string) => new Promise<any[]>((resolve, reject) => {
    placesService.textSearch(
      {
        query,
        location: new googleApi.maps.LatLng(origin.lat, origin.lng),
        radius: 15000,
      },
      (results: any[], status: string) => {
        if (status === googleApi.maps.places.PlacesServiceStatus.OK || status === "OK") {
          resolve(results || []);
          return;
        }
        if (status === googleApi.maps.places.PlacesServiceStatus.ZERO_RESULTS || status === "ZERO_RESULTS") {
          resolve([]);
          return;
        }
        reject(new Error("Unable to fetch courier drop-off points right now."));
      }
    );
  });

  for (const query of queries) {
    const results = await runQuery(query);
    for (const result of results) {
      const name = String(result?.name || "").trim();
      const address = String(result?.formatted_address || "").trim();
      if (!name || !address) continue;
      const placeId = String(result?.place_id || "").trim();
      const location = result?.geometry?.location;
      const lat = typeof location?.lat === "function" ? Number(location.lat()) : null;
      const lng = typeof location?.lng === "function" ? Number(location.lng()) : null;
      const distanceMiles = lat !== null && lng !== null ? distanceInMiles(origin, { lat, lng }) : null;

      collected.push({
        id: placeId || `${name}-${address}`,
        placeId: placeId || null,
        name,
        address,
        mapsUrl: placeId
          ? `https://www.google.com/maps/place/?q=place_id:${encodeURIComponent(placeId)}`
          : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name} ${address}`)}`,
        distanceMiles,
        openingHours: null,
        openNow: null,
      });
    }
  }

  const deduped = Array.from(new Map(collected.map((point) => [point.id, point])).values());
  deduped.sort((a, b) => (a.distanceMiles ?? Number.MAX_SAFE_INTEGER) - (b.distanceMiles ?? Number.MAX_SAFE_INTEGER));
  const topCandidates = deduped.slice(0, 6);

  const getPlaceDetails = (placeId: string) => new Promise<{ openingHours: string | null; openNow: boolean | null }>((resolve) => {
    placesService.getDetails(
      {
        placeId,
        fields: ["opening_hours"],
      },
      (result: any, status: string) => {
        if (status !== googleApi.maps.places.PlacesServiceStatus.OK && status !== "OK") {
          resolve({ openingHours: null, openNow: null });
          return;
        }

        const openNow = typeof result?.opening_hours?.open_now === "boolean"
          ? Boolean(result.opening_hours.open_now)
          : null;
        const weekdayText: string[] = Array.isArray(result?.opening_hours?.weekday_text)
          ? result.opening_hours.weekday_text
          : [];
        const todayLine = weekdayText.find((line) => line.toLowerCase().startsWith(`${weekdayName}:`)) || null;
        const openingHours = todayLine ? todayLine.replace(/^[^:]+:\s*/, "").trim() : null;

        resolve({ openingHours, openNow });
      }
    );
  });

  const enriched = await Promise.all(
    topCandidates.map(async (point) => {
      if (!point.placeId) return point;
      const details = await getPlaceDetails(point.placeId);
      return {
        ...point,
        openingHours: details.openingHours,
        openNow: details.openNow,
      };
    })
  );

  return enriched;
};

const getPrimaryAction = (status?: string | null): { label: string; targetStatus: string; requiresTracking?: boolean } | null => {
  const s = normalizedStatus(status);

  if (s.includes("cancel") || s.includes("deliver")) return null;
  if (s.includes("dispatch") || s.includes("out_for_delivery") || s.includes("outfordelivery")) return null;
  if (s.includes("pack")) return { label: "Start dispatch", targetStatus: "start_dispatch" };
  if (s.includes("production") || s.includes("process")) return { label: "Mark packed", targetStatus: "packed" };
  return { label: "Start production", targetStatus: "in_production" };
};

const getPreviewEntriesForItem = (item?: AdminOrderItem | null) => {
  if (!item) return [] as Array<{ viewKey: string; snapshot: PricePreviewSnapshot }>;

  const fromViews = Object.entries(item.preview_by_view || {})
    .map(([viewKey, snapshot]) => ({ viewKey, snapshot: asSnapshot(snapshot) }))
    .filter((entry): entry is { viewKey: string; snapshot: PricePreviewSnapshot } => Boolean(entry.snapshot));

  if (fromViews.length > 0) return fromViews;

  const fallback = asSnapshot(item.preview_snapshot);
  return fallback ? [{ viewKey: "front", snapshot: fallback }] : [];
};

/** DesignPreview needs a width in pixels: give it whatever room its box has, up to `maxSize`. */
function FitDesignPreview({
  snapshot,
  alt,
  maxSize,
  fillHeight = false,
}: {
  snapshot: PricePreviewSnapshot;
  alt: string;
  maxSize: number;
  /** Also fit the box's height. Only for boxes with a fixed height. */
  fillHeight?: boolean;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const node = boxRef.current;
    if (!node) return;
    const measure = () => setBox({ width: node.clientWidth, height: node.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const ratio = (snapshot.canvasHeight || 1000) / (snapshot.canvasWidth || 1000);
  const width = Math.floor(Math.min(box.width, maxSize, fillHeight && box.height ? box.height / ratio : maxSize));

  return (
    <div ref={boxRef} className={`flex w-full min-w-0 items-center justify-center ${fillHeight ? "h-full" : ""}`}>
      {width > 0 ? <DesignPreview snapshot={snapshot} width={width} alt={alt} /> : null}
    </div>
  );
}

function OrdersWorkspace() {
  const {
    loadingOrders,
    loadingOrderDetail,
    saving,
    orders,
    selectedOrderId,
    selectedOrder,
    newOrdersCount,
    error,
    refreshOrders,
    selectOrder,
    updateStatus,
    sendMessage,
    generateLabel,
    archiveOrder,
  } = useAdminOrders();
  const {
    pendingCount: pendingReturnsCount,
    loadingList: loadingReturns,
    refreshReturnRequests,
  } = useAdminOrderReturns();

  const [search, setSearch] = useState("");
  const [ordersView, setOrdersView] = useState<"active" | "archived" | "all">("active");
  const [dispatchTracking, setDispatchTracking] = useState("");
  const [messageSubject, setMessageSubject] = useState("");
  const [messageBody, setMessageBody] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [showInstructions, setShowInstructions] = useState(false);
  const [showParcelSizes, setShowParcelSizes] = useState(false);
  const [reviewingItemId, setReviewingItemId] = useState<number | null>(null);
  const [reviewDesignIndex, setReviewDesignIndex] = useState(0);
  const [completedItemIds, setCompletedItemIds] = useState<number[]>([]);
  const [activeProductionItemId, setActiveProductionItemId] = useState<number | null>(null);
  const [activeDesignIndex, setActiveDesignIndex] = useState(0);
  const [productionStage, setProductionStage] = useState<"production" | "packaging">("production");
  const [dispatchStage, setDispatchStage] = useState<"idle" | "dispatch">("idle");
  const [showCompletedImages, setShowCompletedImages] = useState(false);
  const [dropoffLoading, setDropoffLoading] = useState(false);
  const [dropoffError, setDropoffError] = useState<string | null>(null);
  const [dropoffPoints, setDropoffPoints] = useState<DropoffPoint[]>([]);
  const [adminCoords, setAdminCoords] = useState<AdminCoords | null>(null);
  const [dropoffOpen, setDropoffOpen] = useState(false);
  const [activeAdminSection, setActiveAdminSection] = useState<"orders" | "returns">("orders");
  // Below xl the list and the order take turns on screen. View state only.
  const [orderOpenOnSmall, setOrderOpenOnSmall] = useState(false);

  useEffect(() => {
    setDispatchTracking(selectedOrder?.shippo_tracking_number || "");
  }, [selectedOrder?.id, selectedOrder?.status, selectedOrder?.shippo_tracking_number]);

  useEffect(() => {
    setCompletedItemIds([]);
    setActiveProductionItemId(selectedOrder?.items?.[0]?.id ?? null);
    setActiveDesignIndex(0);
    setProductionStage("production");
    setDispatchStage("idle");
    setShowCompletedImages(false);
    setDropoffLoading(false);
    setDropoffError(null);
    setDropoffPoints([]);
    setAdminCoords(null);
    setDropoffOpen(false);
  }, [selectedOrder?.id]);

  useEffect(() => {
    const selectedStatus = normalizedStatus(selectedOrder?.status);
    if (!selectedStatus.includes("production") && !selectedStatus.includes("process")) {
      setProductionStage("production");
      setShowCompletedImages(false);
    }
    if (!selectedStatus.includes("pack")) {
      setDispatchStage("idle");
      setDropoffLoading(false);
      setDropoffError(null);
      setDropoffPoints([]);
      setAdminCoords(null);
      setDropoffOpen(false);
    }
  }, [selectedOrder?.status]);

  const filteredOrders = useMemo(() => {
    const byArchiveState = orders.filter((order) => {
      if (ordersView === "all") return true;
      if (ordersView === "archived") return Boolean(order.archived_at);
      return !order.archived_at;
    });

    const query = search.trim().toLowerCase();
    if (!query) return byArchiveState;

    return byArchiveState.filter((order) =>
      [
        order.order_number,
        order.customer_name,
        order.customer_email || "",
        order.status || "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [orders, search, ordersView]);

  const stepIndex = statusToStepIndex(selectedOrder?.status);
  const primaryAction = getPrimaryAction(selectedOrder?.status);
  const normalizedSelectedStatus = normalizedStatus(selectedOrder?.status);
  const isProductionMode = normalizedSelectedStatus.includes("production") || normalizedSelectedStatus.includes("process");
  const isPackedMode = normalizedSelectedStatus.includes("pack");
  const isDeliveredMode = normalizedSelectedStatus.includes("deliver");
  const isPackagingReviewMode = isProductionMode && productionStage === "packaging";
  const showProductionPanel = isProductionMode && productionStage === "production";
  const showPackagingPanel = isPackagingReviewMode;
  const showDispatchPanel = isPackedMode && dispatchStage === "dispatch";
  const isDeliveryStage = normalizedSelectedStatus.includes("dispatch") || normalizedSelectedStatus.includes("deliver");
  const canTemporarilyMarkDelivered =
    normalizedSelectedStatus.includes("dispatch")
    && !normalizedSelectedStatus.includes("deliver");
  const showPackedNotes = isPackedMode || isDeliveryStage;
  const postageService = selectedOrder?.shippo_selected_service || selectedOrder?.shipping_rate || "Carrier selected automatically";
  const courierProvider = detectCourierProvider(postageService);
  const postagePricePaid = Number(selectedOrder?.shipping || selectedOrder?.delivery_price || 0);
  const isTimedDelivery = String(selectedOrder?.delivery_type || "").toUpperCase() === "TIMED";
  const requiredShipDate = selectedOrder?.calculated_ship_date || null;
  const selectedDeliveryDate = selectedOrder?.selected_delivery_date || null;
  const dispatchLockedByDate = Boolean(
    isTimedDelivery
    && requiredShipDate
    && londonDateKey() < requiredShipDate
  );

  const productionItems = selectedOrder?.items || [];
  const completedSet = useMemo(() => new Set(completedItemIds), [completedItemIds]);
  const pendingProductionItems = useMemo(
    () => productionItems.filter((item) => !completedSet.has(item.id)),
    [completedSet, productionItems]
  );
  const completedCount = productionItems.length - pendingProductionItems.length;
  const allItemsDone = productionItems.length > 0 && pendingProductionItems.length === 0;

  useEffect(() => {
    if (!allItemsDone) {
      setShowCompletedImages(false);
    }
  }, [allItemsDone]);

  const activeProductionItem = useMemo(() => {
    if (!productionItems.length) return null;
    if (activeProductionItemId) {
      const explicit = productionItems.find((item) => item.id === activeProductionItemId);
      if (explicit) return explicit;
    }
    return pendingProductionItems[0] || productionItems[0] || null;
  }, [activeProductionItemId, pendingProductionItems, productionItems]);

  useEffect(() => {
    if (activeProductionItem?.id) {
      setActiveProductionItemId(activeProductionItem.id);
    } else {
      setActiveProductionItemId(null);
    }
  }, [activeProductionItem?.id]);

  useEffect(() => {
    setActiveDesignIndex(0);
  }, [activeProductionItem?.id]);

  useEffect(() => {
    setReviewDesignIndex(0);
  }, [reviewingItemId]);

  const activePreviewEntries = useMemo(
    () => getPreviewEntriesForItem(activeProductionItem),
    [activeProductionItem]
  );
  const safeDesignIndex = activePreviewEntries.length > 0 ? Math.min(activeDesignIndex, activePreviewEntries.length - 1) : 0;
  const activePreview = activePreviewEntries[safeDesignIndex] || null;
  const activeViewAssets = useMemo(() => {
    const layers = activePreview?.snapshot?.layers;
    if (!Array.isArray(layers)) return [];

    return layers
      .map((layer, index) => {
        const candidate = layer as { url?: unknown; type?: unknown };
        const url = typeof candidate.url === "string" ? candidate.url.trim() : "";
        if (!url) return null;
        return {
          id: `${safeDesignIndex}-${index}-${url}`,
          url,
          type: typeof candidate.type === "string" ? candidate.type : "asset",
        };
      })
      .filter((entry): entry is { id: string; url: string; type: string } => Boolean(entry));
  }, [activePreview?.snapshot?.layers, safeDesignIndex]);
  const activeViewTextAssets = useMemo(() => {
    const layers = activePreview?.snapshot?.layers;
    if (!Array.isArray(layers)) return [];

    return layers
      .map((layer, index) => {
        const candidate = layer as {
          type?: unknown;
          text?: unknown;
          fontFamily?: unknown;
          fontSize?: unknown;
          size?: { w?: number; h?: number };
        };
        if (candidate.type !== "text") return null;

        const textValue = typeof candidate.text === "string" ? candidate.text : "";
        if (!textValue.trim()) return null;

        const fontFamily = typeof candidate.fontFamily === "string" && candidate.fontFamily.trim() !== ""
          ? candidate.fontFamily
          : "Arial";
        const fontSize = Number(candidate.fontSize ?? 24);
        const width = Math.max(1, Math.round(Number(candidate.size?.w ?? 0)));
        const height = Math.max(1, Math.round(Number(candidate.size?.h ?? 0)));

        return {
          id: `${safeDesignIndex}-text-${index}`,
          index,
          text: textValue,
          fontFamily,
          fontSize: Number.isFinite(fontSize) ? fontSize : 24,
          width,
          height,
          layer: layer as PricePreviewLayer,
        };
      })
      .filter((entry): entry is {
        id: string;
        index: number;
        text: string;
        fontFamily: string;
        fontSize: number;
        width: number;
        height: number;
        layer: PricePreviewLayer;
      } => Boolean(entry));
  }, [activePreview?.snapshot?.layers, safeDesignIndex]);

  const topActionLabel = useMemo(() => {
    if (!primaryAction) return "";
    if (isProductionMode && primaryAction.targetStatus === "packed") {
      return productionStage === "production" ? "Move to packaging" : "Confirm packaging";
    }
    if (isPackedMode && primaryAction.targetStatus === "start_dispatch") {
      return dispatchStage === "dispatch" ? "Dispatch is open below" : "Start dispatch";
    }
    return primaryAction.label;
  }, [dispatchStage, isPackedMode, isProductionMode, primaryAction, productionStage]);

  const reviewingItem = useMemo(
    () => selectedOrder?.items?.find((item) => item.id === reviewingItemId) || null,
    [reviewingItemId, selectedOrder?.items]
  );
  const reviewingEntries = useMemo(
    () => getPreviewEntriesForItem(reviewingItem),
    [reviewingItem]
  );
  const safeReviewIndex = reviewingEntries.length > 0 ? Math.min(reviewDesignIndex, reviewingEntries.length - 1) : 0;
  const reviewingEntry = reviewingEntries[safeReviewIndex] || null;

  const applyStatus = async (status: string, trackingNumber?: string) => {
    try {
      await updateStatus(status, trackingNumber);
      if (status === "dispatched") {
        setNotice(`Order #${selectedOrder?.order_number || ""} dispatched. Customer timeline and tracking are updated.`);
      } else {
        setNotice(`Order updated: ${toDisplayStatus(status)}.`);
      }
    } catch {
      // Error shown in context
    }
  };

  const handlePrimaryAction = async () => {
    if (!primaryAction) return;

    if (primaryAction.targetStatus === "packed" && isProductionMode && !allItemsDone) {
      setNotice("Mark all products as done before moving to packaging.");
      return;
    }

    if (primaryAction.targetStatus === "packed" && isProductionMode && productionStage === "production") {
      setProductionStage("packaging");
      setNotice("Production complete. Review packaging and confirm when packed.");
      return;
    }

    if (primaryAction.targetStatus === "start_dispatch" && isPackedMode) {
      if (dispatchStage === "dispatch") return;
      setDispatchStage("dispatch");
      setNotice("Dispatch is open. Generate a shipping label, then confirm dispatch.");
      return;
    }

    const tracking = dispatchTracking.trim() || selectedOrder?.shippo_tracking_number || "";
    if (primaryAction.requiresTracking && !tracking) {
      setNotice("Add a tracking number before dispatching.");
      return;
    }

    await applyStatus(primaryAction.targetStatus, primaryAction.requiresTracking ? tracking : undefined);
    if (primaryAction.targetStatus === "packed") {
      setProductionStage("production");
      setNotice("Packaging confirmed. Move onto dispatching products.");
    }
  };

  const handleGenerateLabel = async () => {
    try {
      await generateLabel();
      setNotice("Delivery label generated successfully.");
    } catch {
      // Error shown via context state.
    }
  };

  const handleArchiveDeliveredOrder = async () => {
    if (!isDeliveredMode) return;
    try {
      await archiveOrder();
      setNotice(`Order #${selectedOrder?.order_number || ""} archived.`);
    } catch {
      // Error shown via context state.
    }
  };

  const fetchDropoffPoints = async () => {
    setDropoffLoading(true);
    setDropoffError(null);
    try {
      const coords = await getAdminCoords();
      setAdminCoords(coords);
      const points = await findNearestDropoffPoints(courierProvider, coords);
      setDropoffPoints(points);
      if (points.length === 0) {
        setDropoffError(`No ${courierProvider} drop-off points were found nearby.`);
      }
    } catch (fetchError) {
      setDropoffPoints([]);
      setDropoffError(fetchError instanceof Error ? fetchError.message : "Unable to load drop-off points.");
    } finally {
      setDropoffLoading(false);
    }
  };

  useEffect(() => {
    if (!showDispatchPanel || !dropoffOpen || dropoffLoading || dropoffPoints.length > 0) return;
    void fetchDropoffPoints();
    // Intentionally depends on courier + panel visibility.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showDispatchPanel, dropoffOpen, courierProvider]);

  const handleSendMessage = async () => {
    if (!messageBody.trim()) return;
    try {
      const result = await sendMessage(messageBody.trim(), messageSubject.trim() || undefined);
      setNotice(`Message sent.${result.sent_to_inbox ? " Inbox sent." : ""}${result.sent_email ? " Email sent." : ""}`);
      setMessageBody("");
      setMessageSubject("");
    } catch {
      // Error shown in context
    }
  };

  const markCurrentProductDone = () => {
    if (!activeProductionItem) return;

    setCompletedItemIds((prev) => {
      if (prev.includes(activeProductionItem.id)) return prev;
      const next = [...prev, activeProductionItem.id];
      const nextPending = productionItems.filter((item) => !next.includes(item.id));
      setActiveProductionItemId(nextPending[0]?.id ?? activeProductionItem.id);
      if (nextPending.length === 0) {
        setNotice("All products marked done. You can now move to packaging.");
      }
      return next;
    });
  };

  const goToPreviousProduct = () => {
    if (!activeProductionItem) return;
    const index = productionItems.findIndex((item) => item.id === activeProductionItem.id);
    if (index <= 0) return;
    setActiveProductionItemId(productionItems[index - 1]?.id ?? null);
  };

  const openOrder = (orderId: number) => {
    void selectOrder(orderId);
    setOrderOpenOnSmall(true);
    if (window.matchMedia("(max-width: 1279px)").matches) window.scrollTo({ top: 0 });
  };

  const handleRefresh = () => {
    void refreshOrders();
    if (activeAdminSection === "returns") void refreshReturnRequests();
  };

  const hasOrders = orders.length > 0;
  const orderCounts = {
    active: orders.filter((order) => !order.archived_at).length,
    archived: orders.filter((order) => Boolean(order.archived_at)).length,
    all: orders.length,
  };
  const pageDescription =
    activeAdminSection === "returns"
      ? pendingReturnsCount > 0
        ? `${pendingReturnsCount} ${pendingReturnsCount === 1 ? "return is" : "returns are"} waiting for a decision.`
        : "No returns are waiting for a decision."
      : loadingOrders && !hasOrders
        ? "Loading your orders."
        : `${orders.length} ${orders.length === 1 ? "order" : "orders"}, ${newOrdersCount} new.`;
  const refreshing = activeAdminSection === "returns" ? loadingReturns : loadingOrders;
  const hasTracking = Boolean(dispatchTracking.trim() || selectedOrder?.shippo_tracking_number);
  const showWorkspace = showProductionPanel || showPackagingPanel || showDispatchPanel;
  const addressLines = selectedOrder
    ? [
        selectedOrder.address_line1,
        selectedOrder.address_line2,
        selectedOrder.city,
        selectedOrder.postcode,
        selectedOrder.country,
      ].filter(Boolean)
    : [];

  const chipToggleClass = (selected: boolean) =>
    `min-h-[40px] max-w-full rounded-xl border px-3.5 py-1.5 text-left text-sm font-medium transition ${
      selected
        ? "border-admin-ink bg-admin-tint text-admin-ink"
        : "border-admin-line-strong bg-white text-admin-body hover:bg-admin-sunken"
    }`;

  return (
    <>
      <AdminPage
        title="Orders"
        width="wide"
        description={pageDescription}
        actions={
          <Button
            onClick={handleRefresh}
            icon={<RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />}
          >
            Refresh
          </Button>
        }
      >
        <SegmentedTabs
          tabs={[
            { key: "orders", label: "Orders", count: newOrdersCount },
            { key: "returns", label: "Returns", count: pendingReturnsCount },
          ]}
          value={activeAdminSection}
          onChange={setActiveAdminSection}
        />

        {activeAdminSection === "returns" ? (
          <AdminOrderReturnsPanel />
        ) : (
          <>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[340px_minmax(0,1fr)] xl:items-start">
              <Card
                padding="none"
                className={`min-w-0 overflow-hidden xl:sticky xl:top-6 ${orderOpenOnSmall ? "hidden xl:block" : ""}`}
              >
                <div className="space-y-3 p-4">
                  <SearchInput
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search order, customer, email"
                    aria-label="Search orders"
                  />
                  <ViewFilter value={ordersView} onChange={setOrdersView} counts={orderCounts} />
                </div>

                {loadingOrders && !hasOrders ? (
                  <p className="flex items-center gap-2 border-t border-admin-line px-4 py-6 text-[15px] text-admin-muted">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading orders...
                  </p>
                ) : filteredOrders.length === 0 ? (
                  <div className="border-t border-admin-line">
                    <EmptyState compact title="No orders found" />
                  </div>
                ) : (
                  <ul
                    className={`divide-y divide-admin-line border-t border-admin-line xl:max-h-[calc(100vh-13rem)] xl:overflow-y-auto ${
                      loadingOrders ? "opacity-60" : ""
                    }`}
                  >
                    {filteredOrders.map((order) => {
                      const active = order.id === selectedOrderId;
                      return (
                        <li key={order.id}>
                          <button
                            type="button"
                            onClick={() => openOrder(order.id)}
                            disabled={loadingOrders}
                            aria-current={active ? "true" : undefined}
                            className={`block w-full px-4 py-3.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-admin-gold ${
                              active ? "xl:bg-admin-tint" : "hover:bg-admin-canvas"
                            }`}
                          >
                            <span className="flex items-center justify-between gap-3">
                              <span className="flex min-w-0 items-center gap-2">
                                {order.is_new ? (
                                  <span className="h-2 w-2 shrink-0 rounded-full bg-admin-danger" title="New order">
                                    <span className="sr-only">New order</span>
                                  </span>
                                ) : null}
                                <span className="truncate text-[15px] font-semibold text-admin-ink">#{order.order_number}</span>
                              </span>
                              <span className="shrink-0 text-[15px] tabular-nums text-admin-ink">{formatMoney(order.total)}</span>
                            </span>
                            <span className="mt-1.5 flex items-center justify-between gap-3">
                              <span className="min-w-0 truncate text-sm text-admin-body">
                                {order.customer_name} · {order.items_count} item{order.items_count === 1 ? "" : "s"}
                              </span>
                              <Chip tone={statusTone(order.status)} className="!text-[13px]">
                                {toDisplayStatus(order.status)}
                              </Chip>
                            </span>
                            <span className="mt-1 block text-[13px] text-admin-muted">{formatDate(order.created_at)}</span>
                            {order.archived_at ? (
                              <span className="block text-[13px] text-admin-muted">Archived {formatDate(order.archived_at)}</span>
                            ) : null}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Card>

              <div className={`min-w-0 flex-col gap-6 ${orderOpenOnSmall ? "flex" : "hidden xl:flex"}`}>
                <div className="-mb-2 xl:hidden">
                  <Button variant="ghost" icon={<ArrowLeft className="h-4 w-4" />} onClick={() => setOrderOpenOnSmall(false)}>
                    All orders
                  </Button>
                </div>

                {loadingOrderDetail ? (
                  <Card>
                    <p className="flex items-center gap-2 py-6 text-[15px] text-admin-muted">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading order...
                    </p>
                  </Card>
                ) : !selectedOrder ? (
                  <Card>
                    <EmptyState title="Select an order to begin" />
                  </Card>
                ) : (
                  <>
                    {/* What to do next */}
                    <Card>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                            <h2 className="break-all text-xl font-semibold text-admin-ink">#{selectedOrder.order_number}</h2>
                            <Chip tone={statusTone(selectedOrder.status)} className="!text-[13px]">
                              {toDisplayStatus(selectedOrder.status)}
                            </Chip>
                          </div>
                          <p className="mt-1 text-sm text-admin-muted">
                            Placed {formatDate(selectedOrder.created_at)} by {selectedOrder.customer_name}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Link href={`/orders/${selectedOrder.order_number}`} target="_blank" className={buttonClass("secondary", "sm")}>
                            Open receipt
                            <ExternalLink className="h-4 w-4" />
                          </Link>
                          {isDeliveryStage ? (
                            selectedOrder.shippo_label_url ? (
                              <a
                                href={selectedOrder.shippo_label_url}
                                target="_blank"
                                rel="noreferrer"
                                className={buttonClass("secondary", "sm")}
                              >
                                Delivery label
                                <ExternalLink className="h-4 w-4" />
                              </a>
                            ) : (
                              <Button onClick={() => void generateLabel()} disabled={saving}>
                                Generate label
                              </Button>
                            )
                          ) : null}
                        </div>
                      </div>

                      <ProgressSteps
                        className="mt-6 sm:grid-cols-5"
                        steps={STATUS_STEPS.map((label, index) => ({
                          label,
                          state: index < stepIndex ? "done" : index === stepIndex ? "current" : "todo",
                        }))}
                      />

                      <div className="mt-6 space-y-4 border-t border-admin-line pt-5">
                        {!primaryAction ? (
                          <p className="text-[15px] text-admin-body">
                            {normalizedStatus(selectedOrder.status).includes("deliver")
                              ? "Delivered to the customer. No more fulfilment is needed."
                              : normalizedStatus(selectedOrder.status).includes("dispatch")
                                ? "Dispatched. Waiting for courier delivery updates."
                                : "No action available."}
                          </p>
                        ) : primaryAction.requiresTracking ? (
                          <Input
                            value={dispatchTracking}
                            onChange={(event) => setDispatchTracking(event.target.value)}
                            placeholder="Enter tracking number"
                            aria-label="Tracking number"
                          />
                        ) : null}

                        <div className="flex flex-wrap items-center gap-2">
                          {primaryAction ? (
                            <Button
                              variant={showDispatchPanel ? "secondary" : "primary"}
                              size="md"
                              className="w-full sm:w-auto sm:min-w-[220px]"
                              icon={<PackageCheck className="h-4 w-4" />}
                              onClick={() => void handlePrimaryAction()}
                              disabled={
                                saving
                                || (isProductionMode && primaryAction.targetStatus === "packed" && !allItemsDone)
                                || (isPackedMode && primaryAction.targetStatus === "start_dispatch" && dispatchStage === "dispatch")
                              }
                            >
                              {topActionLabel}
                            </Button>
                          ) : null}
                          {!primaryAction && canTemporarilyMarkDelivered ? (
                            <Button onClick={() => void applyStatus("delivered")} disabled={saving}>
                              Mark as delivered (temporary)
                            </Button>
                          ) : null}
                          {isDeliveredMode ? (
                            <Button
                              icon={<Archive className="h-4 w-4" />}
                              onClick={() => void handleArchiveDeliveredOrder()}
                              disabled={saving}
                            >
                              Archive delivered order
                            </Button>
                          ) : null}
                          <Button
                            variant="ghost"
                            className="sm:ml-auto"
                            icon={<CircleHelp className="h-4 w-4" />}
                            onClick={() => setShowInstructions(true)}
                          >
                            Instructions
                          </Button>
                        </div>

                        {showProductionPanel && !allItemsDone ? (
                          <p className="text-[13px] text-admin-muted">Mark every product complete below to move to packaging.</p>
                        ) : null}

                        {(selectedOrder.shippo_tracking_number || selectedOrder.tracking_url) ? (
                          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-admin-body">
                            <span className="inline-flex min-w-0 items-center gap-2">
                              <Truck className="h-4 w-4 shrink-0 text-admin-muted" />
                              <span className="min-w-0 break-all">Tracking: {selectedOrder.shippo_tracking_number}</span>
                            </span>
                            {selectedOrder.tracking_url ? (
                              <a
                                href={selectedOrder.tracking_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex min-h-[40px] items-center gap-1.5 font-semibold text-admin-accent underline underline-offset-4"
                              >
                                Open tracking
                                <ExternalLink className="h-4 w-4" />
                              </a>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    </Card>

                    {showWorkspace ? (
                      showProductionPanel ? (
                        <Card
                          title="Make the items"
                          actions={<p className="text-sm text-admin-muted">{completedCount} of {productionItems.length} done</p>}
                        >
                          <div className="space-y-5">
                            {pendingProductionItems.length > 0 ? (
                              <div className="flex flex-wrap gap-2">
                                {pendingProductionItems.map((item, index) => (
                                  <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => setActiveProductionItemId(item.id)}
                                    aria-pressed={activeProductionItem?.id === item.id}
                                    className={chipToggleClass(activeProductionItem?.id === item.id)}
                                  >
                                    {index + 1}. {item.product_name} • {designTypeLabel(normalizeDesignType(item.design_type))}
                                  </button>
                                ))}
                              </div>
                            ) : null}

                            {activeProductionItem || allItemsDone ? (
                              <>
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                  <p className="min-w-0 text-[15px] font-semibold text-admin-ink">
                                    {allItemsDone && !showCompletedImages
                                      ? `All products have been marked as complete and made (${completedCount}/${productionItems.length})`
                                      : activeProductionItem
                                        ? `${activeProductionItem.product_name} · Qty ${activeProductionItem.quantity} · ${designTypeLabel(normalizeDesignType(activeProductionItem.design_type))}`
                                        : "All products have been marked as complete and made"}
                                  </p>
                                  <div className="flex flex-wrap items-center gap-2">
                                    {allItemsDone && !showCompletedImages ? (
                                      <Button
                                        onClick={() => {
                                          setShowCompletedImages(true);
                                          setActiveProductionItemId(productionItems[0]?.id ?? null);
                                        }}
                                      >
                                        Review images again
                                      </Button>
                                    ) : (
                                      <>
                                        <Button
                                          onClick={goToPreviousProduct}
                                          disabled={!activeProductionItem || productionItems.findIndex((item) => item.id === activeProductionItem.id) <= 0}
                                        >
                                          Go back
                                        </Button>
                                        {allItemsDone ? (
                                          <Button onClick={() => setShowCompletedImages(false)}>Hide images</Button>
                                        ) : (
                                          <Button variant="primary" onClick={markCurrentProductDone} disabled={saving}>
                                            Mark product complete
                                          </Button>
                                        )}
                                      </>
                                    )}
                                  </div>
                                </div>

                                {(!allItemsDone || showCompletedImages) && activeProductionItem ? (
                                  <div className="space-y-4">
                                    <div className="flex items-center gap-2">
                                      {/* On phones the view buttons underneath do this job, so the picture gets the width. */}
                                      <IconButton
                                        label="Previous view"
                                        className="hidden sm:inline-flex"
                                        onClick={() => setActiveDesignIndex((value) => (value === 0 ? activePreviewEntries.length - 1 : value - 1))}
                                        disabled={activePreviewEntries.length <= 1}
                                      >
                                        <ChevronLeft className="h-4 w-4" />
                                      </IconButton>

                                      <div className="flex min-h-[260px] min-w-0 flex-1 items-center justify-center rounded-xl bg-admin-sunken p-2 sm:min-h-[360px] sm:p-4">
                                        {activePreview?.snapshot ? (
                                          <FitDesignPreview
                                            snapshot={activePreview.snapshot}
                                            maxSize={560}
                                            alt={`${activeProductionItem.product_name}-${activePreview.viewKey}`}
                                          />
                                        ) : (
                                          <img loading="lazy" decoding="async"
                                            src={activeProductionItem.image_url || "/images/placeholder.jpg"}
                                            alt={activeProductionItem.product_name}
                                            className="max-h-[360px] max-w-full rounded-lg object-contain"
                                          />
                                        )}
                                      </div>

                                      <IconButton
                                        label="Next view"
                                        className="hidden sm:inline-flex"
                                        onClick={() => setActiveDesignIndex((value) => (value === activePreviewEntries.length - 1 ? 0 : value + 1))}
                                        disabled={activePreviewEntries.length <= 1}
                                      >
                                        <ChevronRight className="h-4 w-4" />
                                      </IconButton>
                                    </div>

                                    {activePreviewEntries.length > 0 ? (
                                      <div className="flex flex-wrap justify-center gap-2">
                                        {activePreviewEntries.map((entry, index) => (
                                          <button
                                            key={`${activeProductionItem.id}-${entry.viewKey}`}
                                            type="button"
                                            onClick={() => setActiveDesignIndex(index)}
                                            aria-pressed={safeDesignIndex === index}
                                            className={chipToggleClass(safeDesignIndex === index)}
                                          >
                                            {VIEW_LABELS[entry.viewKey] || entry.viewKey}
                                          </button>
                                        ))}
                                      </div>
                                    ) : null}

                                    {(activeViewAssets.length > 0 || activeViewTextAssets.length > 0) ? (
                                      <div className="grid gap-x-8 gap-y-5 md:grid-cols-2">
                                        {activeViewAssets.length > 0 ? (
                                          <div className="min-w-0">
                                            <h3 className="text-[15px] font-semibold text-admin-ink">Image files</h3>
                                            <ul className="mt-1 divide-y divide-admin-line">
                                              {activeViewAssets.map((asset, index) => (
                                                <li key={asset.id} className="flex min-h-[64px] items-center gap-3 py-2.5">
                                                  <img loading="lazy" decoding="async" src={asset.url} alt={`Asset ${index + 1}`} className="h-12 w-12 shrink-0 rounded-lg bg-admin-sunken object-cover" />
                                                  <span className="min-w-0 flex-1 text-sm text-admin-body">Image {index + 1}</span>
                                                  <Button
                                                    onClick={() => {
                                                      const link = document.createElement("a");
                                                      link.href = asset.url;
                                                      link.download = `${selectedOrder?.order_number || "order"}_item${activeProductionItem.id}_asset${index + 1}.png`;
                                                      document.body.appendChild(link);
                                                      link.click();
                                                      link.remove();
                                                    }}
                                                  >
                                                    Download
                                                  </Button>
                                                </li>
                                              ))}
                                            </ul>
                                          </div>
                                        ) : null}

                                        {activeViewTextAssets.length > 0 ? (
                                          <div className="min-w-0">
                                            <h3 className="text-[15px] font-semibold text-admin-ink">Text</h3>
                                            <ul className="mt-1 divide-y divide-admin-line">
                                              {activeViewTextAssets.map((asset, index) => (
                                                <li key={asset.id} className="flex items-start gap-3 py-2.5">
                                                  <div className="min-w-0 flex-1">
                                                    <p className="line-clamp-2 break-words text-[15px] text-admin-ink">{asset.text}</p>
                                                    <p className="truncate text-[13px] text-admin-body">
                                                      Font: <span style={{ fontFamily: asset.fontFamily }}>{asset.fontFamily}</span>
                                                    </p>
                                                    <p className="text-[13px] text-admin-muted">
                                                      Size: {Math.round(asset.fontSize)}px • Canvas: {asset.width}x{asset.height}
                                                    </p>
                                                  </div>
                                                  <Button
                                                    icon={<Type className="h-4 w-4" />}
                                                    onClick={async () => {
                                                      const png = await renderTextLayerToPng(asset.layer);
                                                      if (!png) return;
                                                      downloadDataUrl(
                                                        png,
                                                        `${selectedOrder?.order_number || "order"}_item${activeProductionItem.id}_${activePreview?.viewKey || "front"}_text${index + 1}.png`
                                                      );
                                                    }}
                                                  >
                                                    Download
                                                  </Button>
                                                </li>
                                              ))}
                                            </ul>
                                          </div>
                                        ) : null}
                                      </div>
                                    ) : null}

                                    <div className="flex justify-end border-t border-admin-line pt-4">
                                      <Button
                                        onClick={async () => {
                                          if (!selectedOrder || !activeProductionItem || !activePreview?.snapshot) return;
                                          const png = await renderSnapshotToPng(activePreview.snapshot);
                                          if (!png) return;
                                          downloadDataUrl(
                                            png,
                                            `${selectedOrder.order_number}_item${activeProductionItem.id}_${activePreview.viewKey}_full-design.png`
                                          );
                                        }}
                                        disabled={!activePreview?.snapshot}
                                      >
                                        Download full image
                                      </Button>
                                    </div>
                                  </div>
                                ) : null}
                              </>
                            ) : (
                              <p className="text-[15px] text-admin-muted">There is nothing left to make on this order.</p>
                            )}
                          </div>
                        </Card>
                      ) : showDispatchPanel ? (
                        <Card
                          title="Send the order"
                          actions={
                            <Button variant="ghost" onClick={() => setDispatchStage("idle")}>
                              Close dispatch
                            </Button>
                          }
                        >
                          <div className="divide-y divide-admin-line">
                            {isTimedDelivery ? (
                              <section className="pb-5">
                                <h3 className="text-[15px] font-semibold text-admin-ink">Timed delivery</h3>
                                <dl className="mt-2 grid gap-3 sm:grid-cols-2">
                                  <div>
                                    <dt className="text-[13px] text-admin-muted">Customer selected delivery</dt>
                                    <dd className="text-[15px] font-semibold">{formatDateOnly(selectedDeliveryDate)}</dd>
                                  </div>
                                  <div>
                                    <dt className="text-[13px] text-admin-muted">Dispatch on</dt>
                                    <dd className="text-[15px] font-semibold">{formatDateOnly(requiredShipDate)}</dd>
                                  </div>
                                </dl>
                                {dispatchLockedByDate ? (
                                  <p className="mt-3 rounded-xl bg-admin-warn-tint px-4 py-3 text-sm font-medium text-admin-warn">
                                    Dispatch is locked until {formatDateOnly(requiredShipDate)} to meet the timed delivery date.
                                  </p>
                                ) : (
                                  <p className="mt-3 text-sm text-admin-success">
                                    Dispatch window is open. You can dispatch this timed order now.
                                  </p>
                                )}
                              </section>
                            ) : null}

                            <dl className={`grid gap-3 pb-5 sm:grid-cols-3 ${isTimedDelivery ? "pt-5" : ""}`}>
                              <div className="min-w-0">
                                <dt className="text-[13px] text-admin-muted">Postage service</dt>
                                <dd className="break-words text-[15px] font-semibold">{postageService}</dd>
                              </div>
                              <div className="min-w-0">
                                <dt className="text-[13px] text-admin-muted">Courier</dt>
                                <dd className="break-words text-[15px] font-semibold">{courierProvider}</dd>
                              </div>
                              <div>
                                <dt className="text-[13px] text-admin-muted">Postage paid</dt>
                                <dd className="text-[15px] font-semibold">{formatMoney(postagePricePaid)}</dd>
                              </div>
                            </dl>

                            <section className="py-5">
                              <h3 className="text-[15px] font-semibold text-admin-ink">Shipping label</h3>
                              <p className="mt-0.5 text-sm text-admin-muted">
                                Makes a Shippo label from the delivery address and fills in the tracking number.
                              </p>
                              <div className="mt-3 flex flex-wrap items-center gap-2">
                                <Button
                                  variant={hasTracking ? "secondary" : "primary"}
                                  onClick={() => void handleGenerateLabel()}
                                  disabled={saving}
                                >
                                  Generate shipping label
                                </Button>
                                {selectedOrder.shippo_label_url ? (
                                  <>
                                    <a
                                      href={selectedOrder.shippo_label_url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className={buttonClass("secondary", "sm")}
                                    >
                                      Download label
                                    </a>
                                    <a
                                      href={selectedOrder.shippo_label_url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className={buttonClass("secondary", "sm")}
                                    >
                                      Print label
                                    </a>
                                  </>
                                ) : null}
                              </div>
                            </section>

                            <Field label="Tracking number" htmlFor="dispatch-tracking" className="py-5">
                              <Input
                                id="dispatch-tracking"
                                value={dispatchTracking}
                                onChange={(event) => setDispatchTracking(event.target.value)}
                                placeholder="Filled in when you generate a label"
                              />
                            </Field>

                            <section className="py-5">
                              <div className="flex flex-wrap items-center gap-2">
                                <Button onClick={() => setDropoffOpen((prev) => !prev)}>
                                  {dropoffOpen ? "Close drop-off points" : "Find nearest drop-off points"}
                                </Button>
                                {dropoffOpen ? (
                                  <Button
                                    variant="ghost"
                                    icon={<LocateFixed className="h-4 w-4" />}
                                    onClick={() => void fetchDropoffPoints()}
                                    disabled={dropoffLoading}
                                  >
                                    Refresh nearest points
                                  </Button>
                                ) : null}
                              </div>

                              {dropoffOpen ? (
                                <>
                                  <p className="mt-3 text-sm text-admin-body">
                                    Nearby {courierProvider} drop-off points, based on where you are now.
                                  </p>

                                  {adminCoords ? (
                                    <p className="mt-1 text-[13px] text-admin-muted">
                                      Using your location: {adminCoords.lat.toFixed(4)}, {adminCoords.lng.toFixed(4)}
                                    </p>
                                  ) : null}

                                  {dropoffLoading ? (
                                    <p className="mt-3 text-sm text-admin-muted">Finding nearby drop-off points...</p>
                                  ) : null}

                                  {dropoffError ? (
                                    <p className="mt-3 rounded-xl bg-admin-warn-tint px-4 py-3 text-sm font-medium text-admin-warn">{dropoffError}</p>
                                  ) : null}

                                  {!dropoffLoading && dropoffPoints.length > 0 ? (
                                    <ul className="mt-2 divide-y divide-admin-line">
                                      {dropoffPoints.map((point) => (
                                        <li key={point.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                                          <div className="min-w-0 flex-1 basis-[220px]">
                                            <p className="text-[15px] font-semibold text-admin-ink">{point.name}</p>
                                            <p className="text-sm text-admin-body">{point.address}</p>
                                            <p className="text-[13px] text-admin-muted">
                                              {typeof point.distanceMiles === "number" ? `${point.distanceMiles.toFixed(1)} miles away` : "Nearby"}
                                              {" · "}Hours today: {point.openingHours || "Not available"}
                                              {typeof point.openNow === "boolean" ? ` (${point.openNow ? "Open now" : "Closed now"})` : ""}
                                            </p>
                                          </div>
                                          <a href={point.mapsUrl} target="_blank" rel="noreferrer" className={buttonClass("secondary", "sm")}>
                                            Open in Maps
                                          </a>
                                        </li>
                                      ))}
                                    </ul>
                                  ) : null}
                                </>
                              ) : null}
                            </section>

                            <div className="flex justify-end pt-5">
                              <Button
                                variant={hasTracking ? "primary" : "secondary"}
                                size="md"
                                className="w-full sm:w-auto"
                                onClick={() => void applyStatus("dispatched", dispatchTracking.trim() || selectedOrder.shippo_tracking_number || "")}
                                disabled={saving || dispatchLockedByDate || !(dispatchTracking.trim() || selectedOrder.shippo_tracking_number)}
                              >
                                Confirm dispatch
                              </Button>
                            </div>
                          </div>
                        </Card>
                      ) : (
                        <Card title="Pack the items" actions={<Button onClick={() => setShowParcelSizes(true)}>Parcel sizes</Button>}>
                          <ul className="divide-y divide-admin-line">
                            {selectedOrder.items.map((item) => (
                              <li key={`parcel-${item.id}`} className="flex gap-4 py-4 first:pt-0">
                                <img loading="lazy" decoding="async"
                                  src={item.image_url || "/images/placeholder.jpg"}
                                  alt={item.product_name}
                                  className="h-16 w-16 shrink-0 rounded-xl bg-admin-sunken object-cover"
                                />
                                <div className="flex min-w-0 flex-1 flex-col gap-3 md:flex-row md:gap-6">
                                  <div className="min-w-0 md:flex-1">
                                    <p className="text-[15px] font-semibold text-admin-ink">{item.product_name}</p>
                                    <p className="text-sm text-admin-body">
                                      Qty {item.quantity} · Size {item.size || "N/A"} · Colour {item.colour || "N/A"}
                                    </p>
                                    <p className="text-sm text-admin-muted">
                                      Design type: {designTypeLabel(normalizeDesignType(item.design_type))}
                                    </p>
                                  </div>
                                  <div className="min-w-0 md:w-[240px]">
                                    <p className="text-[13px] text-admin-muted">Packaging size</p>
                                    <p className="text-[15px] font-semibold text-admin-ink">{item.parcel_size_label || "Not set"}</p>
                                    <p className="text-sm text-admin-body">{item.parcel_size_instructions || "No instructions set."}</p>
                                  </div>
                                </div>
                              </li>
                            ))}
                          </ul>

                          <dl className="space-y-2 border-t border-admin-line pt-4 text-[15px]">
                            <div>
                              <dt className="inline font-semibold">Gift packaging: </dt>
                              <dd className="inline">
                                {selectedOrder.gift_packaging ? "Selected" : "Not selected"} ({formatMoney(selectedOrder.gift_packaging_cost || 0)})
                              </dd>
                            </div>
                            <div className="break-words">
                              <dt className="inline font-semibold">Gift message: </dt>
                              <dd className="inline">{selectedOrder.gift_message?.trim() || "No custom gift message was left."}</dd>
                            </div>
                          </dl>
                        </Card>
                      )
                    ) : (
                      <>
                        {!isDeliveredMode ? (
                          <Card title="Items" padding="none">
                            <ul className="divide-y divide-admin-line border-t border-admin-line">
                              {selectedOrder.items.map((item) => (
                                <li key={item.id} className="flex gap-4 px-5 py-4 sm:px-6">
                                  <button
                                    type="button"
                                    onClick={() => window.open(item.image_url || "/images/placeholder.jpg", "_blank")}
                                    aria-label={`Open picture of ${item.product_name}`}
                                    className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-admin-sunken"
                                  >
                                    <img loading="lazy" decoding="async" src={item.image_url || "/images/placeholder.jpg"} alt={item.product_name} className="h-full w-full object-cover" />
                                  </button>
                                  <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center">
                                    <div className="min-w-0 sm:flex-1">
                                      <p className="text-[15px] font-semibold text-admin-ink">{item.product_name}</p>
                                      <p className="text-sm text-admin-body">
                                        Qty {item.quantity} · Size {item.size || "N/A"} · Colour {item.colour || "N/A"}
                                      </p>
                                      <p className="text-sm text-admin-muted">
                                        Design type: {designTypeLabel(normalizeDesignType(item.design_type))}
                                      </p>
                                      {showPackedNotes ? (
                                        <ul className="mt-2 space-y-1 text-sm text-admin-body">
                                          <li className="flex items-center gap-2">
                                            <CheckCircle2 className="h-4 w-4 shrink-0 text-admin-success" />
                                            Packed in '{item.parcel_size_label || "assigned"}' packaging.
                                          </li>
                                          {selectedOrder.gift_packaging ? (
                                            <li className="flex items-center gap-2">
                                              <CheckCircle2 className="h-4 w-4 shrink-0 text-admin-success" />
                                              Gift wrapped{selectedOrder.gift_message?.trim() ? " with custom message." : "."}
                                            </li>
                                          ) : null}
                                        </ul>
                                      ) : null}
                                    </div>
                                    <div className="flex flex-wrap items-center justify-between gap-3 sm:shrink-0 sm:justify-end">
                                      <p className="text-[15px] tabular-nums text-admin-ink">{formatMoney(item.line_total)}</p>
                                      <Button onClick={() => setReviewingItemId(item.id)}>Review design</Button>
                                    </div>
                                  </div>
                                </li>
                              ))}
                            </ul>
                          </Card>
                        ) : null}

                        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 sm:grid-cols-[repeat(2,minmax(0,1fr))] sm:items-start">
                          <Card title="Customer and address">
                            <div className="space-y-4">
                              <div>
                                <p className="break-words text-[15px] font-semibold text-admin-ink">{selectedOrder.customer_name}</p>
                                <p className="break-all text-sm text-admin-body">
                                  {selectedOrder.customer_email || selectedOrder.email || "No email"}
                                </p>
                              </div>
                              <address className="break-words text-[15px] not-italic text-admin-body">
                                {addressLines.map((line, index) => (
                                  <span key={index} className="block">{line}</span>
                                ))}
                              </address>
                              <dl className="grid grid-cols-2 gap-3 text-sm">
                                <div className="min-w-0">
                                  <dt className="text-[13px] text-admin-muted">First name</dt>
                                  <dd className="break-words">{selectedOrder.first_name || "N/A"}</dd>
                                </div>
                                <div className="min-w-0">
                                  <dt className="text-[13px] text-admin-muted">Last name</dt>
                                  <dd className="break-words">{selectedOrder.last_name || "N/A"}</dd>
                                </div>
                              </dl>
                              {selectedOrder.user?.id ? (
                                <Link href={`/admin/users/${selectedOrder.user.id}`} target="_blank" className={buttonClass("secondary", "sm")}>
                                  <UserRound className="h-4 w-4" />
                                  Open customer profile
                                </Link>
                              ) : (
                                <p className="text-sm text-admin-muted">Guest account</p>
                              )}
                            </div>
                          </Card>

                          <Card title="Price breakdown">
                            <dl className="space-y-2.5 text-[15px] tabular-nums text-admin-body">
                              {[
                                ["Subtotal", formatMoney(selectedOrder.subtotal)],
                                ["Discount", `-${formatMoney(selectedOrder.discount_amount)}`],
                                ["VAT", formatMoney(selectedOrder.vat)],
                                ["Shipping", formatMoney(selectedOrder.shipping)],
                              ].map(([label, value]) => (
                                <div key={label} className="flex justify-between gap-3">
                                  <dt>{label}</dt>
                                  <dd>{value}</dd>
                                </div>
                              ))}
                              <div className="flex justify-between gap-3 border-t border-admin-line pt-3 text-lg font-semibold text-admin-ink">
                                <dt>Total</dt>
                                <dd>{formatMoney(selectedOrder.total)}</dd>
                              </div>
                            </dl>
                          </Card>
                        </div>

                        {!isDeliveredMode ? (
                          <Card title="Message the customer">
                            <div className="space-y-3">
                              <Input
                                value={messageSubject}
                                onChange={(event) => setMessageSubject(event.target.value)}
                                placeholder="Subject (optional)"
                                aria-label="Subject"
                              />
                              <Textarea
                                value={messageBody}
                                onChange={(event) => setMessageBody(event.target.value)}
                                rows={4}
                                placeholder="Ask the customer for any missing details..."
                                aria-label="Message"
                              />
                              <Button
                                icon={<Send className="h-4 w-4" />}
                                onClick={() => void handleSendMessage()}
                                disabled={saving || !messageBody.trim()}
                              >
                                Send message
                              </Button>
                            </div>
                          </Card>
                        ) : null}
                      </>
                    )}
                  </>
                )}
              </div>
            </div>

            <p className={`text-[13px] text-admin-muted ${orderOpenOnSmall ? "hidden xl:block" : ""}`}>
              How orders work: check the designs, start production, pack, then dispatch with tracking. The courier updates delivery automatically.
            </p>
          </>
        )}
      </AdminPage>

      {activeAdminSection === "orders" ? (
        <FloatingNotices notice={notice} error={error} onDismissNotice={() => setNotice(null)} />
      ) : null}

      <Dialog
        open={activeAdminSection === "orders" && showInstructions}
        onClose={() => setShowInstructions(false)}
        title="How to process an order"
      >
        <ol className="list-decimal space-y-3 pl-5 text-[15px] text-admin-body">
          <li>Check order details and confirm product customisation.</li>
          <li>Press Start production to begin making the order.</li>
          <li>Review each item design and mark each product complete.</li>
          <li>Confirm all produced items are present and quality checked.</li>
          <li>Fold and pack each item securely.</li>
          <li>Add invoice and dispatch documents.</li>
          <li>Seal parcel and proceed to dispatch with tracking.</li>
        </ol>
      </Dialog>

      <Dialog
        open={activeAdminSection === "orders" && showParcelSizes}
        onClose={() => setShowParcelSizes(false)}
        title="Parcel sizes"
        size="lg"
      >
        <div className="grid gap-x-6 gap-y-6 sm:grid-cols-2">
          {Object.entries(PARCEL_SIZE_PRESETS).map(([key, preset]) => (
            <div key={key}>
              <img loading="lazy" decoding="async" src={preset.image} alt={`${preset.label} parcel`} className="h-28 w-full rounded-xl bg-admin-sunken object-contain p-2" />
              <p className="mt-2 text-[15px] font-semibold text-admin-ink">{preset.label}</p>
              <p className="text-sm text-admin-muted">{preset.description}</p>
            </div>
          ))}
        </div>
      </Dialog>

      {activeAdminSection === "orders" && reviewingItem ? (
        <Dialog
          open
          onClose={() => setReviewingItemId(null)}
          title={reviewingItem.product_name}
          description={designTypeLabel(normalizeDesignType(reviewingItem.design_type))}
          size="lg"
          footer={
            reviewingEntry ? (
              <>
                <div className="mr-auto flex items-center gap-2">
                  <IconButton
                    label="Previous view"
                    disabled={reviewingEntries.length <= 1}
                    onClick={() => setReviewDesignIndex((value) => (value === 0 ? reviewingEntries.length - 1 : value - 1))}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </IconButton>
                  <p className="min-w-[72px] text-center text-sm font-medium text-admin-body">
                    {VIEW_LABELS[reviewingEntry.viewKey] || reviewingEntry.viewKey}
                  </p>
                  <IconButton
                    label="Next view"
                    disabled={reviewingEntries.length <= 1}
                    onClick={() => setReviewDesignIndex((value) => (value === reviewingEntries.length - 1 ? 0 : value + 1))}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </IconButton>
                </div>
                <Button
                  onClick={async () => {
                    if (!selectedOrder) return;
                    const png = await renderSnapshotToPng(reviewingEntry.snapshot);
                    if (!png) return;
                    downloadDataUrl(
                      png,
                      `${selectedOrder.order_number}_item${reviewingItem.id}_${reviewingEntry.viewKey}_design.png`
                    );
                  }}
                >
                  Download PNG
                </Button>
              </>
            ) : undefined
          }
        >
          <div className="h-[min(55vh,520px)] rounded-xl bg-admin-sunken p-2">
            {reviewingEntry ? (
              <FitDesignPreview
                snapshot={reviewingEntry.snapshot}
                maxSize={650}
                fillHeight
                alt={`${reviewingItem.product_name}-${reviewingEntry.viewKey}`}
              />
            ) : (
              <img loading="lazy" decoding="async"
                src={reviewingItem.image_url || "/images/placeholder.jpg"}
                alt={reviewingItem.product_name}
                className="h-full w-full rounded-lg object-contain"
              />
            )}
          </div>
        </Dialog>
      ) : null}
    </>
  );
}

export default function AdminOrdersPage() {
  return (
    <AdminOrdersProvider>
      <AdminOrderReturnsProvider>
        <OrdersWorkspace />
      </AdminOrderReturnsProvider>
    </AdminOrdersProvider>
  );
}
