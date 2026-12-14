export type AssetCategoryId =
  | 'all'
  | 'school'
  | 'anganwadi'
  | 'hospital'
  | 'civic'
  | 'worship';

export type ConcreteCategoryId = Exclude<AssetCategoryId, 'all'>;

export interface CategoryMeta {
  id: ConcreteCategoryId;
  label: string;
  shortLabel: string;
  searchQuery: string;
  description: string;
  pinBg: string;
  pinBorder: string;
  pinGlyph: string;
  badgeTextClass: string;
  dotColor: string;
}

export interface PhotoAttribution {
  displayName: string;
  uri?: string | null;
}

export interface VillageAsset {
  id: string;
  displayName: string;
  formattedAddress: string;
  location: { lat: number; lng: number };
  category: ConcreteCategoryId;
  primaryType: string | null;
  primaryTypeDisplayName: string | null;
  businessStatus: string | null;
  googleMapsURI: string | null;
  distanceMeters: number;
  placeInstance?: google.maps.places.Place;
  detailsLoaded?: boolean;
  detailsLoading?: boolean;
  rating?: number | null;
  userRatingCount?: number | null;
  nationalPhoneNumber?: string | null;
  weekdayDescriptions?: string[];
  isOpenNow?: boolean | null;
  editorialSummary?: string | null;
  photoUri?: string | null;
  photoAttributions?: PhotoAttribution[];
}

export const AMMUNJE_CENTER: { lat: number; lng: number } = {
  lat: 12.9092,
  lng: 74.9713,
};

export const AMMUNJE_BOUNDS = {
  north: 12.936,
  south: 12.882,
  east: 75.002,
  west: 74.941,
};

export const AMMUNJE_PROFILE = {
  villageName: 'Ammunje',
  gramPanchayat: 'Ammunje Gram Panchayat',
  taluk: 'Bantwal Taluk',
  district: 'Dakshina Kannada',
  state: 'Karnataka',
  pincode: '574219',
  lgdCode: '617556',
  populationTotal: 5193,
  populationMale: 2599,
  populationFemale: 2594,
  households: 910,
  areaHectares: 627.67,
  literacyRate: 88.94,
  literacyMale: 95.32,
  literacyFemale: 82.59,
  nearestTown: 'Bantwal (~10 km)',
  districtHq: 'Mangaluru (~20 km)',
};

export const ASSET_CATEGORIES: CategoryMeta[] = [
  {
    id: 'school',
    label: 'Schools & Education',
    shortLabel: 'Schools',
    searchQuery: 'school college education Ammunje Dakshina Kannada 574219',
    description: 'Primary, high schools, and nearby educational institutions',
    pinBg: '#4338CA',
    pinBorder: '#312E81',
    pinGlyph: '#FFFFFF',
    badgeTextClass: 'text-indigo-700',
    dotColor: '#4338CA',
  },
  {
    id: 'anganwadi',
    label: 'Anganwadi Centers',
    shortLabel: 'Anganwadis',
    searchQuery: 'anganwadi Ammunje Bantwal Dakshina Kannada 574219',
    description: 'Early childhood care, ICDS nutrition, and pre-school kendras',
    pinBg: '#B45309',
    pinBorder: '#78350F',
    pinGlyph: '#FFFFFF',
    badgeTextClass: 'text-amber-700',
    dotColor: '#B45309',
  },
  {
    id: 'hospital',
    label: 'Hospitals & Health',
    shortLabel: 'Healthcare',
    searchQuery: 'hospital clinic health center pharmacy Ammunje 574219',
    description: 'Primary health centres, clinics, and medical pharmacies',
    pinBg: '#DC2626',
    pinBorder: '#991B1B',
    pinGlyph: '#FFFFFF',
    badgeTextClass: 'text-red-700',
    dotColor: '#DC2626',
  },
  {
    id: 'civic',
    label: 'Civic, Post & Banks',
    shortLabel: 'Civic & Utilities',
    searchQuery: 'gram panchayat post office bank cooperative Ammunje 574219',
    description: 'Gram Panchayat office, post office, banking, and public services',
    pinBg: '#047857',
    pinBorder: '#064E3B',
    pinGlyph: '#FFFFFF',
    badgeTextClass: 'text-emerald-700',
    dotColor: '#047857',
  },
  {
    id: 'worship',
    label: 'Temples & Community',
    shortLabel: 'Worship & Halls',
    searchQuery: 'temple church mosque community hall Ammunje 574219',
    description: 'Temples, churches, masjids, and village gathering halls',
    pinBg: '#0369A1',
    pinBorder: '#0C4A6E',
    pinGlyph: '#FFFFFF',
    badgeTextClass: 'text-sky-700',
    dotColor: '#0369A1',
  },
];

export const CATEGORY_MAP: Record<ConcreteCategoryId, CategoryMeta> = {
  school: ASSET_CATEGORIES[0],
  anganwadi: ASSET_CATEGORIES[1],
  hospital: ASSET_CATEGORIES[2],
  civic: ASSET_CATEGORIES[3],
  worship: ASSET_CATEGORIES[4],
};
