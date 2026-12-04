import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { Route, RouteDifficulty } from '../types';

export class RouteServiceError extends Error {
  readonly code?: string;

  constructor(message: string, code?: string) {
    super(message);
    this.name = 'RouteServiceError';
    this.code = code;
  }
}

export interface RouteInput {
  destinationId: string;
  name: string;
  trailhead?: string | null;
  summit?: string | null;
  distanceKm?: number | null;
  elevationGainM?: number | null;
  estimatedDurationHours?: number | null;
  difficulty?: RouteDifficulty | null;
  gpxStoragePath?: string | null;
  description?: string | null;
  isActive: boolean;
}

export const ROUTE_DIFFICULTY_OPTIONS: Array<{
  value: RouteDifficulty;
  label: string;
}> = [
  { value: 'easy', label: 'Mudah (Easy)' },
  { value: 'moderate', label: 'Menengah (Moderate)' },
  { value: 'hard', label: 'Sulit (Hard)' },
  { value: 'very_hard', label: 'Sangat Sulit (Very Hard)' },
];

export const ROUTE_DIFFICULTY_LABELS: Record<RouteDifficulty, string> = {
  easy: 'Mudah',
  moderate: 'Menengah',
  hard: 'Sulit',
  very_hard: 'Sangat Sulit',
};

const VALID_ROUTE_DIFFICULTIES = new Set<RouteDifficulty>([
  'easy',
  'moderate',
  'hard',
  'very_hard',
]);

const ROUTE_SELECT_COLUMNS =
  'id, destination_id, name, trailhead, summit, distance_km, elevation_gain_m, estimated_duration_hours, difficulty, gpx_storage_path, description, is_active';

export function formatRouteDifficulty(
  difficulty: RouteDifficulty | null | undefined
): string {
  if (!difficulty) return 'Belum ditentukan';
  return ROUTE_DIFFICULTY_LABELS[difficulty] ?? 'Belum ditentukan';
}

export function summarizeRouteDifficulties(
  routes: Route[] | undefined,
  options: { activeOnly?: boolean } = { activeOnly: true }
): string {
  if (!routes || routes.length === 0) {
    return 'Belum ada rute';
  }
  const scoped = options.activeOnly ? routes.filter((r) => r.isActive) : routes;
  if (scoped.length === 0) {
    return 'Belum ada rute aktif';
  }

  const uniqueLabels: string[] = [];
  const seen = new Set<RouteDifficulty>();
  for (const route of scoped) {
    if (route.difficulty && !seen.has(route.difficulty)) {
      seen.add(route.difficulty);
      uniqueLabels.push(ROUTE_DIFFICULTY_LABELS[route.difficulty]);
    }
  }

  return uniqueLabels.length > 0 ? uniqueLabels.join(', ') : 'Belum ditentukan';
}

export function extractRouteTrailheads(
  routes: Route[] | undefined,
  options: { activeOnly?: boolean } = { activeOnly: true }
): string[] {
  if (!routes || routes.length === 0) return [];
  const scoped = options.activeOnly ? routes.filter((r) => r.isActive) : routes;
  const unique: string[] = [];
  const seen = new Set<string>();

  for (const route of scoped) {
    const th = route.trailhead?.trim();
    if (th && !seen.has(th.toLowerCase())) {
      seen.add(th.toLowerCase());
      unique.push(th);
    }
  }
  return unique;
}

function requireSupabase() {
  if (!isSupabaseConfigured || !supabase) {
    throw new RouteServiceError(
      'Konfigurasi Supabase belum tersedia. Periksa file environment aplikasi.',
      'supabase_not_configured'
    );
  }
  return supabase;
}

function parseNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || String(value).trim() === '') {
    return null;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function parseNullableText(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  return trimmed ? trimmed : null;
}

function normalizeDifficulty(value: unknown): RouteDifficulty | null {
  if (value === null || value === undefined) return null;
  const clean = String(value).trim().toLowerCase() as RouteDifficulty;
  return VALID_ROUTE_DIFFICULTIES.has(clean) ? clean : null;
}

export function normalizeRouteRow(row: Record<string, unknown>): Route {
  return {
    id: String(row.id ?? ''),
    destinationId: String(row.destination_id ?? ''),
    name: String(row.name ?? '').trim(),
    trailhead: parseNullableText(row.trailhead),
    summit: parseNullableText(row.summit),
    distanceKm: parseNullableNumber(row.distance_km),
    elevationGainM: parseNullableNumber(row.elevation_gain_m),
    estimatedDurationHours: parseNullableNumber(row.estimated_duration_hours),
    difficulty: normalizeDifficulty(row.difficulty),
    gpxStoragePath: parseNullableText(row.gpx_storage_path),
    description: parseNullableText(row.description),
    isActive: row.is_active !== false,
  };
}

function mapRouteDbError(
  error: { message: string; code?: string },
  fallbackMessage: string
): RouteServiceError {
  const lower = error.message.toLowerCase();

  if (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed') ||
    lower.includes('load failed') ||
    lower.includes('fetcherror')
  ) {
    return new RouteServiceError(
      'Gagal terhubung ke server Supabase. Periksa koneksi internet Anda lalu coba lagi.',
      'network_error'
    );
  }

  if (
    error.code === '42501' ||
    lower.includes('permission') ||
    lower.includes('row-level security') ||
    lower.includes('not authorized')
  ) {
    return new RouteServiceError(
      'Akses ditolak. Hanya Admin atau Owner aktif yang dapat mengelola data rute.',
      error.code
    );
  }

  if (error.code === '23503') {
    if (lower.includes('trips') || lower.includes('delete')) {
      return new RouteServiceError(
        'Rute ini masih digunakan oleh paket trip sehingga tidak dapat dihapus. Nonaktifkan rute terlebih dahulu.',
        'foreign_key_violation'
      );
    }
    return new RouteServiceError(
      'Destinasi tujuan rute tidak ditemukan di database.',
      'foreign_key_violation'
    );
  }

  if (error.code === '23514' || lower.includes('check')) {
    return new RouteServiceError(
      'Nilai tingkat kesulitan atau angka jarak/elevasi rute tidak memenuhi batasan database.',
      'check_violation'
    );
  }

  if (error.code === '23505') {
    return new RouteServiceError(
      'Data rute dengan identitas yang sama sudah terdaftar.',
      'duplicate_entry'
    );
  }

  return new RouteServiceError(error.message || fallbackMessage, error.code);
}

function validateRouteFields(
  input: Partial<RouteInput>,
  options: { requireName: boolean; requireDestinationId: boolean }
): void {
  if (options.requireDestinationId) {
    if (!input.destinationId || !input.destinationId.trim()) {
      throw new RouteServiceError('Destinasi induk rute wajib dipilih.', 'validation_error');
    }
  }

  if (options.requireName || input.name !== undefined) {
    const cleanName = input.name?.trim() ?? '';
    if (cleanName.length < 2) {
      throw new RouteServiceError('Nama rute minimal 2 karakter.', 'validation_error');
    }
  }

  if (input.difficulty !== undefined && input.difficulty !== null) {
    if (!VALID_ROUTE_DIFFICULTIES.has(input.difficulty)) {
      throw new RouteServiceError(
        'Tingkat kesulitan rute hanya boleh easy, moderate, hard, atau very_hard.',
        'validation_error'
      );
    }
  }

  if (input.distanceKm !== undefined && input.distanceKm !== null) {
    if (!Number.isFinite(input.distanceKm) || input.distanceKm < 0) {
      throw new RouteServiceError(
        'Jarak rute (km) harus bernilai 0 atau lebih.',
        'validation_error'
      );
    }
  }

  if (input.elevationGainM !== undefined && input.elevationGainM !== null) {
    if (
      !Number.isFinite(input.elevationGainM) ||
      !Number.isInteger(input.elevationGainM) ||
      input.elevationGainM < 0
    ) {
      throw new RouteServiceError(
        'Elevation gain (meter) harus berupa bilangan bulat 0 atau lebih.',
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
      throw new RouteServiceError(
        'Estimasi durasi (jam) harus bernilai 0 atau lebih.',
        'validation_error'
      );
    }
  }
}

export const routeService = {
  async getRoutesByDestination(
    destinationId: string,
    options: { activeOnly?: boolean } = { activeOnly: true }
  ): Promise<Route[]> {
    const client = requireSupabase();
    const cleanDestId = destinationId.trim();
    if (!cleanDestId) {
      return [];
    }

    let query = client
      .from('routes')
      .select(ROUTE_SELECT_COLUMNS)
      .eq('destination_id', cleanDestId)
      .order('name', { ascending: true });

    if (options.activeOnly) {
      query = query.eq('is_active', true);
    }

    const { data, error } = await query;
    if (error) {
      throw mapRouteDbError(error, 'Gagal memuat daftar rute dari server.');
    }

    if (!Array.isArray(data)) {
      return [];
    }

    return data.map((row) => normalizeRouteRow((row ?? {}) as Record<string, unknown>));
  },

  async getRoutesByDestinationIds(
    destinationIds: string[],
    options: { activeOnly?: boolean } = { activeOnly: true }
  ): Promise<Route[]> {
    const client = requireSupabase();
    const cleanIds = Array.from(
      new Set(destinationIds.map((id) => id.trim()).filter(Boolean))
    );
    if (cleanIds.length === 0) {
      return [];
    }

    let query = client
      .from('routes')
      .select(ROUTE_SELECT_COLUMNS)
      .in('destination_id', cleanIds)
      .order('name', { ascending: true });

    if (options.activeOnly) {
      query = query.eq('is_active', true);
    }

    const { data, error } = await query;
    if (error) {
      throw mapRouteDbError(error, 'Gagal memuat data rute destinasi.');
    }

    if (!Array.isArray(data)) {
      return [];
    }

    return data.map((row) => normalizeRouteRow((row ?? {}) as Record<string, unknown>));
  },

  async createRoute(input: RouteInput): Promise<Route> {
    const client = requireSupabase();
    validateRouteFields(input, { requireName: true, requireDestinationId: true });

    const payload = {
      destination_id: input.destinationId.trim(),
      name: input.name.trim(),
      trailhead: parseNullableText(input.trailhead),
      summit: parseNullableText(input.summit),
      distance_km: input.distanceKm ?? null,
      elevation_gain_m: input.elevationGainM ?? null,
      estimated_duration_hours: input.estimatedDurationHours ?? null,
      difficulty: input.difficulty ?? null,
      gpx_storage_path: parseNullableText(input.gpxStoragePath),
      description: parseNullableText(input.description),
      is_active: input.isActive,
    };

    const { data, error } = await client
      .from('routes')
      .insert(payload)
      .select(ROUTE_SELECT_COLUMNS)
      .single();

    if (error || !data) {
      throw mapRouteDbError(
        error ?? { message: 'Gagal membuat rute baru.' },
        'Gagal membuat rute baru.'
      );
    }

    return normalizeRouteRow(data as Record<string, unknown>);
  },

  async updateRoute(
    id: string,
    input: Partial<Omit<RouteInput, 'destinationId'>>
  ): Promise<Route> {
    const client = requireSupabase();
    const cleanId = id.trim();
    if (!cleanId) {
      throw new RouteServiceError('ID rute tidak valid.', 'validation_error');
    }

    validateRouteFields(input, { requireName: false, requireDestinationId: false });

    const payload: Record<string, unknown> = {};
    if (input.name !== undefined) payload.name = input.name.trim();
    if (input.trailhead !== undefined) payload.trailhead = parseNullableText(input.trailhead);
    if (input.summit !== undefined) payload.summit = parseNullableText(input.summit);
    if (input.distanceKm !== undefined) payload.distance_km = input.distanceKm ?? null;
    if (input.elevationGainM !== undefined) {
      payload.elevation_gain_m = input.elevationGainM ?? null;
    }
    if (input.estimatedDurationHours !== undefined) {
      payload.estimated_duration_hours = input.estimatedDurationHours ?? null;
    }
    if (input.difficulty !== undefined) payload.difficulty = input.difficulty ?? null;
    if (input.gpxStoragePath !== undefined) {
      payload.gpx_storage_path = parseNullableText(input.gpxStoragePath);
    }
    if (input.description !== undefined) {
      payload.description = parseNullableText(input.description);
    }
    if (input.isActive !== undefined) payload.is_active = input.isActive;

    const { data, error } = await client
      .from('routes')
      .update(payload)
      .eq('id', cleanId)
      .select(ROUTE_SELECT_COLUMNS)
      .single();

    if (error || !data) {
      throw mapRouteDbError(
        error ?? { message: 'Rute tidak ditemukan atau gagal diperbarui.' },
        'Gagal memperbarui rute.'
      );
    }

    return normalizeRouteRow(data as Record<string, unknown>);
  },

  async toggleRouteStatus(id: string, isActive: boolean): Promise<Route> {
    return this.updateRoute(id, { isActive });
  },

  async deleteRoute(id: string): Promise<void> {
    const client = requireSupabase();
    const cleanId = id.trim();
    if (!cleanId) {
      throw new RouteServiceError('ID rute tidak valid.', 'validation_error');
    }

    const { data, error } = await client
      .from('routes')
      .delete()
      .eq('id', cleanId)
      .select('id');

    if (error) {
      throw mapRouteDbError(error, 'Gagal menghapus rute.');
    }

    if (!data || data.length === 0) {
      throw new RouteServiceError(
        'Rute tidak ditemukan atau Anda tidak memiliki izin untuk menghapusnya.',
        'not_found_or_denied'
      );
    }
  },
};
