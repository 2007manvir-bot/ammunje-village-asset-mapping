import { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import {
  AMMUNJE_CENTER,
  ASSET_CATEGORIES,
  ConcreteCategoryId,
  VillageAsset,
} from '../types/assets';

const ATTRIBUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';

function haversineMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return Math.round(2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)));
}

function inferCategoryFromPlace(
  place: google.maps.places.Place,
  fallbackCategory: ConcreteCategoryId
): ConcreteCategoryId {
  const name = (place.displayName || '').toLowerCase();
  const type = (place.primaryType || '').toLowerCase();
  const typeDisplay = (place.primaryTypeDisplayName || '').toLowerCase();
  const combined = `${name} ${type} ${typeDisplay}`;

  if (combined.includes('anganwadi') || combined.includes('anganavadi')) {
    return 'anganwadi';
  }
  if (
    combined.includes('hospital') ||
    combined.includes('clinic') ||
    combined.includes('health') ||
    combined.includes('pharmacy') ||
    combined.includes('medical') ||
    combined.includes('doctor') ||
    combined.includes('phc')
  ) {
    return 'hospital';
  }
  if (
    combined.includes('school') ||
    combined.includes('college') ||
    combined.includes('vidyalaya') ||
    combined.includes('high school') ||
    combined.includes('primary') ||
    combined.includes('university') ||
    combined.includes('preschool')
  ) {
    if (!combined.includes('anganwadi')) {
      return 'school';
    }
  }
  if (
    combined.includes('temple') ||
    combined.includes('church') ||
    combined.includes('mosque') ||
    combined.includes('masjid') ||
    combined.includes('place_of_worship') ||
    combined.includes('hindu_temple') ||
    combined.includes('daivasthana') ||
    combined.includes('bhajana')
  ) {
    return 'worship';
  }
  if (
    combined.includes('panchayat') ||
    combined.includes('post_office') ||
    combined.includes('post office') ||
    combined.includes('bank') ||
    combined.includes('atm') ||
    combined.includes('government') ||
    combined.includes('library') ||
    combined.includes('society') ||
    combined.includes('bus')
  ) {
    return 'civic';
  }
  return fallbackCategory;
}

function isQuotaError(err: unknown): boolean {
  const msg =
    err instanceof Error ? err.message : typeof err === 'string' ? err : String(err);
  return (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('429') ||
    msg.includes('Quota')
  );
}

function mapPlaceToAsset(
  place: google.maps.places.Place,
  fallbackCategory: ConcreteCategoryId
): VillageAsset | null {
  const loc = place.location;
  if (!loc) return null;
  const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
  const lng = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  return {
    id: place.id,
    displayName: place.displayName || 'Unnamed Village Asset',
    formattedAddress:
      place.formattedAddress || 'Ammunje, Bantwal Taluk, Dakshina Kannada 574219',
    location: { lat, lng },
    category: inferCategoryFromPlace(place, fallbackCategory),
    primaryType: place.primaryType ?? null,
    primaryTypeDisplayName: place.primaryTypeDisplayName ?? null,
    businessStatus: place.businessStatus ?? null,
    googleMapsURI: place.googleMapsURI ?? null,
    distanceMeters: haversineMeters(AMMUNJE_CENTER, { lat, lng }),
    placeInstance: place,
    detailsLoaded: false,
  };
}

// Module-level session caches prevent duplicate requests across React StrictMode remounts
const sessionQueryCache: Record<string, VillageAsset[]> = {};
let initialScanInFlight: Promise<VillageAsset[]> | null = null;
let initialScanCompleted = false;
const querySearchInFlight: Record<string, Promise<VillageAsset[]>> = {};

export function useVillageAssets() {
  const placesLib = useMapsLibrary('places');

  const [assets, setAssets] = useState<VillageAsset[]>(() => {
    const cached = sessionQueryCache['__initial__'];
    return cached ? cached : [];
  });
  const [isInitialLoading, setIsInitialLoading] = useState<boolean>(
    !initialScanCompleted
  );
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [lastLiveSearchQuery, setLastLiveSearchQuery] = useState<string | null>(null);
  const [liveSearchIds, setLiveSearchIds] = useState<string[] | null>(null);

  const lastScannedRef = useRef<boolean>(initialScanCompleted);
  const lastSearchKeyRef = useRef<string | null>(null);

  const mergeAssetsIntoState = useCallback((incoming: VillageAsset[]) => {
    if (incoming.length === 0) return;
    setAssets((prev) => {
      const byId: Record<string, VillageAsset> = {};
      for (const item of prev) {
        byId[item.id] = item;
      }
      for (const item of incoming) {
        if (!byId[item.id]) {
          byId[item.id] = item;
        }
      }
      const merged = Object.values(byId).sort(
        (a, b) => a.distanceMeters - b.distanceMeters
      );
      sessionQueryCache['__initial__'] = merged;
      return merged;
    });
  }, []);

  const runInitialScan = useCallback(
    async (forceRefresh = false) => {
      if (!placesLib) return;
      if (!forceRefresh && sessionQueryCache['__initial__']?.length) {
        setAssets(sessionQueryCache['__initial__']);
        setIsInitialLoading(false);
        initialScanCompleted = true;
        lastScannedRef.current = true;
        return;
      }
      if (!forceRefresh && lastScannedRef.current) return;

      setError(null);
      setIsInitialLoading(true);

      const executeScan = async (): Promise<VillageAsset[]> => {
        const collected: Record<string, VillageAsset> = {};
        const requests = ASSET_CATEGORIES.map(async (cat) => {
          const request: google.maps.places.SearchByTextRequest = {
            textQuery: cat.searchQuery,
            fields: [
              'displayName',
              'formattedAddress',
              'location',
              'primaryType',
              'primaryTypeDisplayName',
              'businessStatus',
              'googleMapsURI',
            ],
            locationBias: {
              center: AMMUNJE_CENTER,
              radius: 4500,
            },
            language: 'en',
            region: 'in',
            maxResultCount: 12,
            internalUsageAttributionIds: [ATTRIBUTION_ID],
          };
          const { places } = await placesLib.Place.searchByText(request);
          for (const place of places) {
            const mapped = mapPlaceToAsset(place, cat.id);
            if (mapped && !collected[mapped.id]) {
              // Keep within reasonable vicinity of Ammunje (<= 9 km)
              if (mapped.distanceMeters <= 9000) {
                collected[mapped.id] = mapped;
              }
            }
          }
        });

        await Promise.all(requests);
        return Object.values(collected).sort(
          (a, b) => a.distanceMeters - b.distanceMeters
        );
      };

      try {
        if (forceRefresh || !initialScanInFlight) {
          initialScanInFlight = executeScan();
        }
        const results = await initialScanInFlight;
        sessionQueryCache['__initial__'] = results;
        initialScanCompleted = true;
        lastScannedRef.current = true;
        setAssets(results);
      } catch (err: unknown) {
        initialScanCompleted = true;
        lastScannedRef.current = true;
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setError(
          'Unable to load live village assets right now. Please verify your connection or API quota.'
        );
      } finally {
        initialScanInFlight = null;
        setIsInitialLoading(false);
      }
    },
    [placesLib]
  );

  useEffect(() => {
    if (placesLib && !lastScannedRef.current) {
      void runInitialScan(false);
    }
  }, [placesLib, runInitialScan]);

  const searchLiveAssets = useCallback(
    async (rawQuery: string): Promise<VillageAsset[]> => {
      const trimmed = rawQuery.trim();
      if (!trimmed) {
        setLastLiveSearchQuery(null);
        setLiveSearchIds(null);
        return [];
      }
      if (!placesLib) return [];

      const normalizedKey = trimmed.toLowerCase();
      if (sessionQueryCache[normalizedKey]) {
        const cached = sessionQueryCache[normalizedKey];
        setLastLiveSearchQuery(trimmed);
        setLiveSearchIds(cached.map((a) => a.id));
        return cached;
      }

      if (lastSearchKeyRef.current === normalizedKey && !querySearchInFlight[normalizedKey]) {
        return [];
      }
      lastSearchKeyRef.current = normalizedKey;

      setIsSearching(true);
      setError(null);

      const fallbackCategory: ConcreteCategoryId = normalizedKey.includes('anganwadi')
        ? 'anganwadi'
        : normalizedKey.includes('school') || normalizedKey.includes('college')
          ? 'school'
          : normalizedKey.includes('hospital') ||
              normalizedKey.includes('clinic') ||
              normalizedKey.includes('health') ||
              normalizedKey.includes('pharmacy')
            ? 'hospital'
            : normalizedKey.includes('temple') ||
                normalizedKey.includes('church') ||
                normalizedKey.includes('mosque')
              ? 'worship'
              : 'civic';

      const executeQuery = async (): Promise<VillageAsset[]> => {
        const queryWithVillage = trimmed.toLowerCase().includes('ammunje')
          ? trimmed
          : `${trimmed} in Ammunje, Bantwal, Dakshina Kannada 574219`;

        const request: google.maps.places.SearchByTextRequest = {
          textQuery: queryWithVillage,
          fields: [
            'displayName',
            'formattedAddress',
            'location',
            'primaryType',
            'primaryTypeDisplayName',
            'businessStatus',
            'googleMapsURI',
          ],
          locationBias: {
            center: AMMUNJE_CENTER,
            radius: 5000,
          },
          language: 'en',
          region: 'in',
          maxResultCount: 15,
          internalUsageAttributionIds: [ATTRIBUTION_ID],
        };
        const { places } = await placesLib.Place.searchByText(request);
        const mappedList: VillageAsset[] = [];
        for (const place of places) {
          const mapped = mapPlaceToAsset(place, fallbackCategory);
          if (mapped && mapped.distanceMeters <= 12000) {
            mappedList.push(mapped);
          }
        }
        return mappedList.sort((a, b) => a.distanceMeters - b.distanceMeters);
      };

      try {
        if (!querySearchInFlight[normalizedKey]) {
          querySearchInFlight[normalizedKey] = executeQuery();
        }
        const found = await querySearchInFlight[normalizedKey];
        sessionQueryCache[normalizedKey] = found;
        mergeAssetsIntoState(found);
        setLastLiveSearchQuery(trimmed);
        setLiveSearchIds(found.map((a) => a.id));
        return found;
      } catch (err: unknown) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setError('Unable to complete live place search. Please try again later.');
        return [];
      } finally {
        delete querySearchInFlight[normalizedKey];
        setIsSearching(false);
      }
    },
    [placesLib, mergeAssetsIntoState]
  );

  const clearLiveSearchFilter = useCallback(() => {
    setLastLiveSearchQuery(null);
    setLiveSearchIds(null);
    lastSearchKeyRef.current = null;
  }, []);

  const fetchAssetDetails = useCallback(
    async (assetId: string) => {
      if (!placesLib) return;
      const target = assets.find((a) => a.id === assetId);
      if (!target || target.detailsLoaded || target.detailsLoading) return;

      setAssets((prev) =>
        prev.map((a) => (a.id === assetId ? { ...a, detailsLoading: true } : a))
      );

      try {
        const placeObj =
          target.placeInstance ?? new placesLib.Place({ id: assetId });
        await placeObj.fetchFields({
          fields: [
            'regularOpeningHours',
            'nationalPhoneNumber',
            'rating',
            'userRatingCount',
            'editorialSummary',
            'photos',
          ],
        });

        let photoUri: string | null = null;
        let photoAttributions: { displayName: string; uri?: string | null }[] = [];
        if (placeObj.photos && placeObj.photos.length > 0) {
          photoUri = placeObj.photos[0].getURI({ maxHeight: 360 });
          photoAttributions = (placeObj.photos[0].authorAttributions || []).map(
            (attr) => ({
              displayName: attr.displayName || 'Google Maps Contributor',
              uri: attr.uri ?? null,
            })
          );
        }

        let isOpenNow: boolean | null = null;
        try {
          if (
            placeObj.regularOpeningHours &&
            typeof placeObj.isOpen === 'function'
          ) {
            const openCheck = await placeObj.isOpen();
            isOpenNow = openCheck ?? null;
          }
        } catch {
          isOpenNow = null;
        }

        setAssets((prev) => {
          const updated = prev.map((a) =>
            a.id === assetId
              ? {
                  ...a,
                  detailsLoaded: true,
                  detailsLoading: false,
                  rating: placeObj.rating ?? null,
                  userRatingCount: placeObj.userRatingCount ?? null,
                  nationalPhoneNumber: placeObj.nationalPhoneNumber ?? null,
                  weekdayDescriptions:
                    placeObj.regularOpeningHours?.weekdayDescriptions ?? [],
                  isOpenNow,
                  editorialSummary: placeObj.editorialSummary ?? null,
                  photoUri,
                  photoAttributions,
                }
              : a
          );
          sessionQueryCache['__initial__'] = updated;
          return updated;
        });
      } catch (err: unknown) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setAssets((prev) =>
          prev.map((a) =>
            a.id === assetId
              ? { ...a, detailsLoading: false, detailsLoaded: true }
              : a
          )
        );
      }
    },
    [placesLib, assets]
  );

  const refreshAssets = useCallback(() => {
    delete sessionQueryCache['__initial__'];
    initialScanCompleted = false;
    lastScannedRef.current = false;
    setLiveSearchIds(null);
    setLastLiveSearchQuery(null);
    void runInitialScan(true);
  }, [runInitialScan]);

  return {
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
  };
}
