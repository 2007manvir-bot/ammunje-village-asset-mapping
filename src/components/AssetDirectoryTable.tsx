import React from 'react';
import { ExternalLink, MapPin, Navigation } from 'lucide-react';
import { CATEGORY_MAP, VillageAsset } from '../types/assets';

interface AssetDirectoryTableProps {
  assets: VillageAsset[];
  isLoading: boolean;
  selectedAssetId: string | null;
  onLocateAsset: (assetId: string) => void;
  onResetFilters: () => void;
}

function formatStatus(status: string | null): string {
  switch (status) {
    case 'OPERATIONAL':
      return 'Operational';
    case 'CLOSED_TEMPORARILY':
      return 'Temp. Closed';
    case 'CLOSED_PERMANENTLY':
      return 'Closed';
    default:
      return 'Listed';
  }
}

export function AssetDirectoryTable({
  assets,
  isLoading,
  selectedAssetId,
  onLocateAsset,
  onResetFilters,
}: AssetDirectoryTableProps) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-slate-200">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Mapped Village Asset Directory
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Live civic, educational, healthcare, and community assets sorted by
            distance from Ammunje center.
          </p>
        </div>
        <div className="text-xs font-mono-tabular text-slate-500">
          Showing {assets.length} {assets.length === 1 ? 'asset' : 'assets'}
        </div>
      </div>

      {isLoading && assets.length === 0 ? (
        <div className="divide-y divide-slate-100">
          {[1, 2, 3, 4, 5].map((idx) => (
            <div
              key={idx}
              className="grid grid-cols-12 gap-4 px-6 py-3.5 items-center animate-pulse"
            >
              <div className="col-span-5 h-4 bg-slate-200 rounded w-3/4" />
              <div className="col-span-2 h-4 bg-slate-200 rounded w-2/3" />
              <div className="col-span-3 h-4 bg-slate-200 rounded w-5/6" />
              <div className="col-span-2 h-4 bg-slate-200 rounded w-1/2 ml-auto" />
            </div>
          ))}
        </div>
      ) : assets.length === 0 ? (
        <div className="px-6 py-12 text-center space-y-3">
          <MapPin className="w-8 h-8 text-slate-300 mx-auto" />
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-slate-900">
              No matching village assets in this filter
            </h3>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Clear your search filter or try searching directly for anganwadi,
              school, hospital, or temple in Ammunje.
            </p>
          </div>
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Reset Directory Filter
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-3 pl-6 pr-4">Asset Name</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Address</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Distance</th>
                <th className="py-3 pl-4 pr-6 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {assets.map((asset) => {
                const catMeta = CATEGORY_MAP[asset.category];
                const isSelected = asset.id === selectedAssetId;

                return (
                  <tr
                    key={asset.id}
                    className={`transition-colors ${
                      isSelected ? 'bg-emerald-50/60' : 'hover:bg-slate-50/80'
                    }`}
                  >
                    <td className="py-3 pl-6 pr-4 font-medium text-slate-900 min-w-[200px]">
                      <div className="line-clamp-1">{asset.displayName}</div>
                      {asset.primaryTypeDisplayName && (
                        <div className="text-xs text-slate-500 font-normal">
                          {asset.primaryTypeDisplayName}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className={`text-xs font-medium ${catMeta.badgeTextClass}`}>
                        {catMeta.shortLabel}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-xs">
                      <div className="line-clamp-2">{asset.formattedAddress}</div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-700">
                      {formatStatus(asset.businessStatus)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap font-mono-tabular text-xs text-slate-700">
                      {(asset.distanceMeters / 1000).toFixed(2)} km
                    </td>
                    <td className="py-3 pl-4 pr-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onLocateAsset(asset.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
                        >
                          <Navigation className="w-3 h-3 text-emerald-700" />
                          <span>Locate</span>
                        </button>
                        {asset.googleMapsURI && (
                          <a
                            href={asset.googleMapsURI}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open ${asset.displayName} in Google Maps`}
                            className="inline-flex items-center p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100 transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
