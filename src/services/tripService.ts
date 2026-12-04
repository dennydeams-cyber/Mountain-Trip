import {
  HERO_MEDIA,
  HOW_IT_WORKS_STEPS,
  PREVIEW_GUIDES,
  PREVIEW_USER_PROFILE,
  PRIVATE_EXPEDITION_MEDIA,
} from '../data/previewData';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  AdminGuideRecord,
  AdminTripSummary,
  DashboardPreviewBooking,
  DepartureStatus,
  GuideTripSummary,
  PublicGuideRecord,
  Route,
  RouteDifficulty,
  Trip,
  TripDeparture,
  TripDestinationSummary,
  TripDetailData,
  TripGuideAssignment,
  TripItineraryItem,
  TripMediaItem,
  TripPublicGuide,
  TripPublicationStatus,
  TripType,
  TripWithSummary,
  UserProfile,
} from '../types';
import { formatDateID, formatDateRangeID } from '../utils/formatters';
import { guideService } from './guideService';
import { previewStore } from './previewStore';
import { normalizeRouteRow } from './routeService';

export class TripServiceError extends Error {
  readonly code?: string;

  constructor(message: string, code?: string) {
    super(message);
    this.name = 'TripServiceError';
    this.code = code;
  }
}

export type TripSortOption =
  | 'featured'
  | 'price-asc'
  | 'elevation-desc'
  | 'duration-asc';

export interface TripQueryFilters {
  destination?: string;
  month?: string;
  tripType?: 'Semua' | TripType;
  difficulty?: 'Semua' | RouteDifficulty;
  sortBy?: TripSortOption;
}

export interface TripItineraryInput {
  id?: string;
  dayNumber: number;
  activityTime?: string | null;
  title: string;
  description?: string | null;
  displayOrder: number;
}

export interface TripMediaInput {
  id?: string;
  storagePath: string;
  caption?: string | null;
  displayOrder: number;
  isCover: boolean;
}

export interface TripSaveInput {
  title: string;
  slug: string;
  routeId: string;
  leadGuideId: string;
  guideIds: string[];
  description?: string | null;
  tripType: TripType;
  publicationStatus: TripPublicationStatus;
  meetingPoint?: string | null;
  meetingInstructions?: string | null;
  inclusions: string[];
  exclusions: string[];
  requirements: string[];
  cancellationPolicy?: string | null;
  itineraries: TripItineraryInput[];
  media: TripMediaInput[];
}

export const TRIP_TYPE_OPTIONS: Array<{ value: TripType; label: string }> = [
  { value: 'open_trip', label: 'Open Trip' },
  { value: 'private_trip', label: 'Private Trip' },
  { value: 'expedition', label: 'Expedition' },
];

export const TRIP_TYPE_LABELS: Record<TripType, string> = {
  open_trip: 'Open Trip',
  private_trip: 'Private Trip',
  expedition: 'Expedition',
};

const VALID_TRIP_TYPES = new Set<TripType>([
  'open_trip',
  'private_trip',
  'expedition',
]);

const VALID_PUBLICATION_STATUSES = new Set<TripPublicationStatus>([
  'draft',
  'pending_approval',
  'published',
  'rejected',
  'suspended',
]);

const VALID_DEPARTURE_STATUSES = new Set<DepartureStatus>([
  'open',
  'full',
  'closed',
  'cancelled',
  'flexible',
]);

const TRIP_IMAGES_BUCKET = 'trip-images';
const MAX_TRIP_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TRIP_IMAGE_EXT = new Set(['jpg', 'jpeg', 'png', 'webp']);
const ALLOWED_TRIP_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const TRIP_SELECT_COLUMNS =
  'id, guide_id, route_id, title, slug, description, trip_type, publication_status, meeting_point, meeting_instructions, inclusions, exclusions, requirements, cancellation_policy, created_at, updated_at';

const ROUTE_SELECT_COLUMNS =
  'id, destination_id, name, trailhead, summit, distance_km, elevation_gain_m, estimated_duration_hours, difficulty, gpx_storage_path, description, is_active';

const DESTINATION_SUMMARY_COLUMNS =
  'id, name, slug, province, region, elevation_m, image_url, is_active';

const TRIP_GUIDE_SELECT_COLUMNS =
  'id, trip_id, guide_id, is_lead_guide, created_at';

const TRIP_ITINERARY_SELECT_COLUMNS =
  'id, trip_id, day_number, activity_time, title, description, display_order';

const TRIP_MEDIA_SELECT_COLUMNS =
  'id, trip_id, storage_path, caption, display_order, is_cover';

const TRIP_DEPARTURE_SELECT_COLUMNS =
  'id, trip_id, start_date, end_date, price_per_person, max_participants, booking_deadline, status, created_at, updated_at';

function requireSupabase() {
  if (!isSupabaseConfigured || !supabase) {
    throw new TripServiceError(
      'Konfigurasi Supabase belum tersedia. Periksa file environment aplikasi.',
      'supabase_not_configured'
    );
  }
  return supabase;
}

export function normalizeTripType(value: unknown): TripType {
  const clean = String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_');
  if (clean === 'private_trip' || clean === 'private') return 'private_trip';
  if (clean === 'expedition') return 'expedition';
  return 'open_trip';
}

export function formatTripType(value: TripType | string | null | undefined): string {
  if (!value) return 'Open Trip';
  const normalized = normalizeTripType(value);
  return TRIP_TYPE_LABELS[normalized] ?? 'Open Trip';
}

function normalizePublicationStatus(value: unknown): TripPublicationStatus {
  const clean = String(value ?? 'draft').trim().toLowerCase() as TripPublicationStatus;
  return VALID_PUBLICATION_STATUSES.has(clean) ? clean : 'draft';
}

function normalizeDepartureStatus(value: unknown): DepartureStatus {
  const clean = String(value ?? 'closed').trim().toLowerCase() as DepartureStatus;
  return VALID_DEPARTURE_STATUSES.has(clean) ? clean : 'closed';
}

function parseNullableText(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  return trimmed ? trimmed : null;
}

function parseNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || String(value).trim() === '') {
    return null;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function parseTextArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item ?? '').trim()).filter(Boolean);
  }
  if (typeof value === 'string' && value.trim()) {
    return value
      .split('\n')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function isBucketStoragePath(path: string): boolean {
  const clean = path.trim();
  if (!clean) return false;
  return (
    !clean.startsWith('http://') &&
    !clean.startsWith('https://') &&
    !clean.startsWith('/') &&
    !clean.startsWith('data:')
  );
}

export function resolveTripMediaUrl(storagePath: string): string {
  const clean = storagePath.trim();
  if (!clean) return '';
  if (!isBucketStoragePath(clean)) {
    return clean;
  }
  if (!supabase) {
    return clean;
  }
  const { data } = supabase.storage.from(TRIP_IMAGES_BUCKET).getPublicUrl(clean);
  return data.publicUrl;
}

function normalizeDestinationSummaryRow(
  row: Record<string, unknown>
): TripDestinationSummary {
  return {
    id: String(row.id ?? ''),
    name: String(row.name ?? '').trim(),
    slug: String(row.slug ?? '').trim(),
    province: parseNullableText(row.province),
    region: parseNullableText(row.region),
    elevationM: parseNullableNumber(row.elevation_m),
    imageUrl: parseNullableText(row.image_url),
    isActive: row.is_active !== false,
  };
}

function normalizeTripGuideRow(row: Record<string, unknown>): TripGuideAssignment {
  return {
    id: String(row.id ?? ''),
    tripId: String(row.trip_id ?? ''),
    guideId: String(row.guide_id ?? ''),
    isLeadGuide: Boolean(row.is_lead_guide),
    createdAt: String(row.created_at ?? ''),
  };
}

function normalizeTripItineraryRow(row: Record<string, unknown>): TripItineraryItem {
  return {
    id: String(row.id ?? ''),
    tripId: String(row.trip_id ?? ''),
    dayNumber: Math.max(1, Number(row.day_number ?? 1) || 1),
    activityTime: parseNullableText(row.activity_time),
    title: String(row.title ?? '').trim(),
    description: parseNullableText(row.description),
    displayOrder: Number(row.display_order ?? 0) || 0,
  };
}

function normalizeTripMediaRow(row: Record<string, unknown>): TripMediaItem {
  const storagePath = String(row.storage_path ?? '').trim();
  return {
    id: String(row.id ?? ''),
    tripId: String(row.trip_id ?? ''),
    storagePath,
    publicUrl: resolveTripMediaUrl(storagePath),
    caption: parseNullableText(row.caption),
    displayOrder: Number(row.display_order ?? 0) || 0,
    isCover: Boolean(row.is_cover),
  };
}

function normalizeTripDepartureRow(row: Record<string, unknown>): TripDeparture {
  return {
    id: String(row.id ?? ''),
    tripId: String(row.trip_id ?? ''),
    startDate: String(row.start_date ?? ''),
    endDate: String(row.end_date ?? ''),
    pricePerPerson: Number(row.price_per_person ?? 0) || 0,
    maxParticipants: Math.max(1, Number(row.max_participants ?? 1) || 1),
    availableSlots: null,
    bookingDeadline: String(row.booking_deadline ?? ''),
    status: normalizeDepartureStatus(row.status),
    createdAt: parseNullableText(row.created_at) ?? undefined,
    updatedAt: parseNullableText(row.updated_at) ?? undefined,
  };
}

function formatDurationDaysLabel(days: number): string {
  const safeDays = Math.max(1, Math.round(days));
  return safeDays > 1 ? `${safeDays} Hari ${safeDays - 1} Malam` : '1 Hari';
}

function deriveDurationLabel(
  route: Route | null,
  itineraries: TripItineraryItem[],
  departures: TripDeparture[]
): string {
  if (route?.estimatedDurationHours && route.estimatedDurationHours > 0) {
    if (route.estimatedDurationHours >= 24) {
      return formatDurationDaysLabel(Math.ceil(route.estimatedDurationHours / 24));
    }
    return `${route.estimatedDurationHours} Jam`;
  }

  if (itineraries.length > 0) {
    const maxDay = Math.max(...itineraries.map((item) => item.dayNumber));
    return formatDurationDaysLabel(maxDay);
  }

  if (departures.length > 0) {
    const first = departures[0];
    if (first.startDate && first.endDate) {
      const start = new Date(`${first.startDate}T00:00:00Z`).getTime();
      const end = new Date(`${first.endDate}T00:00:00Z`).getTime();
      if (Number.isFinite(start) && Number.isFinite(end) && end >= start) {
        const diffDays = Math.round((end - start) / 86400000) + 1;
        return formatDurationDaysLabel(diffDays);
      }
    }
  }

  return 'Durasi sesuai jadwal';
}

function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function pickNextBookableOrUpcomingDeparture(
  departures: TripDeparture[],
  preferredMonth?: string
): TripDeparture | null {
  const todayISO = getTodayISO();
  const active = departures.filter(
    (dep) => dep.status !== 'cancelled' && dep.status !== 'closed'
  );
  if (active.length === 0) return null;

  const upcoming = active.filter((dep) => dep.startDate >= todayISO);
  const pool = upcoming.length > 0 ? upcoming : active;

  if (preferredMonth) {
    const monthMatch = pool.find((dep) => dep.startDate.startsWith(preferredMonth));
    if (monthMatch) return monthMatch;
  }

  return (
    pool.find(
      (dep) =>
        (dep.status === 'open' || dep.status === 'flexible') &&
        dep.bookingDeadline >= todayISO
    ) ??
    pool.find((dep) => dep.status === 'open' || dep.status === 'flexible') ??
    pool[0] ??
    null
  );
}

function mapTripDbError(
  error: { message: string; code?: string },
  fallbackMessage: string
): TripServiceError {
  const lower = error.message.toLowerCase();

  if (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed') ||
    lower.includes('load failed') ||
    lower.includes('fetcherror')
  ) {
    return new TripServiceError(
      'Gagal terhubung ke server Supabase. Periksa koneksi internet Anda lalu coba lagi.',
      'network_error'
    );
  }

  if (
    error.code === '42883' ||
    error.code === 'PGRST202' ||
    lower.includes('admin_save_trip')
  ) {
    return new TripServiceError(
      'Fungsi database admin_save_trip belum tersedia di Supabase. Jalankan SQL RPC admin_save_trip terlebih dahulu sebelum menyimpan trip.',
      'rpc_not_found'
    );
  }

  if (
    error.code === '42501' ||
    lower.includes('permission') ||
    lower.includes('row-level security') ||
    lower.includes('not authorized')
  ) {
    return new TripServiceError(
      'Akses ditolak. Hanya Admin atau Owner aktif yang dapat mengelola data trip.',
      error.code
    );
  }

  if (
    error.code === '23505' ||
    lower.includes('duplicate key') ||
    (lower.includes('unique') && lower.includes('slug'))
  ) {
    if (lower.includes('trip_guides') || lower.includes('lead')) {
      return new TripServiceError(
        'Konflik penugasan pemandu: pastikan setiap pemandu hanya ditugaskan sekali dan hanya ada satu Lead Guide.',
        'duplicate_guide_assignment'
      );
    }
    if (lower.includes('trip_itineraries')) {
      return new TripServiceError(
        'Urutan agenda itinerary bentrok pada hari yang sama. Periksa nomor hari dan urutan agenda.',
        'duplicate_itinerary_order'
      );
    }
    return new TripServiceError(
      'Slug trip sudah digunakan. Gunakan slug lain yang unik.',
      'duplicate_slug'
    );
  }

  if (error.code === '23503') {
    if (lower.includes('trip_departures') || lower.includes('bookings')) {
      return new TripServiceError(
        'Trip ini masih memiliki jadwal keberangkatan terkait sehingga tidak dapat dihapus. Ubah status publikasi menjadi Suspended untuk menonaktifkannya.',
        'foreign_key_violation'
      );
    }
    return new TripServiceError(
      'Referensi rute atau pemandu tidak ditemukan di database.',
      'foreign_key_violation'
    );
  }

  if (error.code === '23514' || lower.includes('check')) {
    return new TripServiceError(
      error.message ||
        'Data trip tidak memenuhi batasan validasi database (status/jenis trip/urutan).',
      'check_violation'
    );
  }

  return new TripServiceError(error.message || fallbackMessage, error.code);
}

async function hydrateTrips(
  rawTripRows: Array<Record<string, unknown>>
): Promise<{
  trips: Trip[];
  departuresByTripId: Map<string, TripDeparture[]>;
}> {
  const client = requireSupabase();
  if (rawTripRows.length === 0) {
    return { trips: [], departuresByTripId: new Map() };
  }

  const tripIds = Array.from(
    new Set(rawTripRows.map((row) => String(row.id ?? '').trim()).filter(Boolean))
  );
  const routeIds = Array.from(
    new Set(
      rawTripRows.map((row) => parseNullableText(row.route_id)).filter(Boolean) as string[]
    )
  );

  const [
    routesResult,
    guidesResult,
    itinerariesResult,
    mediaResult,
    departuresResult,
  ] = await Promise.all([
    routeIds.length > 0
      ? client.from('routes').select(ROUTE_SELECT_COLUMNS).in('id', routeIds)
      : Promise.resolve({ data: [], error: null }),
    client
      .from('trip_guides')
      .select(TRIP_GUIDE_SELECT_COLUMNS)
      .in('trip_id', tripIds)
      .order('is_lead_guide', { ascending: false })
      .order('created_at', { ascending: true }),
    client
      .from('trip_itineraries')
      .select(TRIP_ITINERARY_SELECT_COLUMNS)
      .in('trip_id', tripIds)
      .order('day_number', { ascending: true })
      .order('display_order', { ascending: true }),
    client
      .from('trip_media')
      .select(TRIP_MEDIA_SELECT_COLUMNS)
      .in('trip_id', tripIds)
      .order('is_cover', { ascending: false })
      .order('display_order', { ascending: true }),
    client
      .from('trip_departures')
      .select(TRIP_DEPARTURE_SELECT_COLUMNS)
      .in('trip_id', tripIds)
      .order('start_date', { ascending: true }),
  ]);

  if (routesResult.error) {
    throw mapTripDbError(routesResult.error, 'Gagal memuat data rute trip.');
  }
  if (guidesResult.error) {
    throw mapTripDbError(guidesResult.error, 'Gagal memuat daftar pemandu trip.');
  }
  if (itinerariesResult.error) {
    throw mapTripDbError(itinerariesResult.error, 'Gagal memuat itinerary trip.');
  }
  if (mediaResult.error) {
    throw mapTripDbError(mediaResult.error, 'Gagal memuat galeri media trip.');
  }
  if (departuresResult.error) {
    throw mapTripDbError(
      departuresResult.error,
      'Gagal memuat jadwal keberangkatan trip.'
    );
  }

  const routeMap = new Map<string, Route>();
  const destinationIdsSet = new Set<string>();
  for (const row of (routesResult.data ?? []) as Array<Record<string, unknown>>) {
    const route = normalizeRouteRow(row);
    routeMap.set(route.id, route);
    if (route.destinationId) {
      destinationIdsSet.add(route.destinationId);
    }
  }

  const destinationMap = new Map<string, TripDestinationSummary>();
  if (destinationIdsSet.size > 0) {
    const { data: destData, error: destError } = await client
      .from('destinations')
      .select(DESTINATION_SUMMARY_COLUMNS)
      .in('id', Array.from(destinationIdsSet));

    if (destError) {
      throw mapTripDbError(destError, 'Gagal memuat data destinasi gunung.');
    }

    for (const row of (destData ?? []) as Array<Record<string, unknown>>) {
      const summary = normalizeDestinationSummaryRow(row);
      destinationMap.set(summary.id, summary);
    }
  }

  const guidesByTrip = new Map<string, TripGuideAssignment[]>();
  for (const row of (guidesResult.data ?? []) as Array<Record<string, unknown>>) {
    const item = normalizeTripGuideRow(row);
    const list = guidesByTrip.get(item.tripId) ?? [];
    list.push(item);
    guidesByTrip.set(item.tripId, list);
  }

  const itinerariesByTrip = new Map<string, TripItineraryItem[]>();
  for (const row of (itinerariesResult.data ?? []) as Array<Record<string, unknown>>) {
    const item = normalizeTripItineraryRow(row);
    const list = itinerariesByTrip.get(item.tripId) ?? [];
    list.push(item);
    itinerariesByTrip.set(item.tripId, list);
  }

  const mediaByTrip = new Map<string, TripMediaItem[]>();
  for (const row of (mediaResult.data ?? []) as Array<Record<string, unknown>>) {
    const item = normalizeTripMediaRow(row);
    const list = mediaByTrip.get(item.tripId) ?? [];
    list.push(item);
    mediaByTrip.set(item.tripId, list);
  }

  const departuresByTrip = new Map<string, TripDeparture[]>();
  for (const row of (departuresResult.data ?? []) as Array<Record<string, unknown>>) {
    const item = normalizeTripDepartureRow(row);
    const list = departuresByTrip.get(item.tripId) ?? [];
    list.push(item);
    departuresByTrip.set(item.tripId, list);
  }

  const trips: Trip[] = rawTripRows.map((row) => {
    const id = String(row.id ?? '');
    const canonicalLeadGuideId = String(row.guide_id ?? '').trim();
    const routeId = parseNullableText(row.route_id);
    const route = routeId ? routeMap.get(routeId) ?? null : null;
    const destination = route?.destinationId
      ? destinationMap.get(route.destinationId) ?? null
      : null;

    const rawAssignments = guidesByTrip.get(id) ?? [];
    const guideAssignments =
      rawAssignments.length > 0
        ? rawAssignments
        : canonicalLeadGuideId
          ? [
              {
                id: `canonical-${id}`,
                tripId: id,
                guideId: canonicalLeadGuideId,
                isLeadGuide: true,
                createdAt: String(row.created_at ?? ''),
              },
            ]
          : [];

    const itineraries = [...(itinerariesByTrip.get(id) ?? [])].sort(
      (a, b) => a.dayNumber - b.dayNumber || a.displayOrder - b.displayOrder
    );

    const media = [...(mediaByTrip.get(id) ?? [])].sort(
      (a, b) =>
        Number(b.isCover) - Number(a.isCover) || a.displayOrder - b.displayOrder
    );

    const departures = departuresByTrip.get(id) ?? [];
    const coverMedia = media.find((m) => m.isCover) ?? media[0] ?? null;
    const title = String(row.title ?? '').trim();
    const coverImageUrl = coverMedia?.publicUrl ?? destination?.imageUrl ?? null;
    const coverImageAlt =
      coverMedia?.caption ?? `Foto ekspedisi ${title || destination?.name || 'gunung'}`;

    const mountainName = destination?.name ?? 'Destinasi Belum Ditetapkan';
    const regionLabel =
      destination?.province ?? destination?.region ?? 'Indonesia';
    const elevationM = destination?.elevationM ?? null;

    return {
      id,
      guideId: canonicalLeadGuideId,
      routeId,
      title,
      slug: String(row.slug ?? '').trim(),
      description: parseNullableText(row.description),
      tripType: normalizeTripType(row.trip_type),
      publicationStatus: normalizePublicationStatus(row.publication_status),
      meetingPoint: parseNullableText(row.meeting_point),
      meetingInstructions: parseNullableText(row.meeting_instructions),
      inclusions: parseTextArray(row.inclusions),
      exclusions: parseTextArray(row.exclusions),
      requirements: parseTextArray(row.requirements),
      cancellationPolicy: parseNullableText(row.cancellation_policy),
      createdAt: String(row.created_at ?? ''),
      updatedAt: String(row.updated_at ?? ''),
      route,
      destination,
      guideAssignments,
      itineraries,
      media,
      coverImageUrl,
      coverImageAlt,
      durationLabel: deriveDurationLabel(route, itineraries, departures),
      mountainName,
      regionLabel,
      elevationM,
    };
  });

  return { trips, departuresByTripId: departuresByTrip };
}

function buildOrderedPublicGuidesForTrip(
  trip: Trip,
  publicGuideMap: Map<string, PublicGuideRecord>
): { leadGuide: TripPublicGuide | null; guides: TripPublicGuide[] } {
  const orderedIds: Array<{ guideId: string; isLeadGuide: boolean }> = [];
  const seen = new Set<string>();

  if (trip.guideId) {
    orderedIds.push({ guideId: trip.guideId, isLeadGuide: true });
    seen.add(trip.guideId);
  }

  for (const assignment of trip.guideAssignments) {
    if (!assignment.guideId || seen.has(assignment.guideId)) continue;
    seen.add(assignment.guideId);
    orderedIds.push({
      guideId: assignment.guideId,
      isLeadGuide: assignment.guideId === trip.guideId,
    });
  }

  const guides: TripPublicGuide[] = [];
  for (const item of orderedIds) {
    const publicGuide = publicGuideMap.get(item.guideId);
    if (publicGuide) {
      guides.push({
        ...publicGuide,
        isLeadGuide: item.isLeadGuide,
      });
    } else if (item.isLeadGuide) {
      guides.push({
        id: item.guideId,
        fullName: 'Pemandu Terdaftar',
        avatarUrl: null,
        bio: null,
        experienceYears: null,
        initials: 'GP',
        isLeadGuide: true,
      });
    }
  }

  const leadGuide = guides.find((g) => g.isLeadGuide) ?? guides[0] ?? null;
  return { leadGuide, guides };
}

function isTripPubliclyVisible(trip: Trip): boolean {
  if (trip.publicationStatus !== 'published') return false;
  if (trip.route && !trip.route.isActive) return false;
  if (trip.destination && !trip.destination.isActive) return false;
  return true;
}

function sanitizeFileName(fileName: string, fallbackExt: string): string {
  const trimmed = fileName.trim();
  const dotIndex = trimmed.lastIndexOf('.');
  const rawBase = dotIndex > 0 ? trimmed.slice(0, dotIndex) : trimmed;
  const rawExt =
    dotIndex > 0 ? trimmed.slice(dotIndex + 1).toLowerCase() : fallbackExt;

  const cleanBase =
    rawBase
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 50) || 'trip-image';

  const cleanExt = rawExt.replace(/[^a-z0-9]/g, '') || fallbackExt;
  return `${cleanBase}.${cleanExt}`;
}

function validateTripSaveInput(input: TripSaveInput): {
  cleanTitle: string;
  cleanSlug: string;
  cleanRouteId: string;
  cleanLeadGuideId: string;
  distinctGuideIds: string[];
  normalizedItineraries: Array<{
    id: string | null;
    day_number: number;
    activity_time: string | null;
    title: string;
    description: string | null;
    display_order: number;
  }>;
  normalizedMedia: Array<{
    id: string | null;
    storage_path: string;
    caption: string | null;
    display_order: number;
    is_cover: boolean;
  }>;
} {
  const cleanTitle = input.title.trim();
  if (cleanTitle.length < 4) {
    throw new TripServiceError('Nama trip minimal 4 karakter.', 'validation_error');
  }

  const cleanSlug = input.slug.trim().toLowerCase();
  if (!cleanSlug) {
    throw new TripServiceError('Slug trip wajib diisi.', 'validation_error');
  }
  if (!/^[a-z0-9-]+$/.test(cleanSlug)) {
    throw new TripServiceError(
      'Slug trip hanya boleh berisi huruf kecil, angka, dan tanda hubung (-).',
      'validation_error'
    );
  }

  const cleanRouteId = input.routeId.trim();
  if (!cleanRouteId) {
    throw new TripServiceError(
      'Rute pendakian wajib dipilih dari destinasi.',
      'validation_error'
    );
  }

  const cleanLeadGuideId = input.leadGuideId.trim();
  if (!cleanLeadGuideId) {
    throw new TripServiceError('Lead guide wajib dipilih.', 'validation_error');
  }

  const distinctGuideIds = Array.from(
    new Set(input.guideIds.map((id) => id.trim()).filter(Boolean))
  );
  if (distinctGuideIds.length === 0) {
    throw new TripServiceError(
      'Pilih minimal satu pemandu untuk trip ini.',
      'validation_error'
    );
  }
  if (!distinctGuideIds.includes(cleanLeadGuideId)) {
    throw new TripServiceError(
      'Lead guide harus termasuk dalam daftar pemandu yang ditugaskan.',
      'validation_error'
    );
  }

  if (!VALID_TRIP_TYPES.has(input.tripType)) {
    throw new TripServiceError('Jenis trip tidak valid.', 'validation_error');
  }
  if (!VALID_PUBLICATION_STATUSES.has(input.publicationStatus)) {
    throw new TripServiceError('Status publikasi trip tidak valid.', 'validation_error');
  }

  const seenDayOrders = new Set<string>();
  const normalizedItineraries = input.itineraries.map((item, idx) => {
    const dayNumber = Math.floor(Number(item.dayNumber));
    if (!Number.isFinite(dayNumber) || dayNumber < 1) {
      throw new TripServiceError(
        `Hari itinerary pada baris #${idx + 1} minimal bernilai 1.`,
        'validation_error'
      );
    }

    const title = item.title.trim();
    if (!title) {
      throw new TripServiceError(
        `Judul agenda itinerary baris #${idx + 1} wajib diisi.`,
        'validation_error'
      );
    }

    const displayOrder = Math.max(0, Math.floor(Number(item.displayOrder)));
    const key = `${dayNumber}:${displayOrder}`;
    if (seenDayOrders.has(key)) {
      throw new TripServiceError(
        `Urutan agenda hari ke-${dayNumber} (urutan ${displayOrder}) tidak boleh duplikat.`,
        'validation_error'
      );
    }
    seenDayOrders.add(key);

    return {
      id: item.id?.trim() || null,
      day_number: dayNumber,
      activity_time: parseNullableText(item.activityTime),
      title,
      description: parseNullableText(item.description),
      display_order: displayOrder,
    };
  });

  const mediaWithPaths = input.media
    .map((item, idx) => ({
      id: item.id?.trim() || null,
      storage_path: item.storagePath.trim(),
      caption: parseNullableText(item.caption),
      display_order: Number.isFinite(item.displayOrder)
        ? Math.max(0, Math.floor(item.displayOrder))
        : idx + 1,
      is_cover: Boolean(item.isCover),
    }))
    .filter((item) => Boolean(item.storage_path));

  const coverCount = mediaWithPaths.filter((m) => m.is_cover).length;
  if (coverCount > 1) {
    throw new TripServiceError(
      'Hanya satu foto cover utama yang dapat dipilih untuk setiap trip.',
      'validation_error'
    );
  }
  if (mediaWithPaths.length > 0 && coverCount === 0) {
    mediaWithPaths[0].is_cover = true;
  }

  return {
    cleanTitle,
    cleanSlug,
    cleanRouteId,
    cleanLeadGuideId,
    distinctGuideIds,
    normalizedItineraries,
    normalizedMedia: mediaWithPaths,
  };
}

export function formatDepartureLabel(departure: TripDeparture): string {
  if (departure.scheduleLabel) {
    return departure.scheduleLabel;
  }
  return formatDateID(departure.startDate);
}

export const tripService = {
  async getHomeHighlights(): Promise<{
    heroMedia: typeof HERO_MEDIA;
    privateMedia: typeof PRIVATE_EXPEDITION_MEDIA;
    howItWorksSteps: typeof HOW_IT_WORKS_STEPS;
  }> {
    return {
      heroMedia: HERO_MEDIA,
      privateMedia: PRIVATE_EXPEDITION_MEDIA,
      howItWorksSteps: HOW_IT_WORKS_STEPS,
    };
  },

  async getFeaturedTrips(): Promise<TripWithSummary[]> {
    const allPublished = await this.getTrips({ sortBy: 'featured' });
    return allPublished.slice(0, 3);
  },

  async getTrips(filters: TripQueryFilters = {}): Promise<TripWithSummary[]> {
    const client = requireSupabase();
    const {
      destination = '',
      month = '',
      tripType = 'Semua',
      difficulty = 'Semua',
      sortBy = 'featured',
    } = filters;

    const [{ data, error }, publicGuides] = await Promise.all([
      client
        .from('trips')
        .select(TRIP_SELECT_COLUMNS)
        .eq('publication_status', 'published')
        .order('created_at', { ascending: false }),
      guideService.listPublicVerifiedGuides().catch(() => [] as PublicGuideRecord[]),
    ]);

    if (error) {
      throw mapTripDbError(error, 'Gagal memuat daftar trip dari server.');
    }

    const rawRows = (Array.isArray(data) ? data : []) as Array<Record<string, unknown>>;
    const { trips, departuresByTripId } = await hydrateTrips(rawRows);
    const publicGuideMap = new Map(publicGuides.map((g) => [g.id, g]));

    const cleanDestFilter = destination.trim().toLowerCase();
    const normalizedFilterType =
      tripType !== 'Semua' ? normalizeTripType(tripType) : null;

    const summaries: TripWithSummary[] = [];

    for (const trip of trips) {
      if (!isTripPubliclyVisible(trip)) continue;

      if (cleanDestFilter) {
        const destName = trip.destination?.name.toLowerCase() ?? '';
        const destSlug = trip.destination?.slug.toLowerCase() ?? '';
        if (destName !== cleanDestFilter && destSlug !== cleanDestFilter) {
          continue;
        }
      }

      if (normalizedFilterType && trip.tripType !== normalizedFilterType) {
        continue;
      }

      if (difficulty !== 'Semua' && trip.route?.difficulty !== difficulty) {
        continue;
      }

      const departures = departuresByTripId.get(trip.id) ?? [];

      if (month) {
        const hasMonthMatch = departures.some(
          (dep) =>
            dep.status !== 'cancelled' &&
            dep.status !== 'closed' &&
            dep.startDate.startsWith(month)
        );
        if (!hasMonthMatch) continue;
      }

      const nextDeparture = pickNextBookableOrUpcomingDeparture(departures, month);
      const { leadGuide, guides } = buildOrderedPublicGuidesForTrip(
        trip,
        publicGuideMap
      );

      summaries.push({
        trip,
        nextDeparture,
        leadGuide,
        guides,
      });
    }

    const sorted = [...summaries];
    if (sortBy === 'featured') {
      sorted.sort((a, b) => {
        const aHasDep = a.nextDeparture ? 1 : 0;
        const bHasDep = b.nextDeparture ? 1 : 0;
        if (aHasDep !== bHasDep) return bHasDep - aHasDep;
        if (a.nextDeparture && b.nextDeparture) {
          return a.nextDeparture.startDate.localeCompare(b.nextDeparture.startDate);
        }
        return b.trip.createdAt.localeCompare(a.trip.createdAt);
      });
    } else if (sortBy === 'price-asc') {
      sorted.sort((a, b) => {
        const priceA = a.nextDeparture?.pricePerPerson ?? Number.MAX_SAFE_INTEGER;
        const priceB = b.nextDeparture?.pricePerPerson ?? Number.MAX_SAFE_INTEGER;
        return priceA - priceB;
      });
    } else if (sortBy === 'elevation-desc') {
      sorted.sort(
        (a, b) =>
          (b.trip.elevationM ?? b.trip.route?.elevationGainM ?? 0) -
          (a.trip.elevationM ?? a.trip.route?.elevationGainM ?? 0)
      );
    } else if (sortBy === 'duration-asc') {
      sorted.sort(
        (a, b) =>
          (a.trip.route?.estimatedDurationHours ?? Number.MAX_SAFE_INTEGER) -
          (b.trip.route?.estimatedDurationHours ?? Number.MAX_SAFE_INTEGER)
      );
    }

    return sorted;
  },

  async getTripBySlug(
    slug: string,
    options: { includeUnpublished?: boolean } = {}
  ): Promise<TripDetailData | null> {
    const client = requireSupabase();
    const cleanSlug = slug.trim().toLowerCase();
    if (!cleanSlug) return null;

    let query = client
      .from('trips')
      .select(TRIP_SELECT_COLUMNS)
      .eq('slug', cleanSlug);

    if (!options.includeUnpublished) {
      query = query.eq('publication_status', 'published');
    }

    const [{ data, error }, publicGuides] = await Promise.all([
      query.maybeSingle(),
      guideService.listPublicVerifiedGuides().catch(() => [] as PublicGuideRecord[]),
    ]);

    if (error) {
      throw mapTripDbError(error, 'Gagal memuat detail trip.');
    }
    if (!data) {
      return null;
    }

    const { trips, departuresByTripId } = await hydrateTrips([
      data as Record<string, unknown>,
    ]);
    const trip = trips[0];
    if (!trip) return null;

    if (!options.includeUnpublished && !isTripPubliclyVisible(trip)) {
      return null;
    }

    const publicGuideMap = new Map(publicGuides.map((g) => [g.id, g]));
    const { leadGuide, guides } = buildOrderedPublicGuidesForTrip(
      trip,
      publicGuideMap
    );

    return {
      trip,
      departures: departuresByTripId.get(trip.id) ?? [],
      leadGuide,
      guides,
    };
  },

  async getTripsForGuide(guideId: string): Promise<GuideTripSummary[]> {
    const client = requireSupabase();
    const cleanGuideId = guideId.trim();
    if (!cleanGuideId) return [];

    const [
      { data: assignedRows, error: assignedError },
      { data: leadRows, error: leadError },
      publicGuides,
    ] = await Promise.all([
      client
        .from('trip_guides')
        .select('trip_id, is_lead_guide')
        .eq('guide_id', cleanGuideId),
      client
        .from('trips')
        .select('id')
        .eq('guide_id', cleanGuideId)
        .eq('publication_status', 'published'),
      guideService.listPublicVerifiedGuides().catch(() => [] as PublicGuideRecord[]),
    ]);

    if (assignedError) {
      throw mapTripDbError(assignedError, 'Gagal memuat penugasan trip pemandu.');
    }
    if (leadError) {
      throw mapTripDbError(leadError, 'Gagal memuat trip utama pemandu.');
    }

    const roleByTripId = new Map<string, 'lead' | 'assistant'>();
    for (const row of (assignedRows ?? []) as Array<Record<string, unknown>>) {
      const tId = String(row.trip_id ?? '').trim();
      if (!tId) continue;
      roleByTripId.set(tId, row.is_lead_guide ? 'lead' : 'assistant');
    }
    for (const row of (leadRows ?? []) as Array<Record<string, unknown>>) {
      const tId = String(row.id ?? '').trim();
      if (tId) {
        roleByTripId.set(tId, 'lead');
      }
    }

    const tripIds = Array.from(roleByTripId.keys());
    if (tripIds.length === 0) {
      return [];
    }

    const { data: tripRows, error: tripsError } = await client
      .from('trips')
      .select(TRIP_SELECT_COLUMNS)
      .in('id', tripIds)
      .eq('publication_status', 'published')
      .order('created_at', { ascending: false });

    if (tripsError) {
      throw mapTripDbError(tripsError, 'Gagal memuat katalog trip pemandu.');
    }

    const { trips, departuresByTripId } = await hydrateTrips(
      (tripRows ?? []) as Array<Record<string, unknown>>
    );
    const publicGuideMap = new Map(publicGuides.map((g) => [g.id, g]));

    const result: GuideTripSummary[] = [];
    for (const trip of trips) {
      if (!isTripPubliclyVisible(trip)) continue;

      const departures = departuresByTripId.get(trip.id) ?? [];
      const nextDeparture = pickNextBookableOrUpcomingDeparture(departures);
      const { leadGuide, guides } = buildOrderedPublicGuidesForTrip(
        trip,
        publicGuideMap
      );
      const assignedRole: 'lead' | 'assistant' =
        trip.guideId === cleanGuideId || roleByTripId.get(trip.id) === 'lead'
          ? 'lead'
          : 'assistant';

      result.push({
        trip,
        nextDeparture,
        leadGuide,
        guides,
        assignedRole,
      });
    }

    return result;
  },

  async getAdminTrips(
    adminGuides: AdminGuideRecord[] = []
  ): Promise<AdminTripSummary[]> {
    const client = requireSupabase();

    const { data, error } = await client
      .from('trips')
      .select(TRIP_SELECT_COLUMNS)
      .order('updated_at', { ascending: false });

    if (error) {
      throw mapTripDbError(error, 'Gagal memuat daftar trip admin dari Supabase.');
    }

    const { trips, departuresByTripId } = await hydrateTrips(
      (Array.isArray(data) ? data : []) as Array<Record<string, unknown>>
    );

    const guideNameById = new Map(
      adminGuides.map((guide) => [guide.userId, guide.fullName])
    );

    return trips.map((trip) => {
      const departures = departuresByTripId.get(trip.id) ?? [];
      const activeDepartures = departures.filter(
        (d) => d.status !== 'cancelled' && d.status !== 'closed'
      );

      const startingPrice =
        activeDepartures.length > 0
          ? Math.min(...activeDepartures.map((d) => d.pricePerPerson))
          : departures.length > 0
            ? Math.min(...departures.map((d) => d.pricePerPerson))
            : null;

      const nearestDeparture =
        pickNextBookableOrUpcomingDeparture(departures) ?? departures[0] ?? null;

      const orderedGuideIds = Array.from(
        new Set(
          [
            trip.guideId,
            ...trip.guideAssignments
              .filter((a) => a.guideId !== trip.guideId)
              .map((a) => a.guideId),
          ].filter(Boolean)
        )
      );

      const guideNames = orderedGuideIds.map(
        (gId) => guideNameById.get(gId) ?? `Guide (${gId.slice(0, 8)})`
      );
      const leadGuideName = trip.guideId
        ? guideNameById.get(trip.guideId) ?? `Guide (${trip.guideId.slice(0, 8)})`
        : 'Belum Ditugaskan';

      return {
        trip,
        destinationName: trip.mountainName,
        routeName: trip.route?.name ?? 'Rute belum ditetapkan',
        leadGuideName,
        guideNames,
        guideCount: orderedGuideIds.length,
        startingPrice,
        nearestDeparture,
        departuresCount: departures.length,
        hasDepartures: departures.length > 0,
      };
    });
  },

  async uploadTripImage(
    file: File,
    tripSlugHint = 'trip'
  ): Promise<{ storagePath: string; publicUrl: string }> {
    const client = requireSupabase();
    if (!file) {
      throw new TripServiceError('Pilih file gambar terlebih dahulu.', 'validation_error');
    }

    const parts = file.name.toLowerCase().trim().split('.');
    const ext = parts.length > 1 ? parts[parts.length - 1] : '';
    const mime = file.type.toLowerCase();

    if (
      !ALLOWED_TRIP_IMAGE_EXT.has(ext) ||
      (mime && !ALLOWED_TRIP_IMAGE_MIME.has(mime))
    ) {
      throw new TripServiceError(
        'Format foto trip harus berupa JPG, JPEG, PNG, atau WEBP.',
        'invalid_file_type'
      );
    }

    if (file.size <= 0 || file.size > MAX_TRIP_IMAGE_BYTES) {
      throw new TripServiceError(
        'Ukuran foto trip maksimal 5 MB.',
        'file_too_large'
      );
    }

    const safePrefix =
      tripSlugHint
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 40) || 'trip';
    const uniqueToken =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().slice(0, 8)
        : Math.random().toString(36).slice(2, 10);
    const safeName = sanitizeFileName(file.name, ext || 'jpg');
    const storagePath = `trips/${safePrefix}/${Date.now()}-${uniqueToken}-${safeName}`;

    const { error: uploadError } = await client.storage
      .from(TRIP_IMAGES_BUCKET)
      .upload(storagePath, file, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type || undefined,
      });

    if (uploadError) {
      throw new TripServiceError(
        uploadError.message || 'Gagal mengunggah gambar ke bucket trip-images.',
        'storage_upload_failed'
      );
    }

    return {
      storagePath,
      publicUrl: resolveTripMediaUrl(storagePath),
    };
  },

  async removeTripStorageFiles(storagePaths: string[]): Promise<void> {
    if (!isSupabaseConfigured || !supabase) return;
    const bucketPaths = Array.from(
      new Set(storagePaths.map((p) => p.trim()).filter(isBucketStoragePath))
    );
    if (bucketPaths.length === 0) return;
    await supabase.storage
      .from(TRIP_IMAGES_BUCKET)
      .remove(bucketPaths)
      .catch(() => undefined);
  },

  async saveTrip(
    input: TripSaveInput,
    editingTripId?: string,
    removedOldStoragePaths: string[] = []
  ): Promise<Trip> {
    const client = requireSupabase();
    const validated = validateTripSaveInput(input);

    const cleanEditingId = editingTripId?.trim() || null;

    const { data: savedTripId, error } = await client.rpc('admin_save_trip', {
      p_trip_id: cleanEditingId,
      p_route_id: validated.cleanRouteId,
      p_lead_guide_id: validated.cleanLeadGuideId,
      p_guide_ids: validated.distinctGuideIds,
      p_title: validated.cleanTitle,
      p_slug: validated.cleanSlug,
      p_description: parseNullableText(input.description),
      p_trip_type: input.tripType,
      p_publication_status: input.publicationStatus,
      p_meeting_point: parseNullableText(input.meetingPoint),
      p_meeting_instructions: parseNullableText(input.meetingInstructions),
      p_inclusions: input.inclusions.map((s) => s.trim()).filter(Boolean),
      p_exclusions: input.exclusions.map((s) => s.trim()).filter(Boolean),
      p_requirements: input.requirements.map((s) => s.trim()).filter(Boolean),
      p_cancellation_policy: parseNullableText(input.cancellationPolicy),
      p_itineraries: validated.normalizedItineraries,
      p_media: validated.normalizedMedia,
    });

    if (error || !savedTripId) {
      throw mapTripDbError(
        error ?? { message: 'Gagal menyimpan data trip.' },
        'Gagal menyimpan data trip.'
      );
    }

    if (removedOldStoragePaths.length > 0) {
      await this.removeTripStorageFiles(removedOldStoragePaths);
    }

    const { data: fetchedRow, error: fetchError } = await client
      .from('trips')
      .select(TRIP_SELECT_COLUMNS)
      .eq('id', String(savedTripId))
      .single();

    if (fetchError || !fetchedRow) {
      throw mapTripDbError(
        fetchError ?? { message: 'Trip tersimpan tetapi gagal memuat ulang detailnya.' },
        'Trip tersimpan tetapi gagal memuat ulang detailnya.'
      );
    }

    const { trips } = await hydrateTrips([fetchedRow as Record<string, unknown>]);
    if (!trips[0]) {
      throw new TripServiceError('Data trip tidak ditemukan setelah disimpan.');
    }
    return trips[0];
  },

  async createTrip(input: TripSaveInput): Promise<Trip> {
    return this.saveTrip(input);
  },

  async updateTrip(
    id: string,
    input: TripSaveInput,
    removedOldStoragePaths: string[] = []
  ): Promise<Trip> {
    const cleanId = id.trim();
    if (!cleanId) {
      throw new TripServiceError('ID trip tidak valid.', 'validation_error');
    }
    return this.saveTrip(input, cleanId, removedOldStoragePaths);
  },

  async moderateTripPublication(
    id: string,
    status: TripPublicationStatus
  ): Promise<void> {
    const client = requireSupabase();
    const cleanId = id.trim();
    if (!cleanId) {
      throw new TripServiceError('ID trip tidak valid.', 'validation_error');
    }
    if (!VALID_PUBLICATION_STATUSES.has(status)) {
      throw new TripServiceError('Status publikasi tidak valid.', 'validation_error');
    }

    const { data, error } = await client
      .from('trips')
      .update({ publication_status: status })
      .eq('id', cleanId)
      .select('id')
      .single();

    if (error || !data) {
      throw mapTripDbError(
        error ?? { message: 'Trip tidak ditemukan atau gagal diperbarui.' },
        'Gagal memperbarui status publikasi trip.'
      );
    }
  },

  async deleteTrip(id: string): Promise<void> {
    const client = requireSupabase();
    const cleanId = id.trim();
    if (!cleanId) {
      throw new TripServiceError('ID trip tidak valid.', 'validation_error');
    }

    const { data: existingDepartures, error: depCheckError } = await client
      .from('trip_departures')
      .select('id')
      .eq('trip_id', cleanId)
      .limit(1);

    if (depCheckError) {
      throw mapTripDbError(
        depCheckError,
        'Gagal memeriksa jadwal keberangkatan trip sebelum menghapus.'
      );
    }

    if (existingDepartures && existingDepartures.length > 0) {
      throw new TripServiceError(
        'Trip ini sudah memiliki jadwal keberangkatan sehingga tidak dapat dihapus. Ubah status publikasi menjadi Suspended untuk menonaktifkannya.',
        'foreign_key_violation'
      );
    }

    const { data: mediaRows } = await client
      .from('trip_media')
      .select('storage_path')
      .eq('trip_id', cleanId);

    const mediaPathsToCleanup = ((mediaRows ?? []) as Array<Record<string, unknown>>)
      .map((row) => String(row.storage_path ?? '').trim())
      .filter(isBucketStoragePath);

    const { data, error } = await client
      .from('trips')
      .delete()
      .eq('id', cleanId)
      .select('id');

    if (error) {
      throw mapTripDbError(error, 'Gagal menghapus trip.');
    }

    if (!data || data.length === 0) {
      throw new TripServiceError(
        'Trip tidak ditemukan atau Anda tidak memiliki izin untuk menghapusnya.',
        'not_found_or_denied'
      );
    }

    if (mediaPathsToCleanup.length > 0) {
      await this.removeTripStorageFiles(mediaPathsToCleanup);
    }
  },

  // Read-only trip_departures in Sprint 2
  async getTripDepartures(tripId: string): Promise<TripDeparture[]> {
    const client = requireSupabase();
    const cleanTripId = tripId.trim();
    if (!cleanTripId) return [];

    const { data, error } = await client
      .from('trip_departures')
      .select(TRIP_DEPARTURE_SELECT_COLUMNS)
      .eq('trip_id', cleanTripId)
      .order('start_date', { ascending: true });

    if (error) {
      throw mapTripDbError(error, 'Gagal memuat daftar jadwal keberangkatan.');
    }

    if (!Array.isArray(data)) return [];
    return data.map((row) =>
      normalizeTripDepartureRow((row ?? {}) as Record<string, unknown>)
    );
  },

  // Preview-only methods retained strictly for unmigrated Customer Dashboard preview bookings
  async getCustomerPreviewProfile(): Promise<UserProfile> {
    return PREVIEW_USER_PROFILE;
  },

  async getCustomerPreviewBookings(): Promise<DashboardPreviewBooking[]> {
    const trips = previewStore.getTrips();
    const departures = previewStore.getDepartures();

    return previewStore.getBookings().map((booking) => {
      const departure = departures.find((d) => d.id === booking.tripDepartureId);
      const trip = departure
        ? trips.find((t) => t.id === departure.tripId)
        : undefined;
      const guide = trip
        ? PREVIEW_GUIDES.find((g) => g.id === trip.guideId)
        : undefined;

      return {
        id: booking.id,
        tripDepartureId: booking.tripDepartureId,
        tripTitle: trip?.title ?? 'Jadwal Tidak Ditemukan',
        departureDate: departure
          ? formatDateRangeID(departure.startDate, departure.endDate)
          : '-',
        participants: booking.participants,
        statusLabel: booking.statusLabel,
        meetingPoint: trip?.meetingPoint ?? '-',
        guideName: guide?.name ?? trip?.guideName ?? 'Pemandu Terverifikasi',
      };
    });
  },
};
