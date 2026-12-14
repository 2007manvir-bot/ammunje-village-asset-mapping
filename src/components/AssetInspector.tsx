import React, { useState } from 'react';
import {
  ArrowLeft,
  Clock,
  ExternalLink,
  MapPin,
  Navigation,
  Phone,
  Route as RouteIcon,
  Star,
} from 'lucide-react';
import { CATEGORY_MAP, VillageAsset } from '../types/assets';
import { RouteSummary } from './VillageMap';

interface AssetInspectorProps {
  asset: VillageAsset;
  onBack: () => void;
  routeActive: boolean;
  travelMode: google.maps.TravelModeString;
  onToggleRoute: () => void;
  onChangeTravelMode: (mode: google.maps.TravelModeString) => void;
  routeSummary: RouteSummary | null;
  routeLoading: boolean;
  routeError: string | null;
}

function formatStatusLabel(status: string | null): string {
  switch (status) {
    case 'OPERATIONAL':
      return 'Operational';
    case 'CLOSED_TEMPORARILY':
      return 'Temporarily Closed';
    case 'CLOSED_PERMANENTLY':
      return 'Permanently Closed';
    default:
      return 'Listed Facility';
  }
}

export function AssetInspector({
  asset,
  onBack,
  routeActive,
  travelMode,
  onToggleRoute,
  onChangeTravelMode,
  routeSummary,
  routeLoading,
  routeError,
}: AssetInspectorProps) {
  const catMeta = CATEGORY_MAP[asset.category];
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="flex flex-col h-full bg-white rounded-xl border border-slate-200 overflow-hidden">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 bg-slate-50/60">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-950 py-1.5 px-2.5 rounded-md hover:bg-slate-200/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to directory</span>
        </button>

        <span className="text-xs font-mono-tabular text-slate-500 whitespace-nowrap">
          {(asset.distanceMeters / 1000).toFixed(2)} km from center
        </span>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Photo Slot with Fallback */}
        {asset.photoUri && !imgFailed ? (
          <div className="space-y-1">
            <div className="relative h-44 w-full rounded-lg overflow-hidden bg-slate-100 border border-slate-200">
              <img
                src={asset.photoUri}
                alt={asset.displayName}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            </div>
            {asset.photoAttributions && asset.photoAttributions.length > 0 && (
              <p className="text-[11px] text-slate-500">
                Photo:{' '}
                {asset.photoAttributions.map((attr, idx) => (
                  <span key={idx}>
                    {idx > 0 ? ', ' : ''}
                    {attr.uri ? (
                      <a
                        href={attr.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline hover:text-slate-700"
                      >
                        {attr.displayName}
                      </a>
                    ) : (
                      attr.displayName
                    )}
                  </span>
                ))}
              </p>
            )}
          </div>
        ) : (
          <div className="h-24 w-full rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-between px-4">
            <div className="space-y-0.5 min-w-0">
              <div className={`text-xs font-medium ${catMeta.badgeTextClass}`}>
                {catMeta.label}
              </div>
              <div className="text-sm font-semibold text-slate-800 truncate">
                {asset.primaryTypeDisplayName || catMeta.shortLabel}
              </div>
            </div>
            <MapPin className="w-6 h-6 text-slate-400 shrink-0" />
          </div>
        )}

        {/* Title & Unboxed Metadata */}
        <div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 mb-1">
            <span className={`font-medium ${catMeta.badgeTextClass}`}>
              {catMeta.shortLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span>{formatStatusLabel(asset.businessStatus)}</span>
            {asset.rating != null && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-slate-700 font-medium tabular-nums">
                  <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                  {asset.rating.toFixed(1)}
                  {asset.userRatingCount != null
                    ? ` (${asset.userRatingCount})`
                    : ''}
                </span>
              </>
            )}
          </div>

          <h3 className="text-lg font-semibold text-slate-900 leading-snug">
            {asset.displayName}
          </h3>
          <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
            {asset.formattedAddress}
          </p>
        </div>

        {/* Details Loading Skeleton */}
        {asset.detailsLoading && (
          <div className="space-y-2 py-2 border-y border-slate-100 animate-pulse">
            <div className="h-3.5 w-3/4 bg-slate-200 rounded" />
            <div className="h-3.5 w-1/2 bg-slate-200 rounded" />
          </div>
        )}

        {/* Editorial Summary */}
        {asset.editorialSummary && (
          <p className="text-sm text-slate-700 leading-relaxed pt-2 border-t border-slate-100">
            {asset.editorialSummary}
          </p>
        )}

        {/* Structured Info Rows */}
        <div className="space-y-2.5 pt-2 border-t border-slate-100 text-sm">
          <div className="flex items-start gap-2.5">
            <MapPin className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
            <div className="text-slate-700 font-mono-tabular text-xs">
              {asset.location.lat.toFixed(5)}° N, {asset.location.lng.toFixed(5)}° E
            </div>
          </div>

          {asset.nationalPhoneNumber && (
            <div className="flex items-center gap-2.5">
              <Phone className="w-4 h-4 text-slate-400 shrink-0" />
              <a
                href={`tel:${asset.nationalPhoneNumber}`}
                className="text-slate-800 hover:text-emerald-700 font-mono-tabular text-xs underline"
              >
                {asset.nationalPhoneNumber}
              </a>
            </div>
          )}

          {asset.weekdayDescriptions && asset.weekdayDescriptions.length > 0 && (
            <div className="flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
              <div className="space-y-1 text-xs text-slate-600">
                <div className="font-medium text-slate-800">
                  Opening Hours
                  {asset.isOpenNow === true && ' · Open now'}
                  {asset.isOpenNow === false && ' · Closed now'}
                </div>
                <ul className="space-y-0.5">
                  {asset.weekdayDescriptions.map((line, i) => (
                    <li key={i} className="tabular-nums">
                      {line}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* Directions from Ammunje Center */}
        <div className="pt-3 border-t border-slate-200 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800">
              Route from Ammunje Center
            </span>
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
              {(['DRIVING', 'WALKING'] as google.maps.TravelModeString[]).map(
                (mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onChangeTravelMode(mode)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                      travelMode === mode
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {mode === 'DRIVING' ? 'Drive' : 'Walk'}
                  </button>
                )
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleRoute}
            className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
              routeActive
                ? 'bg-slate-900 text-white hover:bg-slate-800'
                : 'bg-emerald-700 text-white hover:bg-emerald-800'
            }`}
          >
            <RouteIcon className="w-3.5 h-3.5" />
            <span>{routeActive ? 'Hide Route on Map' : 'Show Route on Map'}</span>
          </button>

          {routeActive && routeLoading && (
            <p className="text-xs text-slate-500">Calculating route...</p>
          )}
          {routeActive && routeError && (
            <p className="text-xs text-red-600">{routeError}</p>
          )}
          {routeActive && routeSummary && !routeLoading && (
            <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-950">
              <span className="font-medium">
                {routeSummary.travelMode === 'DRIVING' ? 'Driving' : 'Walking'}{' '}
                estimate
              </span>
              <span className="font-mono-tabular font-semibold">
                {(routeSummary.distanceMeters / 1000).toFixed(2)} km ·{' '}
                {Math.max(1, Math.round(routeSummary.durationMillis / 60000))} min
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Footer Action */}
      {asset.googleMapsURI && (
        <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/60">
          <a
            href={asset.googleMapsURI}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
          >
            <Navigation className="w-3.5 h-3.5 text-emerald-700" />
            <span>Open in Google Maps</span>
            <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
          </a>
        </div>
      )}
    </div>
  );
}
