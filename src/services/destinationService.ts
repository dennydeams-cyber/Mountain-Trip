import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { Destination, Route, RouteDifficulty } from '../types';
import { routeService } from './routeService';

export class DestinationServiceError extends Error {
  readonly code?: string;

  constructor(message: string, code?: string) {
    super(message);
    this.name = 'DestinationServiceError';
    this.code = code;
  }
}

export interface DestinationInput {
  name: string;
  slug: string;
  province?: string | null;
  region?: string | null;
  description?: string | null;
  elevationM?: number | null;
  hikingDistanceKm?: number | null;
  estimatedDurationHours?: number | null;
  trailInfo?: string | null;
  facilities?: string[];
  waterSources?: string[];
  safetyNotes?: string | null;
  imageUrl?: string | null;
  isActive: boolean;
}

const DESTINATION_SELECT_COLUMNS =
  'id, name, slug, province, region, description, elevation_m, hiking_distance_km, estimated_duration_hours, trail_info, facilities, water_sources, safety_notes, image_url, is_active, created_by, created_at, updated_at';

function requireSupabase() {
  if (!isSupabaseConfigured || !supabase) {
    throw new DestinationServiceError(
      'Konfigurasi Supabase belum tersedia. Periksa file environment aplikasi.',
      'supabase_not_configured'
    );
  }
  return supabase;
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
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseTextArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => String(item ?? '').trim())
    .filter(Boolean);
}

function normalizeDestinationRow(
  row: Record<string, unknown>,
  routes: Route[] = [],
  activeTripsCount = 0
): Destination {
  return {
    id: String(row.id ?? ''),
    name: String(row.name ?? '').trim(),
    slug: String(row.slug ?? '').trim(),
    province: parseNullableText(row.province),
    region: parseNullableText(row.region),
    description: parseNullableText(row.description),
    elevationM: parseNullableNumber(row.elevation_m),
    hikingDistanceKm: parseNullableNumber(row.hiking_distance_km),
    estimatedDurationHours: parseNullableNumber(row.estimated_duration_hours),
    trailInfo: parseNullableText(row.trail_info),
    facilities: parseTextArray(row.facilities),
    waterSources: parseTextArray(row.water_sources),
    safetyNotes: parseNullableText(row.safety_notes),
    imageUrl: parseNullableText(row.image_url),
    isActive: row.is_active !== false,
    createdBy: parseNullableText(row.created_by),
    createdAt: String(row.created_at ?? ''),
    updatedAt: String(row.updated_at ?? ''),
    activeTripsCount,
    routes,
  };
}

function mapDestinationDbError(
  error: { message: string; code?: string },
  fallbackMessage: string
): DestinationServiceError {
  const lower = error.message.toLowerCase();

  if (error.code === '23505' || lower.includes('duplicate key') || lower.includes('slug')) {
    return new DestinationServiceError(
      'Slug destinasi sudah digunakan. Gunakan slug lain yang unik.',
      'duplicate_slug'
    );
  }

  if (error.code === '23503') {
    return new DestinationServiceError(
      'Destinasi ini masih memiliki rute pendakian terkait sehingga tidak dapat dihapus. Hapus rute terkait terlebih dahulu atau nonaktifkan destinasi.',
      'foreign_key_violation'
    );
  }

  if (error.code === '23514' || lower.includes('check')) {
    return new DestinationServiceError(
      'Nilai ketinggian gunung (elevation_m) tidak valid. Minimal 0 mdpl.',
      'check_violation'
    );
  }

  if (
    error.code === '42501' ||
    lower.includes('permission') ||
    lower.includes('row-level security') ||
    lower.includes('not authorized')
  ) {
    return new DestinationServiceError(
      'Akses ditolak. Anda tidak memiliki izin untuk mengelola destinasi.',
      error.code
    );
  }

  if (error.code === 'PGRST116') {
    return new DestinationServiceError('Destinasi tidak ditemukan.', 'not_found');
  }

  return new DestinationServiceError(error.message || fallbackMessage, error.code);
}

function validateDestinationFields(
  input: Partial<DestinationInput>,
  options: { requireNameAndSlug: boolean }
): void {
  if (options.requireNameAndSlug || input.name !== undefined) {
    const cleanName = input.name?.trim() ?? '';
    if (cleanName.length < 3) {
      throw new DestinationServiceError(
        'Nama destinasi minimal 3 karakter.',
        'validation_error'
      );
    }
  }

  if (options.requireNameAndSlug || input.slug !== undefined) {
    const cleanSlug = input.slug?.trim().toLowerCase() ?? '';
    if (!cleanSlug) {
      throw new DestinationServiceError(
        'Slug destinasi wajib diisi.',
        'validation_error'
      );
    }
  }

  if (input.elevationM !== undefined && input.elevationM !== null) {
    if (
      !Number.isFinite(input.elevationM) ||
      !Number.isInteger(input.elevationM) ||
      input.elevationM < 0
    ) {
      throw new DestinationServiceError(
        'Ketinggian gunung (mdpl) harus berupa bilangan bulat 0 atau lebih.',
        'validation_error'
      );
    }
  }

  if (input.hikingDistanceKm !== undefined && input.hikingDistanceKm !== null) {
    if (!Number.isFinite(input.hikingDistanceKm) || input.hikingDistanceKm < 0) {
      throw new DestinationServiceError(
        'Jarak pendakian (km) harus bernilai 0 atau lebih.',
        'validation_error'
      );
    }
  }

  if (
    input.estimatedDurationHours !== undefined &&
    input.estimatedDurationHours !== null
  ) {
    if (
      !Number.isFinite(input.estimatedDurationHours) ||
      input.estimatedDurationHours < 0
    ) {
      throw new DestinationServiceError(
        'Estimasi durasi (jam) harus bernilai 0 atau lebih.',
        'validation_error'
      );
    }
  }
}

async function fetchPublishedTripsCountByDestination(
  routes: Route[]
): Promise<Map<string, number>> {
  const countsByDestination = new Map<string, number>();
  if (routes.length === 0) {
    return countsByDestination;
  }

  const client = requireSupabase();
  const routeToDestination = new Map<string, string>();
  for (const route of routes) {
    routeToDestination.set(route.id, route.destinationId);
  }

  const routeIds = Array.from(routeToDestination.keys());
  const { data, error } = await client
    .from('trips')
    .select('route_id')
    .in('route_id', routeIds)
    .eq('publication_status', 'published');

  if (error) {
    // Jika RLS tabel trips belum dibuka untuk role saat ini pada tahap migrasi Destination,
    // kembalikan hitungan 0 agar daftar destinasi & rute tetap dapat ditampilkan.
    const lower = error.message.toLowerCase();
    if (
      error.code === '42501' ||
      lower.includes('permission') ||
      lower.includes('row-level security')
    ) {
      return countsByDestination;
    }
    throw new DestinationServiceError(
      error.message || 'Gagal menghitung trip aktif per destinasi.',
      error.code
    );
  }

  if (!Array.isArray(data)) {
    return countsByDestination;
  }

  for (const row of data) {
    const routeId = String((row as Record<string, unknown>).route_id ?? '');
    const destinationId = routeToDestination.get(routeId);
    if (destinationId) {
      countsByDestination.set(
        destinationId,
        (countsByDestination.get(destinationId) ?? 0) + 1
      );
    }
  }

  return countsByDestination;
}

export const destinationService = {
  async getDestinations(
    difficulty: RouteDifficulty | 'Semua' = 'Semua',
    options: { activeOnly?: boolean } = { activeOnly: true }
  ): Promise<Destination[]> {
    const client = requireSupabase();
    const activeOnly = options.activeOnly ?? true;

    let query = client
      .from('destinations')
      .select(DESTINATION_SELECT_COLUMNS)
      .order('name', { ascending: true });

    if (activeOnly) {
      query = query.eq('is_active', true);
    }

    const { data, error } = await query;
    if (error) {
      throw mapDestinationDbError(error, 'Gagal memuat daftar destinasi dari server.');
    }

    if (!Array.isArray(data) || data.length === 0) {
      return [];
    }

    const destinationIds = data
      .map((row) => String((row as Record<string, unknown>).id ?? '').trim())
      .filter(Boolean);

    const routes = await routeService.getRoutesByDestinationIds(destinationIds, {
      activeOnly,
    });

    const routesByDestination = new Map<string, Route[]>();
    for (const route of routes) {
      const list = routesByDestination.get(route.destinationId) ?? [];
      list.push(route);
      routesByDestination.set(route.destinationId, list);
    }

    const tripCountsByDestination = await fetchPublishedTripsCountByDestination(routes);

    const mapped = data.map((row) => {
      const record = (row ?? {}) as Record<string, unknown>;
      const destId = String(record.id ?? '');
      const destRoutes = routesByDestination.get(destId) ?? [];
      const activeTripsCount = tripCountsByDestination.get(destId) ?? 0;
      return normalizeDestinationRow(record, destRoutes, activeTripsCount);
    });

    if (difficulty === 'Semua') {
      return mapped;
    }

    return mapped.filter((dest) =>
      (dest.routes ?? []).some((route) => route.difficulty === difficulty)
    );
  },

  async getDestinationBySlug(
    slug: string,
    options: { activeOnly?: boolean } = { activeOnly: true }
  ): Promise<Destination | null> {
    const client = requireSupabase();
    const cleanSlug = slug.trim().toLowerCase();
    if (!cleanSlug) return null;

    const activeOnly = options.activeOnly ?? true;
    let query = client
      .from('destinations')
      .select(DESTINATION_SELECT_COLUMNS)
      .eq('slug', cleanSlug);

    if (activeOnly) {
      query = query.eq('is_active', true);
    }

    const { data, error } = await query.maybeSingle();
    if (error) {
      throw mapDestinationDbError(error, 'Gagal memuat detail destinasi.');
    }

    if (!data) {
      return null;
    }

    const record = data as Record<string, unknown>;
    const destId = String(record.id ?? '');
    const routes = await routeService.getRoutesByDestination(destId, { activeOnly });
    const tripCounts = await fetchPublishedTripsCountByDestination(routes);

    return normalizeDestinationRow(record, routes, tripCounts.get(destId) ?? 0);
  },

  async createDestination(input: DestinationInput): Promise<Destination> {
    const client = requireSupabase();
    validateDestinationFields(input, { requireNameAndSlug: true });

    const { data: authData } = await client.auth.getUser();
    const createdBy = authData.user?.id ?? null;

    const payload = {
      name: input.name.trim(),
      slug: input.slug.trim().toLowerCase(),
      province: parseNullableText(input.province),
      region: parseNullableText(input.region),
      description: parseNullableText(input.description),
      elevation_m: input.elevationM ?? null,
      hiking_distance_km: input.hikingDistanceKm ?? null,
      estimated_duration_hours: input.estimatedDurationHours ?? null,
      trail_info: parseNullableText(input.trailInfo),
      facilities: parseTextArray(input.facilities ?? []),
      water_sources: parseTextArray(input.waterSources ?? []),
      safety_notes: parseNullableText(input.safetyNotes),
      image_url: parseNullableText(input.imageUrl),
      is_active: input.isActive,
      created_by: createdBy,
    };

    const { data, error } = await client
      .from('destinations')
      .insert(payload)
      .select(DESTINATION_SELECT_COLUMNS)
      .single();

    if (error || !data) {
      throw mapDestinationDbError(
        error ?? { message: 'Gagal menyimpan destinasi baru.' },
        'Gagal menyimpan destinasi baru.'
      );
    }

    return normalizeDestinationRow(data as Record<string, unknown>, [], 0);
  },

  async updateDestination(
    id: string,
    input: Partial<DestinationInput>
  ): Promise<Destination> {
    const client = requireSupabase();
    const cleanId = id.trim();
    if (!cleanId) {
      throw new DestinationServiceError('ID destinasi tidak valid.', 'validation_error');
    }

    validateDestinationFields(input, { requireNameAndSlug: false });

    const payload: Record<string, unknown> = {};
    if (input.name !== undefined) payload.name = input.name.trim();
    if (input.slug !== undefined) payload.slug = input.slug.trim().toLowerCase();
    if (input.province !== undefined) payload.province = parseNullableText(input.province);
    if (input.region !== undefined) payload.region = parseNullableText(input.region);
    if (input.description !== undefined) {
      payload.description = parseNullableText(input.description);
    }
    if (input.elevationM !== undefined) payload.elevation_m = input.elevationM ?? null;
    if (input.hikingDistanceKm !== undefined) {
      payload.hiking_distance_km = input.hikingDistanceKm ?? null;
    }
    if (input.estimatedDurationHours !== undefined) {
      payload.estimated_duration_hours = input.estimatedDurationHours ?? null;
    }
    if (input.trailInfo !== undefined) {
      payload.trail_info = parseNullableText(input.trailInfo);
    }
    if (input.facilities !== undefined) {
      payload.facilities = parseTextArray(input.facilities);
    }
    if (input.waterSources !== undefined) {
      payload.water_sources = parseTextArray(input.waterSources);
    }
    if (input.safetyNotes !== undefined) {
      payload.safety_notes = parseNullableText(input.safetyNotes);
    }
    if (input.imageUrl !== undefined) {
      payload.image_url = parseNullableText(input.imageUrl);
    }
    if (input.isActive !== undefined) {
      payload.is_active = input.isActive;
    }

    const { data, error } = await client
      .from('destinations')
      .update(payload)
      .eq('id', cleanId)
      .select(DESTINATION_SELECT_COLUMNS)
      .single();

    if (error || !data) {
      throw mapDestinationDbError(
        error ?? { message: 'Destinasi tidak ditemukan atau gagal diperbarui.' },
        'Gagal memperbarui data destinasi.'
      );
    }

    const routes = await routeService
      .getRoutesByDestination(cleanId, { activeOnly: false })
      .catch(() => [] as Route[]);
    const counts = await fetchPublishedTripsCountByDestination(routes).catch(
      () => new Map<string, number>()
    );

    return normalizeDestinationRow(
      data as Record<string, unknown>,
      routes,
      counts.get(cleanId) ?? 0
    );
  },

  async toggleDestinationStatus(id: string, isActive: boolean): Promise<Destination> {
    return this.updateDestination(id, { isActive });
  },

  async deleteDestination(id: string): Promise<void> {
    const client = requireSupabase();
    const cleanId = id.trim();
    if (!cleanId) {
      throw new DestinationServiceError('ID destinasi tidak valid.', 'validation_error');
    }

    const { data, error } = await client
      .from('destinations')
      .delete()
      .eq('id', cleanId)
      .select('id');

    if (error) {
      throw mapDestinationDbError(error, 'Gagal menghapus destinasi.');
    }

    if (!data || data.length === 0) {
      throw new DestinationServiceError(
        'Destinasi tidak ditemukan atau Anda tidak memiliki izin untuk menghapusnya.',
        'not_found_or_denied'
      );
    }
  },
};
