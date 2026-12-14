import React, { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import {
  Baby,
  Building2,
  ChevronRight,
  Cross,
  GraduationCap,
  Landmark,
  MapPin,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import {
  AMMUNJE_PROFILE,
  ASSET_CATEGORIES,
  AssetCategoryId,
  CATEGORY_MAP,
  ConcreteCategoryId,
} from './types/assets';
import { useVillageAssets } from './hooks/useVillageAssets';
import { RouteSummary, VillageMap } from './components/VillageMap';
import { AssetInspector } from './components/AssetInspector';
import { AssetDirectoryTable } from './components/AssetDirectoryTable';

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

function CategoryIcon({
  category,
  className,
}: {
  category: ConcreteCategoryId;
  className?: string;
}) {
  switch (category) {
    case 'school':
      return <GraduationCap className={className} />;
    case 'anganwadi':
      return <Baby className={className} />;
    case 'hospital':
      return <Cross className={className} />;
    case 'civic':
      return <Building2 className={className} />;
    case 'worship':
      return <Landmark className={className} />;
  }
}

function VillageWorkspace() {
  const {
    assets,
    isInitialLoading,
    isSearching,
    error,
    lastLiveSearchQuery,
    liveSearchIds,
    searchLiveAssets,
    clearLiveSearchFilter,
    fetchAssetDetails,
    refreshAssets,
  } = useVillageAssets();

  const [activeCategory, setActiveCategory] = useState<AssetCategoryId>('all');
  const [searchInput, setSearchInput] = useState('');
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [hoveredAssetId, setHoveredAssetId] = useState<string | null>(null);
  const [routeActive, setRouteActive] = useState(false);
  const [travelMode, setTravelMode] =
    useState<google.maps.TravelModeString>('DRIVING');
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [fitAssetsSignal, setFitAssetsSignal] = useState(0);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const mapSectionRef = useRef<HTMLElement | null>(null);

  const categoryCounts = useMemo(() => {
    const counts: Record<AssetCategoryId, number> = {
      all: assets.length,
      school: 0,
      anganwadi: 0,
      hospital: 0,
      civic: 0,
      worship: 0,
    };
    for (const item of assets) {
      counts[item.category] += 1;
    }
    return counts;
  }, [assets]);

  const filteredAssets = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    return assets.filter((item) => {
      if (activeCategory !== 'all' && item.category !== activeCategory) {
        return false;
      }
      if (liveSearchIds && lastLiveSearchQuery) {
        // When an explicit live Google Places search ran, include matching IDs OR text matches
        const inLiveResults = liveSearchIds.includes(item.id);
        const matchesLocal =
          item.displayName.toLowerCase().includes(q) ||
          item.formattedAddress.toLowerCase().includes(q) ||
          CATEGORY_MAP[item.category].label.toLowerCase().includes(q);
        return inLiveResults || matchesLocal;
      }
      if (!q) return true;
      return (
        item.displayName.toLowerCase().includes(q) ||
        item.formattedAddress.toLowerCase().includes(q) ||
        (item.primaryTypeDisplayName ?? '').toLowerCase().includes(q) ||
        CATEGORY_MAP[item.category].label.toLowerCase().includes(q) ||
        CATEGORY_MAP[item.category].shortLabel.toLowerCase().includes(q)
      );
    });
  }, [assets, activeCategory, searchInput, liveSearchIds, lastLiveSearchQuery]);

  const selectedAsset = useMemo(
    () => assets.find((a) => a.id === selectedAssetId) ?? null,
    [assets, selectedAssetId]
  );

  const handleSelectAsset = useCallback(
    (assetId: string) => {
      setSelectedAssetId(assetId);
      setRouteActive(false);
      setRouteSummary(null);
      setRouteError(null);
      void fetchAssetDetails(assetId);
    },
    [fetchAssetDetails]
  );

  const handleLocateFromTable = useCallback(
    (assetId: string) => {
      handleSelectAsset(assetId);
      mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    [handleSelectAsset]
  );

  const runExplicitSearch = useCallback(
    async (queryText: string) => {
      const trimmed = queryText.trim();
      setSearchInput(trimmed);
      setSelectedAssetId(null);
      setRouteActive(false);
      if (!trimmed) {
        clearLiveSearchFilter();
        return;
      }
      const lower = trimmed.toLowerCase();
      if (lower.includes('anganwadi')) {
        setActiveCategory('anganwadi');
      } else if (lower.includes('school') || lower.includes('college')) {
        setActiveCategory('school');
      } else if (
        lower.includes('hospital') ||
        lower.includes('clinic') ||
        lower.includes('health')
      ) {
        setActiveCategory('hospital');
      } else {
        setActiveCategory('all');
      }

      const found = await searchLiveAssets(trimmed);
      if (found.length > 0) {
        setFitAssetsSignal((s) => s + 1);
      }
    },
    [clearLiveSearchFilter, searchLiveAssets]
  );

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runExplicitSearch(searchInput);
  };

  const handleQuickPrompt = (term: string) => {
    mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    void runExplicitSearch(term);
  };

  const handleResetFilters = () => {
    setActiveCategory('all');
    setSearchInput('');
    clearLiveSearchFilter();
    setSelectedAssetId(null);
    setRouteActive(false);
    setFitAssetsSignal((s) => s + 1);
  };

  const routeDestination = useMemo(() => {
    if (!routeActive || !selectedAsset) return null;
    return selectedAsset.location;
  }, [routeActive, selectedAsset]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#overview"
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 font-display"
          >
            Ammunje Village Atlas
          </a>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a
              href="#overview"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Overview
            </a>
            <a
              href="#map-explorer"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Interactive Map
            </a>
            <a
              href="#asset-directory"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Asset Directory
            </a>
            <a
              href="#village-profile"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Village Profile
            </a>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => handleQuickPrompt('Anganwadi')}
              className="px-4 py-2 text-xs font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Find Anganwadi
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Section 1: Village Overview & Census KPI Strip */}
        <section id="overview" className="bg-white border-b border-slate-200">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10">
            <div className="max-w-3xl space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
                <span className="text-emerald-700">
                  {AMMUNJE_PROFILE.gramPanchayat}
                </span>
                <span aria-hidden="true">·</span>
                <span>{AMMUNJE_PROFILE.taluk}</span>
                <span aria-hidden="true">·</span>
                <span>{AMMUNJE_PROFILE.district}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">
                  PIN {AMMUNJE_PROFILE.pincode}
                </span>
              </div>

              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 text-balance leading-tight">
                Civic Infrastructure &amp; Village Asset Mapping for Ammunje
              </h1>

              <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
                Explore verified village boundaries, educational institutions,
                anganwadi kendras, healthcare facilities, civic offices, and
                community landmarks across Ammunje (574219). Search any facility
                below to inspect live details and routes on the map.
              </p>
            </div>

            {/* 4-Column Census & Geographic Baseline Strip */}
            <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-xl bg-slate-50/50 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
              <div className="p-4 sm:p-5">
                <div className="text-xs font-medium text-slate-500">
                  Total Population (2011 Census)
                </div>
                <div className="mt-1 text-2xl font-bold text-slate-900 font-mono-tabular">
                  {AMMUNJE_PROFILE.populationTotal.toLocaleString()}
                </div>
                <div className="mt-1 text-xs text-slate-500 font-mono-tabular">
                  {AMMUNJE_PROFILE.populationMale.toLocaleString()} Male ·{' '}
                  {AMMUNJE_PROFILE.populationFemale.toLocaleString()} Female
                </div>
              </div>

              <div className="p-4 sm:p-5">
                <div className="text-xs font-medium text-slate-500">
                  Registered Households
                </div>
                <div className="mt-1 text-2xl font-bold text-slate-900 font-mono-tabular">
                  {AMMUNJE_PROFILE.households.toLocaleString()}
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  Postal Index {AMMUNJE_PROFILE.pincode}
                </div>
              </div>

              <div className="p-4 sm:p-5">
                <div className="text-xs font-medium text-slate-500">
                  Geographical Area
                </div>
                <div className="mt-1 text-2xl font-bold text-slate-900 font-mono-tabular">
                  {AMMUNJE_PROFILE.areaHectares} ha
                </div>
                <div className="mt-1 text-xs text-slate-500 font-mono-tabular">
                  12.9092° N, 74.9713° E
                </div>
              </div>

              <div className="p-4 sm:p-5">
                <div className="text-xs font-medium text-slate-500">
                  Village Literacy Rate
                </div>
                <div className="mt-1 text-2xl font-bold text-slate-900 font-mono-tabular">
                  {AMMUNJE_PROFILE.literacyRate}%
                </div>
                <div className="mt-1 text-xs text-slate-500 font-mono-tabular">
                  LGD Village Code {AMMUNJE_PROFILE.lgdCode}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Interactive Asset Explorer & Map Workspace */}
        <section
          id="map-explorer"
          ref={mapSectionRef}
          className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-5"
        >
          {/* Category Asset Count Summary Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setActiveCategory('all');
                  setFitAssetsSignal((s) => s + 1);
                }}
                className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeCategory === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>All Assets</span>
                <span className="font-mono-tabular text-slate-500">
                  {isInitialLoading ? '…' : categoryCounts.all}
                </span>
              </button>

              {ASSET_CATEGORIES.map((cat) => {
                const isActive = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setActiveCategory(cat.id);
                      setSelectedAssetId(null);
                      setRouteActive(false);
                      setFitAssetsSignal((s) => s + 1);
                    }}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <CategoryIcon
                      category={cat.id}
                      className="w-3.5 h-3.5 shrink-0"
                    />
                    <span>{cat.shortLabel}</span>
                    <span className="font-mono-tabular text-slate-500">
                      {isInitialLoading ? '…' : categoryCounts[cat.id]}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={refreshAssets}
              disabled={isInitialLoading}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isInitialLoading ? 'animate-spin' : ''}`}
              />
              <span>Refresh Live Map</span>
            </button>
          </div>

          {error && (
            <div className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
              {error}
            </div>
          )}

          {/* Main 2-Column Split Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            {/* Left Directory / Inspector Column */}
            <div className="lg:col-span-5 xl:col-span-4 flex flex-col lg:h-[660px]">
              {selectedAsset ? (
                <AssetInspector
                  asset={selectedAsset}
                  onBack={() => {
                    setSelectedAssetId(null);
                    setRouteActive(false);
                  }}
                  routeActive={routeActive}
                  travelMode={travelMode}
                  onToggleRoute={() => setRouteActive((prev) => !prev)}
                  onChangeTravelMode={(mode) => setTravelMode(mode)}
                  routeSummary={routeSummary}
                  routeLoading={routeLoading}
                  routeError={routeError}
                />
              ) : (
                <div className="flex flex-col h-full bg-white rounded-xl border border-slate-200 overflow-hidden">
                  {/* Search Form */}
                  <div className="p-4 border-b border-slate-200 space-y-3 bg-slate-50/50">
                    <form onSubmit={handleSearchSubmit} className="flex gap-2">
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          ref={searchInputRef}
                          type="text"
                          value={searchInput}
                          onChange={(e) => {
                            setSearchInput(e.target.value);
                            if (!e.target.value.trim()) {
                              clearLiveSearchFilter();
                            }
                          }}
                          placeholder="Search anganwadi, school, hospital..."
                          aria-label="Search village assets in Ammunje"
                          className="w-full pl-9 pr-8 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                        />
                        {searchInput && (
                          <button
                            type="button"
                            onClick={() => {
                              setSearchInput('');
                              clearLiveSearchFilter();
                            }}
                            aria-label="Clear search"
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <button
                        type="submit"
                        disabled={isSearching}
                        className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {isSearching ? 'Searching…' : 'Search'}
                      </button>
                    </form>

                    {/* Quick Search Examples */}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                      <span>Quick search:</span>
                      {['Anganwadi', 'School', 'Hospital', 'Temple', 'Post Office'].map(
                        (term, i) => (
                          <React.Fragment key={term}>
                            {i > 0 && <span aria-hidden="true">·</span>}
                            <button
                              type="button"
                              onClick={() => void runExplicitSearch(term)}
                              className="font-medium text-emerald-700 hover:text-emerald-900 hover:underline cursor-pointer"
                            >
                              {term}
                            </button>
                          </React.Fragment>
                        )
                      )}
                    </div>

                    {lastLiveSearchQuery && (
                      <div className="flex items-center justify-between text-xs text-slate-600 pt-1">
                        <span>
                          Live Google Maps search for{' '}
                          <strong className="text-slate-900">
                            &ldquo;{lastLiveSearchQuery}&rdquo;
                          </strong>
                        </span>
                        <button
                          type="button"
                          onClick={handleResetFilters}
                          className="text-emerald-700 font-medium hover:underline cursor-pointer"
                        >
                          Clear
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Scrollable Results List */}
                  <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
                    {(isInitialLoading || isSearching) &&
                    filteredAssets.length === 0 ? (
                      <div className="p-4 space-y-4">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <div key={n} className="space-y-2 animate-pulse">
                            <div className="h-3 w-24 bg-slate-200 rounded" />
                            <div className="h-4 w-3/4 bg-slate-200 rounded" />
                            <div className="h-3 w-5/6 bg-slate-100 rounded" />
                          </div>
                        ))}
                      </div>
                    ) : filteredAssets.length === 0 ? (
                      <div className="p-8 text-center space-y-3">
                        <MapPin className="w-7 h-7 text-slate-300 mx-auto" />
                        <div className="space-y-1">
                          <p className="text-sm font-semibold text-slate-900">
                            No matching assets listed locally
                          </p>
                          <p className="text-xs text-slate-600">
                            Press Search to query Google Maps directly for{' '}
                            {searchInput || 'this facility'} in Ammunje (574219).
                          </p>
                        </div>
                        <div className="flex items-center justify-center gap-2">
                          {searchInput.trim() && (
                            <button
                              type="button"
                              onClick={() => void runExplicitSearch(searchInput)}
                              className="px-3.5 py-2 text-xs font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors cursor-pointer"
                            >
                              Search Google Maps
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={handleResetFilters}
                            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors cursor-pointer"
                          >
                            Reset
                          </button>
                        </div>
                      </div>
                    ) : (
                      filteredAssets.map((asset) => {
                        const catMeta = CATEGORY_MAP[asset.category];
                        return (
                          <button
                            key={asset.id}
                            type="button"
                            onClick={() => handleSelectAsset(asset.id)}
                            onMouseEnter={() => setHoveredAssetId(asset.id)}
                            onMouseLeave={() => setHoveredAssetId(null)}
                            className="w-full text-left p-4 hover:bg-slate-50 transition-colors flex items-start justify-between gap-3 group cursor-pointer"
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                                <span
                                  className={`font-medium ${catMeta.badgeTextClass}`}
                                >
                                  {catMeta.shortLabel}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono-tabular">
                                  {(asset.distanceMeters / 1000).toFixed(2)} km
                                </span>
                                {asset.businessStatus === 'OPERATIONAL' && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>Operational</span>
                                  </>
                                )}
                              </div>
                              <div className="text-sm font-semibold text-slate-900 group-hover:text-emerald-800 transition-colors">
                                {asset.displayName}
                              </div>
                              <div className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                                {asset.formattedAddress}
                              </div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-700 shrink-0 mt-1" />
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Right Interactive Google Map Column */}
            <div className="lg:col-span-7 xl:col-span-8">
              <VillageMap
                assets={filteredAssets}
                selectedAssetId={selectedAssetId}
                hoveredAssetId={hoveredAssetId}
                onSelectAsset={handleSelectAsset}
                onHoverAsset={setHoveredAssetId}
                routeDestination={routeDestination}
                travelMode={travelMode}
                onRouteSummary={setRouteSummary}
                onRouteLoading={setRouteLoading}
                onRouteError={setRouteError}
                fitAssetsSignal={fitAssetsSignal}
              />
            </div>
          </div>
        </section>

        {/* Section 3: Full Tabular Asset Directory */}
        <section
          id="asset-directory"
          className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6"
        >
          <AssetDirectoryTable
            assets={filteredAssets}
            isLoading={isInitialLoading}
            selectedAssetId={selectedAssetId}
            onLocateAsset={handleLocateFromTable}
            onResetFilters={handleResetFilters}
          />
        </section>

        {/* Section 4: Village Profile & Asset Category Guide */}
        <section
          id="village-profile"
          className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-14"
        >
          <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-5 space-y-3">
              <h2 className="text-xl font-bold text-slate-900">
                About Ammunje Village (574219)
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Ammunje is a Gram Panchayat village in Bantwal Taluk, Dakshina
                Kannada district, Karnataka. Located approximately 10 km from
                Bantwal town and 20 km from Mangaluru, the village spans 627.67
                hectares and serves 910 households with primary schooling, ICDS
                anganwadi centres, postal services, cooperative banking, and
                historic community temples.
              </p>
              <dl className="grid grid-cols-2 gap-4 pt-3 border-t border-slate-100 text-xs">
                <div>
                  <dt className="text-slate-500">Nearest Taluk HQ</dt>
                  <dd className="font-semibold text-slate-900 mt-0.5">
                    {AMMUNJE_PROFILE.nearestTown}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">District HQ</dt>
                  <dd className="font-semibold text-slate-900 mt-0.5">
                    {AMMUNJE_PROFILE.districtHq}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Male / Female Literacy</dt>
                  <dd className="font-semibold text-slate-900 mt-0.5 font-mono-tabular">
                    {AMMUNJE_PROFILE.literacyMale}% /{' '}
                    {AMMUNJE_PROFILE.literacyFemale}%
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">LGD Village Code</dt>
                  <dd className="font-semibold text-slate-900 mt-0.5 font-mono-tabular">
                    {AMMUNJE_PROFILE.lgdCode}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {ASSET_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setActiveCategory(cat.id);
                    setSelectedAssetId(null);
                    setFitAssetsSignal((s) => s + 1);
                    mapSectionRef.current?.scrollIntoView({
                      behavior: 'smooth',
                      block: 'start',
                    });
                  }}
                  className="text-left p-4 rounded-lg border border-slate-200 hover:border-emerald-300 hover:bg-slate-50/70 transition-colors space-y-1.5 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${cat.badgeTextClass}`}
                    >
                      <CategoryIcon category={cat.id} className="w-3.5 h-3.5" />
                      <span>{cat.label}</span>
                    </span>
                    <span className="text-xs font-mono-tabular font-semibold text-slate-900">
                      {categoryCounts[cat.id]} mapped
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {cat.description}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-white border-t border-slate-200 py-6">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-500">
          <div>
            Ammunje Village Asset Atlas · Bantwal Taluk, Dakshina Kannada
            574219, Karnataka
          </div>
          <div>
            Demographics: Census of India 2011 · Live facility locations powered
            by Google Maps Platform
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  useEffect(() => {
    const handler = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  return (
    <>
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {!GOOGLE_MAPS_API_KEY ? (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 text-center space-y-2">
            <h1 className="text-lg font-semibold text-slate-900">
              Google Maps API Key Required
            </h1>
            <p className="text-sm text-slate-600">
              Configure <code className="font-mono-tabular">VITE_GOOGLE_MAPS_API_KEY</code> to
              enable live village asset mapping for Ammunje (574219).
            </p>
          </div>
        </div>
      ) : (
        <APIProvider
          apiKey={GOOGLE_MAPS_API_KEY}
          language="en"
          region="IN"
          libraries={['places', 'marker', 'routes', 'geometry']}
        >
          <VillageWorkspace />
        </APIProvider>
      )}
    </>
  );
}
