"use client";

import React, { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import {
  MapPin,
  Plus,
  Minus,
  LocateFixed,
  Navigation,
  Clock,
} from "lucide-react";
import { TrackingCoordinates } from "@/types/order";

export interface TrackingMapProps {
  customerCoords: TrackingCoordinates | null;
  storeCoords: TrackingCoordinates | null;
  partnerCoords: TrackingCoordinates | null;
  routePolyline?: Array<[number, number]> | null;
  storeName?: string;
  customerAddress?: string;
  partnerName?: string;
  lastLocationUpdatedAt?: string | null;
  distanceRemainingKm?: number | null;
  isDelivered?: boolean;
  isCancelled?: boolean;
  className?: string;
}

function formatLocationTimestamp(ts?: string | null): string | null {
  if (!ts) return null;
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
}

export function TrackingMap({
  customerCoords,
  storeCoords,
  partnerCoords,
  routePolyline,
  storeName = "Tiding Dark Store",
  customerAddress = "Delivery Address",
  partnerName = "Delivery Partner",
  lastLocationUpdatedAt,
  distanceRemainingKm,
  isDelivered = false,
  isCancelled = false,
  className = "h-[300px] sm:h-[400px] lg:h-[480px]",
}: TrackingMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);
  const leafletRef = useRef<any>(null);

  const customerMarkerRef = useRef<any>(null);
  const storeMarkerRef = useRef<any>(null);
  const partnerMarkerRef = useRef<any>(null);
  const partnerRouteRef = useRef<any>(null);
  const storeRouteRef = useRef<any>(null);
  const userInteractedRef = useRef(false);
  const hasFitInitialBoundsRef = useRef(false);

  const [isMapReady, setIsMapReady] = useState(false);

  const hasAnyCoords = Boolean(customerCoords || storeCoords || partnerCoords);
  const formattedUpdatedAt = formatLocationTimestamp(
    lastLocationUpdatedAt || partnerCoords?.updatedAt || partnerCoords?.timestamp
  );

  // Initialize Leaflet instance once when container and at least one coordinate exist
  useEffect(() => {
    if (!hasAnyCoords || typeof window === "undefined" || !mapContainerRef.current) {
      return;
    }
    if (mapInstanceRef.current) return;

    let isMounted = true;

    async function initMap() {
      const L = await import("leaflet");
      if (!isMounted || !mapContainerRef.current) return;

      leafletRef.current = L;

      const initialAnchor = partnerCoords || customerCoords || storeCoords!;
      const map = L.map(mapContainerRef.current, {
        center: [initialAnchor.latitude, initialAnchor.longitude],
        zoom: 15,
        zoomControl: false,
        attributionControl: false,
      });

      map.on("dragstart zoomstart", (e: any) => {
        // Distinguish manual user pan/zoom from programmatic fitBounds
        if (e?.hard !== false) {
          userInteractedRef.current = true;
        }
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
      }).addTo(map);

      mapInstanceRef.current = map;
      setIsMapReady(true);
    }

    initMap();

    return () => {
      isMounted = false;
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
      customerMarkerRef.current = null;
      storeMarkerRef.current = null;
      partnerMarkerRef.current = null;
      partnerRouteRef.current = null;
      storeRouteRef.current = null;
      hasFitInitialBoundsRef.current = false;
      setIsMapReady(false);
    };
  }, [hasAnyCoords]);

  // Synchronize markers, routes, and bounds when real backend coordinates update
  useEffect(() => {
    const map = mapInstanceRef.current;
    const L = leafletRef.current;
    if (!isMapReady || !map || !L) return;

    const createCustomerIcon = () =>
      L.divIcon({
        className: "tiding-customer-pin",
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;">
            <div style="width:34px;height:34px;border-radius:50%;background:#ffffff;border:2.5px solid #10251A;box-shadow:0 4px 12px rgba(0,0,0,0.22);display:flex;align-items:center;justify-content:center;">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="#EAF8EA" stroke="#18A818" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
                <polyline points="9 22 9 12 15 12 15 22"></polyline>
              </svg>
            </div>
            <div style="width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:7px solid #10251A;margin-top:-1px;"></div>
          </div>
        `,
        iconSize: [34, 42],
        iconAnchor: [17, 41],
      });

    const createStoreIcon = () =>
      L.divIcon({
        className: "tiding-store-pin",
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;">
            <div style="width:34px;height:34px;border-radius:10px;background:#081828;border:2px solid #ffffff;box-shadow:0 4px 12px rgba(0,0,0,0.25);display:flex;align-items:center;justify-content:center;">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#78D808" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"></path>
                <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"></path>
                <path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"></path>
                <path d="M2 7h20"></path>
              </svg>
            </div>
            <div style="width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:6px solid #081828;margin-top:-1px;"></div>
          </div>
        `,
        iconSize: [34, 41],
        iconAnchor: [17, 40],
      });

    const createPartnerIcon = () =>
      L.divIcon({
        className: "tiding-partner-pin",
        html: `
          <div style="display:flex;flex-direction:column;align-items:center;">
            <div style="width:38px;height:38px;border-radius:50%;background:#18A818;border:3px solid #ffffff;box-shadow:0 4px 14px rgba(24,168,24,0.45);display:flex;align-items:center;justify-content:center;">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="18.5" cy="17.5" r="3.5"></circle>
                <circle cx="5.5" cy="17.5" r="3.5"></circle>
                <circle cx="15" cy="5" r="1"></circle>
                <path d="M12 17.5V14l-3-3 4-3 2 3h2"></path>
              </svg>
            </div>
            <div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:8px solid #18A818;margin-top:-1px;"></div>
          </div>
        `,
        iconSize: [38, 46],
        iconAnchor: [19, 45],
      });

    // 1. Customer Marker
    if (customerCoords) {
      const latLng: [number, number] = [
        customerCoords.latitude,
        customerCoords.longitude,
      ];
      if (!customerMarkerRef.current) {
        customerMarkerRef.current = L.marker(latLng, {
          icon: createCustomerIcon(),
        })
          .addTo(map)
          .bindPopup(
            `<div style="font-size:12px;"><strong>Delivery Destination</strong><br/><span>${customerAddress}</span></div>`
          );
      } else {
        customerMarkerRef.current.setLatLng(latLng);
      }
    }

    // 2. Store Marker
    if (storeCoords) {
      const latLng: [number, number] = [
        storeCoords.latitude,
        storeCoords.longitude,
      ];
      if (!storeMarkerRef.current) {
        storeMarkerRef.current = L.marker(latLng, {
          icon: createStoreIcon(),
        })
          .addTo(map)
          .bindPopup(
            `<div style="font-size:12px;"><strong>${storeName}</strong><br/><span>Dispatch Store</span></div>`
          );
      } else {
        storeMarkerRef.current.setLatLng(latLng);
      }
    }

    // 3. Delivery Partner Marker (updates smoothly on new coordinates)
    if (partnerCoords) {
      const latLng: [number, number] = [
        partnerCoords.latitude,
        partnerCoords.longitude,
      ];
      if (!partnerMarkerRef.current) {
        partnerMarkerRef.current = L.marker(latLng, {
          icon: createPartnerIcon(),
          zIndexOffset: 1000,
        })
          .addTo(map)
          .bindPopup(
            `<div style="font-size:12px;"><strong style="color:#18A818;">${partnerName}</strong><br/><span>Current location</span></div>`
          );
      } else {
        partnerMarkerRef.current.setLatLng(latLng);
      }
    } else if (partnerMarkerRef.current) {
      map.removeLayer(partnerMarkerRef.current);
      partnerMarkerRef.current = null;
    }

    // 4. Route between Delivery Partner and Customer (and Store context line)
    if (partnerRouteRef.current) {
      map.removeLayer(partnerRouteRef.current);
      partnerRouteRef.current = null;
    }
    if (storeRouteRef.current) {
      map.removeLayer(storeRouteRef.current);
      storeRouteRef.current = null;
    }

    if (routePolyline && routePolyline.length >= 2) {
      partnerRouteRef.current = L.polyline(routePolyline, {
        color: "#18A818",
        weight: 4,
        opacity: 0.9,
        lineCap: "round",
        lineJoin: "round",
      }).addTo(map);
    } else if (partnerCoords && customerCoords) {
      partnerRouteRef.current = L.polyline(
        [
          [partnerCoords.latitude, partnerCoords.longitude],
          [customerCoords.latitude, customerCoords.longitude],
        ],
        {
          color: "#18A818",
          weight: 4,
          opacity: 0.9,
          dashArray: "8, 8",
          lineCap: "round",
        }
      ).addTo(map);
    }

    if (storeCoords && partnerCoords) {
      storeRouteRef.current = L.polyline(
        [
          [storeCoords.latitude, storeCoords.longitude],
          [partnerCoords.latitude, partnerCoords.longitude],
        ],
        {
          color: "#64746A",
          weight: 2.5,
          opacity: 0.5,
          dashArray: "4, 6",
        }
      ).addTo(map);
    } else if (storeCoords && customerCoords && !partnerCoords) {
      storeRouteRef.current = L.polyline(
        [
          [storeCoords.latitude, storeCoords.longitude],
          [customerCoords.latitude, customerCoords.longitude],
        ],
        {
          color: "#18A818",
          weight: 3.5,
          opacity: 0.75,
          dashArray: "6, 8",
        }
      ).addTo(map);
    }

    // 5. Auto-fit bounds to show relevant markers
    const points: [number, number][] = [];
    if (customerCoords) points.push([customerCoords.latitude, customerCoords.longitude]);
    if (storeCoords) points.push([storeCoords.latitude, storeCoords.longitude]);
    if (partnerCoords) points.push([partnerCoords.latitude, partnerCoords.longitude]);
    if (routePolyline && routePolyline.length >= 2) {
      points.push(...routePolyline);
    }

    if (points.length > 0 && (!hasFitInitialBoundsRef.current || !userInteractedRef.current)) {
      if (points.length === 1) {
        map.setView(points[0], 15, { animate: hasFitInitialBoundsRef.current });
      } else {
        const bounds = L.latLngBounds(points);
        map.fitBounds(bounds, {
          padding: [48, 48],
          maxZoom: 16,
          animate: hasFitInitialBoundsRef.current,
        });
      }
      hasFitInitialBoundsRef.current = true;
    }
  }, [
    isMapReady,
    customerCoords,
    storeCoords,
    partnerCoords,
    routePolyline,
    storeName,
    customerAddress,
    partnerName,
  ]);

  const handleRecenter = () => {
    const map = mapInstanceRef.current;
    const L = leafletRef.current;
    if (!map || !L) return;

    userInteractedRef.current = false;
    const points: [number, number][] = [];
    if (customerCoords) points.push([customerCoords.latitude, customerCoords.longitude]);
    if (storeCoords) points.push([storeCoords.latitude, storeCoords.longitude]);
    if (partnerCoords) points.push([partnerCoords.latitude, partnerCoords.longitude]);

    if (points.length === 1) {
      map.setView(points[0], 15, { animate: true });
    } else if (points.length > 1) {
      map.fitBounds(L.latLngBounds(points), {
        padding: [48, 48],
        maxZoom: 16,
        animate: true,
      });
    }
  };

  const handleZoomIn = () => {
    mapInstanceRef.current?.zoomIn();
  };

  const handleZoomOut = () => {
    mapInstanceRef.current?.zoomOut();
  };

  if (!hasAnyCoords) {
    return (
      <div
        className={`relative w-full ${className} flex flex-col items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface-secondary)] p-6 text-center space-y-3`}
      >
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white border border-[var(--border)] text-[var(--primary)] shadow-2xs">
          <MapPin className="h-6 w-6" />
        </div>
        <div className="space-y-1 max-w-sm">
          <p className="text-sm font-bold text-[var(--text-primary)]">
            Live Map Waiting for Coordinates
          </p>
          <p className="text-xs text-[var(--text-secondary)]">
            {isCancelled
              ? "Tracking map is unavailable for cancelled orders."
              : isDelivered
              ? "Order has been delivered."
              : "Location coordinates from the store or delivery partner will appear here automatically as soon as they are available."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative w-full ${className} overflow-hidden rounded-2xl border border-[var(--border)] bg-[#eef2ec] shadow-xs`}
    >
      {/* Leaflet Map Canvas */}
      <div ref={mapContainerRef} className="w-full h-full z-0" />

      {/* Top Left: Live Location & Distance Chips */}
      <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-2 max-w-[calc(100%-4.5rem)]">
        {partnerCoords && !isDelivered && !isCancelled && (
          <div className="inline-flex items-center gap-2 rounded-full bg-white/95 backdrop-blur-xs px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] shadow-md border border-[var(--border)]">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--primary)] opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--primary)]" />
            </span>
            <Navigation className="h-3.5 w-3.5 text-[var(--primary)]" />
            <span>
              {distanceRemainingKm !== null && distanceRemainingKm !== undefined
                ? `${partnerName} is ${distanceRemainingKm} km away`
                : `${partnerName} is on the move`}
            </span>
          </div>
        )}

        {formattedUpdatedAt && (
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/95 backdrop-blur-xs px-3 py-1.5 text-[11px] font-medium text-[var(--text-secondary)] shadow-md border border-[var(--border)]">
            <Clock className="h-3 w-3 text-[var(--primary)]" />
            <span>Updated {formattedUpdatedAt}</span>
          </div>
        )}
      </div>

      {/* Top Right: Zoom & Recenter Controls */}
      <div className="absolute top-3 right-3 z-10 flex flex-col gap-1.5">
        <button
          type="button"
          onClick={handleRecenter}
          title="Fit all locations"
          aria-label="Recenter map to fit route"
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/95 text-[var(--text-primary)] shadow-md border border-[var(--border)] hover:bg-[var(--surface-secondary)] cursor-pointer transition-colors"
        >
          <LocateFixed className="h-4 w-4 text-[var(--primary)]" />
        </button>
        <button
          type="button"
          onClick={handleZoomIn}
          title="Zoom in"
          aria-label="Zoom in"
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/95 text-[var(--text-primary)] shadow-md border border-[var(--border)] hover:bg-[var(--surface-secondary)] cursor-pointer transition-colors"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleZoomOut}
          title="Zoom out"
          aria-label="Zoom out"
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/95 text-[var(--text-primary)] shadow-md border border-[var(--border)] hover:bg-[var(--surface-secondary)] cursor-pointer transition-colors"
        >
          <Minus className="h-4 w-4" />
        </button>
      </div>

      {/* Bottom Left: Map Legend */}
      <div className="absolute bottom-3 left-3 z-10 hidden sm:flex items-center gap-3 rounded-xl bg-white/95 backdrop-blur-xs px-3 py-1.5 text-[11px] font-medium text-[var(--text-secondary)] shadow-sm border border-[var(--border)]">
        {storeCoords && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#081828]" />
            Store
          </span>
        )}
        {partnerCoords && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#18A818]" />
            Partner
          </span>
        )}
        {customerCoords && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border-2 border-[#10251A] bg-white" />
            You
          </span>
        )}
      </div>

      {/* Bottom Right: OpenStreetMap Attribution */}
      <div className="absolute bottom-1.5 right-2.5 z-10 rounded bg-white/80 px-1.5 py-0.5 text-[10px] text-[var(--text-muted)] pointer-events-none">
        © OpenStreetMap contributors
      </div>
    </div>
  );
}
