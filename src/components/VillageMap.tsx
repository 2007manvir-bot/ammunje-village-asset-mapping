import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  AdvancedMarkerProps,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Compass, ExternalLink, Layers, Navigation, X } from 'lucide-react';
import { AMMUNJE_CENTER, CATEGORY_MAP, VillageAsset } from '../types/assets';

const ATTRIBUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';
const Z_INDEX_SELECTED = 1000;
const Z_INDEX_HOVER = 999;

type MapViewType = 'roadmap' | 'hybrid' | 'satellite';

export interface RouteSummary {
  distanceMeters: number;
  durationMillis: number;
  travelMode: google.maps.TravelModeString;
}

interface AdvancedMarkerWithRefProps extends AdvancedMarkerProps {
  onMarkerClick: (marker: google.maps.marker.AdvancedMarkerElement) => void;
}

function AdvancedMarkerWithRef({
  children,
  onMarkerClick,
  ...advancedMarkerProps
}: AdvancedMarkerWithRefProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <AdvancedMarker
      ref={markerRef}
      onClick={() => {
        if (marker) {
          onMarkerClick(marker);
        }
      }}
      {...advancedMarkerProps}
    >
      {children}
    </AdvancedMarker>
  );
}

interface RouteOverlayProps {
  destination: { lat: number; lng: number } | null;
  travelMode: google.maps.TravelModeString;
  onRouteSummary: (summary: RouteSummary | null) => void;
  onRouteLoading: (loading: boolean) => void;
  onRouteError: (error: string | null) => void;
}

type ComputeRoutesPromise = ReturnType<typeof google.maps.routes.Route.computeRoutes>;

function RouteOverlay({
  destination,
  travelMode,
  onRouteSummary,
  onRouteLoading,
  onRouteError,
}: RouteOverlayProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');

  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{ key: string; promise: ComputeRoutesPromise } | null>(
    null
  );
  const onSummaryRef = useRef(onRouteSummary);
  const onLoadingRef = useRef(onRouteLoading);
  const onErrorRef = useRef(onRouteError);

  useEffect(() => {
    onSummaryRef.current = onRouteSummary;
    onLoadingRef.current = onRouteLoading;
    onErrorRef.current = onRouteError;
  });

  const destKey = destination ? `${destination.lat},${destination.lng}` : '';

  useEffect(() => {
    if (!destKey || !destination) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;
      inFlightRef.current = null;
      onSummaryRef.current(null);
      onErrorRef.current(null);
      onLoadingRef.current(false);
      return;
    }

    if (!routesLib || !map) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      onLoadingRef.current(false);
      return;
    }

    const requestKey = `${AMMUNJE_CENTER.lat},${AMMUNJE_CENTER.lng}->${destKey}:${travelMode}`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      onLoadingRef.current(false);
      return;
    }

    let cancelled = false;
    const reusesInFlight = inFlightRef.current?.key === requestKey;
    let activePromise: ComputeRoutesPromise;

    if (reusesInFlight && inFlightRef.current) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;

      const request: google.maps.routes.ComputeRoutesRequest = {
        origin: { lat: AMMUNJE_CENTER.lat, lng: AMMUNJE_CENTER.lng },
        destination: { lat: destination.lat, lng: destination.lng },
        travelMode,
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
      };

      activePromise = routesLib.Route.computeRoutes(request);
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    onErrorRef.current(null);
    onLoadingRef.current(true);

    activePromise
      .then(({ routes }) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        onLoadingRef.current(false);

        if (!routes || routes.length === 0) {
          onSummaryRef.current(null);
          onErrorRef.current('No road or walking route found for this asset.');
          return;
        }

        const primaryRoute = routes[0];
        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline: google.maps.Polyline) => {
          polyline.setOptions({
            strokeColor: '#047857',
            strokeWeight: 5,
            strokeOpacity: 0.9,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, 72);
        }

        onSummaryRef.current({
          distanceMeters: primaryRoute.distanceMeters ?? 0,
          durationMillis: primaryRoute.durationMillis ?? 0,
          travelMode,
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        onLoadingRef.current(false);
        onSummaryRef.current(null);

        const msg = err instanceof Error ? err.message : String(err);
        if (
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('OVER_QUERY_LIMIT') ||
          msg.includes('429')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        onErrorRef.current('Unable to compute route right now.');
      });

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, destKey, travelMode]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
}

interface MapViewportControllerProps {
  assets: VillageAsset[];
  selectedAsset: VillageAsset | null;
  recenterSignal: number;
  fitAssetsSignal: number;
  mapType: MapViewType;
}

function MapViewportController({
  assets,
  selectedAsset,
  recenterSignal,
  fitAssetsSignal,
  mapType,
}: MapViewportControllerProps) {
  const map = useMap();
  const coreLib = useMapsLibrary('core');

  useEffect(() => {
    if (!map) return;
    map.setMapTypeId(mapType);
  }, [map, mapType]);

  useEffect(() => {
    if (!map || !selectedAsset) return;
    map.panTo(selectedAsset.location);
    const currentZoom = map.getZoom() ?? 14;
    if (currentZoom < 15) {
      map.setZoom(16);
    }
  }, [map, selectedAsset]);

  useEffect(() => {
    if (!map || recenterSignal === 0) return;
    map.panTo(AMMUNJE_CENTER);
    map.setZoom(14);
  }, [map, recenterSignal]);

  useEffect(() => {
    if (!map || !coreLib || fitAssetsSignal === 0 || assets.length === 0) return;
    const bounds = new coreLib.LatLngBounds();
    bounds.extend(AMMUNJE_CENTER);
    assets.forEach((a) => bounds.extend(a.location));
    map.fitBounds(bounds, 56);
  }, [map, coreLib, fitAssetsSignal, assets]);

  return null;
}

interface VillageMapProps {
  assets: VillageAsset[];
  selectedAssetId: string | null;
  hoveredAssetId: string | null;
  onSelectAsset: (assetId: string) => void;
  onHoverAsset: (assetId: string | null) => void;
  routeDestination: { lat: number; lng: number } | null;
  travelMode: google.maps.TravelModeString;
  onRouteSummary: (summary: RouteSummary | null) => void;
  onRouteLoading: (loading: boolean) => void;
  onRouteError: (error: string | null) => void;
  fitAssetsSignal: number;
}

export function VillageMap({
  assets,
  selectedAssetId,
  hoveredAssetId,
  onSelectAsset,
  onHoverAsset,
  routeDestination,
  travelMode,
  onRouteSummary,
  onRouteLoading,
  onRouteError,
  fitAssetsSignal,
}: VillageMapProps) {
  const [mapType, setMapType] = useState<MapViewType>('roadmap');
  const [recenterSignal, setRecenterSignal] = useState(0);
  const [infoAssetId, setInfoAssetId] = useState<string | null>(null);
  const [anchorMarker, setAnchorMarker] =
    useState<google.maps.marker.AdvancedMarkerElement | null>(null);

  const selectedAsset = useMemo(
    () => assets.find((a) => a.id === selectedAssetId) ?? null,
    [assets, selectedAssetId]
  );

  const infoAsset = useMemo(
    () => assets.find((a) => a.id === infoAssetId) ?? null,
    [assets, infoAssetId]
  );

  // Sort markers south-last for natural visual depth ordering
  const sortedMarkers = useMemo(() => {
    return [...assets]
      .sort((a, b) => b.location.lat - a.location.lat)
      .map((item, idx) => ({
        item,
        baseZIndex: idx + 1,
      }));
  }, [assets]);

  const handleMarkerClick = useCallback(
    (asset: VillageAsset, marker: google.maps.marker.AdvancedMarkerElement) => {
      setInfoAssetId(asset.id);
      setAnchorMarker(marker);
      onSelectAsset(asset.id);
    },
    [onSelectAsset]
  );

  const handleCloseInfoWindow = useCallback(() => {
    setInfoAssetId(null);
    setAnchorMarker(null);
  }, []);

  return (
    <div className="relative w-full h-[440px] lg:h-full lg:min-h-[640px] bg-slate-100 rounded-xl overflow-hidden border border-slate-200">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={AMMUNJE_CENTER}
        defaultZoom={14}
        gestureHandling="greedy"
        mapTypeControl={false}
        fullscreenControl={false}
        streetViewControl={true}
        zoomControl={true}
        internalUsageAttributionIds={[ATTRIBUTION_ID]}
        style={{ width: '100%', height: '100%' }}
      >
        <MapViewportController
          assets={assets}
          selectedAsset={selectedAsset}
          recenterSignal={recenterSignal}
          fitAssetsSignal={fitAssetsSignal}
          mapType={mapType}
        />

        <RouteOverlay
          destination={routeDestination}
          travelMode={travelMode}
          onRouteSummary={onRouteSummary}
          onRouteLoading={onRouteLoading}
          onRouteError={onRouteError}
        />

        {/* Village Center Reference Pin */}
        <AdvancedMarker
          position={AMMUNJE_CENTER}
          title="Ammunje Village Center (PIN 574219)"
          zIndex={5}
        >
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-900 text-white text-xs font-medium shadow-md border border-white/80 whitespace-nowrap">
            <Compass className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Ammunje Center</span>
          </div>
        </AdvancedMarker>

        {/* Live Asset Markers */}
        {sortedMarkers.map(({ item, baseZIndex }) => {
          const catMeta = CATEGORY_MAP[item.category];
          const isSelected = selectedAssetId === item.id;
          const isHovered = hoveredAssetId === item.id;
          const zIndex = isSelected
            ? Z_INDEX_SELECTED
            : isHovered
              ? Z_INDEX_HOVER
              : baseZIndex;

          return (
            <AdvancedMarkerWithRef
              key={item.id}
              position={item.location}
              zIndex={zIndex}
              title={item.displayName}
              onMouseEnter={() => onHoverAsset(item.id)}
              onMouseLeave={() => onHoverAsset(null)}
              onMarkerClick={(marker) => handleMarkerClick(item, marker)}
            >
              <Pin
                background={isSelected ? '#0F172A' : catMeta.pinBg}
                borderColor={isSelected ? '#10B981' : catMeta.pinBorder}
                glyphColor={isSelected ? '#34D399' : catMeta.pinGlyph}
                scale={isSelected || isHovered ? 1.2 : 1.0}
              />
            </AdvancedMarkerWithRef>
          );
        })}

        {infoAsset && anchorMarker && (
          <InfoWindow
            anchor={anchorMarker}
            maxWidth={280}
            onCloseClick={handleCloseInfoWindow}
          >
            <div className="p-1 text-slate-900">
              <div className="flex items-start justify-between gap-2 mb-1">
                <span className="text-xs font-medium text-emerald-700">
                  {CATEGORY_MAP[infoAsset.category].shortLabel}
                </span>
                <button
                  type="button"
                  onClick={handleCloseInfoWindow}
                  aria-label="Close popup"
                  className="text-slate-400 hover:text-slate-700 p-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <h4 className="font-semibold text-sm text-slate-900 leading-snug mb-1">
                {infoAsset.displayName}
              </h4>
              <p className="text-xs text-slate-600 leading-relaxed mb-2">
                {infoAsset.formattedAddress}
              </p>
              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100 text-xs">
                <span className="font-mono-tabular text-slate-500">
                  {(infoAsset.distanceMeters / 1000).toFixed(2)} km from center
                </span>
                {infoAsset.googleMapsURI && (
                  <a
                    href={infoAsset.googleMapsURI}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:underline whitespace-nowrap"
                  >
                    <span>Maps</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>

      {/* Top-right Map Controls */}
      <div className="absolute top-3 right-3 z-10 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1 p-1 bg-white/95 backdrop-blur-sm rounded-lg border border-slate-200 shadow-sm">
          <Layers className="w-3.5 h-3.5 text-slate-500 ml-1.5 mr-0.5" />
          {(['roadmap', 'hybrid', 'satellite'] as MapViewType[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setMapType(mode)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mapType === mode
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setRecenterSignal((s) => s + 1)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white/95 backdrop-blur-sm text-slate-800 rounded-lg border border-slate-200 shadow-sm hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          title="Recenter map on Ammunje (574219)"
        >
          <Navigation className="w-3.5 h-3.5 text-emerald-700" />
          <span>Center Ammunje</span>
        </button>
      </div>

      {/* Bottom-left Category Legend */}
      <div className="hidden sm:flex absolute bottom-3 left-3 z-10 flex-wrap items-center gap-3 px-3 py-2 bg-white/95 backdrop-blur-sm rounded-lg border border-slate-200 shadow-sm text-xs text-slate-700">
        {Object.values(CATEGORY_MAP).map((cat) => (
          <div key={cat.id} className="flex items-center gap-1.5 whitespace-nowrap">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: cat.dotColor }}
            />
            <span>{cat.shortLabel}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
