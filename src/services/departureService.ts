import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { DepartureStatus, TripDeparture } from '../types';

export class DepartureServiceError extends Error {
  readonly code?: string;

  constructor(message: string, code?: string) {
    super(message);
    this.name = 'DepartureServiceError';
    this.code = code;
  }
}

export type DepartureRpcOperation = 'create' | 'update' | 'delete';

export interface DepartureSaveInput {
  tripId: string;
  startDate: string;
  endDate: string;
  pricePerPerson: number;
  maxParticipants: number;
  bookingDeadline: string | null;
  status: DepartureStatus;
}

export interface DepartureMutationResult {
  operation: DepartureRpcOperation;
  departureId: string;
  tripId: string;
  activeParticipants: number;
}

export const DEPARTURE_STATUS_OPTIONS: Array<{
  value: DepartureStatus;
  label: string;
}> = [
  { value: 'scheduled', label: 'Terjadwal (Scheduled)' },
  { value: 'cancelled', label: 'Dibatalkan (Cancelled)' },
  { value: 'completed', label: 'Selesai (Completed)' },
];

export const DEPARTURE_STATUS_LABELS: Record<DepartureStatus, string> = {
  scheduled: 'Terjadwal',
  cancelled: 'Dibatalkan',
  completed: 'Selesai',
};

const VALID_DEPARTURE_STATUSES = new Set<DepartureStatus>([
  'scheduled',
  'cancelled',
  'completed',
]);

const TRIP_DEPARTURE_SELECT_COLUMNS =
  'id, trip_id, start_date, end_date, price_per_person, max_participants, booking_deadline, status, created_at, updated_at';

function requireSupabase() {
  if (!isSupabaseConfigured || !supabase) {
    throw new DepartureServiceError(
      'Konfigurasi Supabase belum tersedia. Periksa file environment aplikasi.',
      'supabase_not_configured'
    );
  }
  return supabase;
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function parseNullableTimestamp(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  return trimmed ? trimmed : null;
}

export function isBookingDeadlinePassed(
  bookingDeadline: string | null | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!bookingDeadline) return false;
  const trimmed = bookingDeadline.trim();
  if (!trimmed) return false;

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const endOfDayMs = Date.parse(`${trimmed}T23:59:59.999+07:00`);
    return Number.isFinite(endOfDayMs) && nowMs > endOfDayMs;
  }

  const deadlineMs = Date.parse(trimmed);
  if (!Number.isFinite(deadlineMs)) return false;
  return nowMs > deadlineMs;
}

const JAKARTA_TIMEZONE = 'Asia/Jakarta';

const JAKARTA_PARTS_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  timeZone: JAKARTA_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function getJakartaParts(date: Date): {
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
} {
  const parts = JAKARTA_PARTS_FORMATTER.formatToParts(date);
  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = part.value;
    }
  }
  return {
    year: map.year ?? '1970',
    month: map.month ?? '01',
    day: map.day ?? '01',
    hour: map.hour === '24' ? '00' : (map.hour ?? '00'),
    minute: map.minute ?? '00',
  };
}

export function getTodayJakartaISO(now: Date = new Date()): string {
  const { year, month, day } = getJakartaParts(now);
  return `${year}-${month}-${day}`;
}

export function localDateTimeInputToIso(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;

  const localMatch =
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/.exec(
      trimmed
    );

  if (localMatch) {
    const [, yStr, mStr, dStr, hhStr, mmStr, ssStr = '00'] = localMatch;
    const y = Number(yStr);
    const m = Number(mStr);
    const d = Number(dStr);
    const hh = Number(hhStr);
    const mm = Number(mmStr);
    const ss = Number(ssStr);

    const checkDate = new Date(Date.UTC(y, m - 1, d));
    const isValidCalendarDate =
      checkDate.getUTCFullYear() === y &&
      checkDate.getUTCMonth() === m - 1 &&
      checkDate.getUTCDate() === d;
    const isValidTime =
      hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59 && ss >= 0 && ss <= 59;

    if (!isValidCalendarDate || !isValidTime) {
      throw new DepartureServiceError(
        'Format batas waktu booking tidak valid.',
        'validation_error'
      );
    }

    const jakartaIso = `${yStr}-${mStr}-${dStr}T${hhStr}:${mmStr}:${ssStr}+07:00`;
    const parsed = new Date(jakartaIso);
    if (Number.isNaN(parsed.getTime())) {
      throw new DepartureServiceError(
        'Format batas waktu booking tidak valid.',
        'validation_error'
      );
    }
    return parsed.toISOString();
  }

  if (/(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed)) {
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString();
    }
  }

  throw new DepartureServiceError(
    'Format batas waktu booking tidak valid.',
    'validation_error'
  );
}

export function timestampToLocalDateTimeInput(
  value: string | null | undefined
): string {
  if (!value) return '';
  const trimmed = value.trim();
  if (!trimmed) return '';

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return `${trimmed}T23:59`;
  }

  const dt = new Date(trimmed);
  if (Number.isNaN(dt.getTime())) return '';

  const { year, month, day, hour, minute } = getJakartaParts(dt);
  return `${year}-${month}-${day}T${hour}:${minute}`;
}

export function normalizeDepartureStatus(value: unknown): DepartureStatus {
  const clean = String(value ?? 'cancelled')
    .trim()
    .toLowerCase() as DepartureStatus;
  return VALID_DEPARTURE_STATUSES.has(clean) ? clean : 'cancelled';
}

export function normalizeTripDepartureRow(
  row: Record<string, unknown>
): TripDeparture {
  return {
    id: String(row.id ?? ''),
    tripId: String(row.trip_id ?? ''),
    startDate: String(row.start_date ?? ''),
    endDate: String(row.end_date ?? ''),
    pricePerPerson: Number(row.price_per_person ?? 0) || 0,
    maxParticipants: Math.max(1, Number(row.max_participants ?? 1) || 1),
    availableSlots: null,
    bookingDeadline: parseNullableTimestamp(row.booking_deadline),
    status: normalizeDepartureStatus(row.status),
    createdAt: row.created_at ? String(row.created_at) : undefined,
    updatedAt: row.updated_at ? String(row.updated_at) : undefined,
  };
}

export function mapDepartureDbError(
  error: { message?: string; code?: string; details?: string | null },
  fallbackMessage: string
): DepartureServiceError {
  const rawMessage = error.message ?? '';
  const lower = rawMessage.toLowerCase();

  if (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed') ||
    lower.includes('load failed') ||
    lower.includes('fetcherror')
  ) {
    return new DepartureServiceError(
      'Gagal terhubung ke server Supabase. Periksa koneksi internet Anda lalu coba lagi.',
      'network_error'
    );
  }

  if (error.code === '42883' || error.code === 'PGRST202') {
    return new DepartureServiceError(
      'Fungsi database admin_save_departure belum tersedia di Supabase. Jalankan SQL RPC admin_save_departure terlebih dahulu.',
      'rpc_not_found'
    );
  }

  if (
    error.code === '42501' ||
    lower.includes('permission') ||
    lower.includes('row-level security') ||
    lower.includes('not authorized') ||
    lower.includes('admin atau owner')
  ) {
    return new DepartureServiceError(
      'Akses ditolak. Hanya Admin atau Owner aktif yang dapat mengelola jadwal keberangkatan.',
      error.code ?? 'permission_denied'
    );
  }

  if (error.code === '23503') {
    if (lower.includes('bookings') || lower.includes('departure_id')) {
      return new DepartureServiceError(
        'Jadwal ini sudah memiliki riwayat booking sehingga tidak dapat dihapus. Ubah status menjadi Dibatalkan (Cancelled) jika keberangkatan dibatalkan.',
        'foreign_key_violation'
      );
    }
    if (lower.includes('trip_id') || lower.includes('trips')) {
      return new DepartureServiceError(
        'Paket trip terkait tidak ditemukan di database.',
        'foreign_key_violation'
      );
    }
    return new DepartureServiceError(
      rawMessage || 'Data referensi tidak valid atau masih terhubung dengan entitas lain.',
      'foreign_key_violation'
    );
  }

  if (error.code === '23514') {
    if (lower.includes('max_participants')) {
      return new DepartureServiceError(
        'Kuota maksimal peserta harus lebih dari 0.',
        'check_violation'
      );
    }
    if (lower.includes('price_per_person')) {
      return new DepartureServiceError(
        'Harga per orang harus lebih dari 0.',
        'check_violation'
      );
    }
    if (lower.includes('booking_deadline') || lower.includes('batas booking')) {
      return new DepartureServiceError(
        rawMessage ||
          'Batas booking tidak boleh melewati hari keberangkatan (23:59 WIB pada tanggal mulai).',
        'check_violation'
      );
    }
    if (
      lower.includes('completed') &&
      (lower.includes('melewati') || lower.includes('tanggal selesai'))
    ) {
      return new DepartureServiceError(
        rawMessage ||
          'Status Selesai (completed) hanya dapat dipilih setelah tanggal selesai keberangkatan melewati hari ini (WIB).',
        'check_violation'
      );
    }
    if (lower.includes('end_date') || lower.includes('start_date')) {
      return new DepartureServiceError(
        'Tanggal selesai tidak boleh lebih awal dari tanggal mulai.',
        'check_violation'
      );
    }
    if (lower.includes('status')) {
      return new DepartureServiceError(
        'Status jadwal hanya boleh bernilai scheduled, cancelled, atau completed.',
        'check_violation'
      );
    }
    return new DepartureServiceError(
      rawMessage || 'Data jadwal tidak memenuhi batasan validasi database.',
      'check_violation'
    );
  }

  if (error.code === 'P0002') {
    return new DepartureServiceError(
      rawMessage || 'Jadwal keberangkatan atau trip tidak ditemukan.',
      'not_found'
    );
  }

  return new DepartureServiceError(rawMessage || fallbackMessage, error.code);
}

function validateDepartureInput(input: DepartureSaveInput): {
  tripId: string;
  startDate: string;
  endDate: string;
  pricePerPerson: number;
  maxParticipants: number;
  bookingDeadline: string | null;
  status: DepartureStatus;
} {
  const tripId = input.tripId.trim();
  if (!tripId) {
    throw new DepartureServiceError('ID trip tidak valid.', 'validation_error');
  }

  const startDate = input.startDate.trim();
  const endDate = input.endDate.trim();
  const rawDeadline = input.bookingDeadline?.trim() ?? '';

  if (!isValidIsoDate(startDate)) {
    throw new DepartureServiceError(
      'Tanggal mulai wajib diisi dengan format yang valid.',
      'validation_error'
    );
  }
  if (!isValidIsoDate(endDate)) {
    throw new DepartureServiceError(
      'Tanggal selesai wajib diisi dengan format yang valid.',
      'validation_error'
    );
  }
  if (endDate < startDate) {
    throw new DepartureServiceError(
      'Tanggal selesai tidak boleh lebih awal dari tanggal mulai.',
      'validation_error'
    );
  }

  let bookingDeadline: string | null = null;
  if (rawDeadline) {
    bookingDeadline = localDateTimeInputToIso(rawDeadline);
    if (bookingDeadline) {
      const deadlineMs = Date.parse(bookingDeadline);
      const startDayEndWibMs = Date.parse(`${startDate}T23:59:59.999+07:00`);
      if (Number.isFinite(startDayEndWibMs) && deadlineMs > startDayEndWibMs) {
        throw new DepartureServiceError(
          'Batas booking tidak boleh melewati hari keberangkatan (23:59 WIB pada tanggal mulai).',
          'validation_error'
        );
      }
    }
  }

  const pricePerPerson = Number(input.pricePerPerson);
  if (!Number.isFinite(pricePerPerson) || pricePerPerson <= 0) {
    throw new DepartureServiceError(
      'Harga per orang harus bernilai lebih dari Rp 0.',
      'validation_error'
    );
  }

  const maxParticipants = Math.floor(Number(input.maxParticipants));
  if (!Number.isFinite(maxParticipants) || maxParticipants <= 0) {
    throw new DepartureServiceError(
      'Kuota maksimal peserta minimal 1 orang.',
      'validation_error'
    );
  }

  if (!VALID_DEPARTURE_STATUSES.has(input.status)) {
    throw new DepartureServiceError(
      'Status jadwal tidak valid.',
      'validation_error'
    );
  }

  if (input.status === 'completed' && endDate >= getTodayJakartaISO()) {
    throw new DepartureServiceError(
      'Status Selesai (completed) hanya dapat dipilih jika tanggal selesai keberangkatan sudah melewati hari ini (WIB).',
      'validation_error'
    );
  }

  return {
    tripId,
    startDate,
    endDate,
    pricePerPerson,
    maxParticipants,
    bookingDeadline,
    status: input.status,
  };
}

function parseRpcMutationResult(
  data: unknown,
  fallbackOperation: DepartureRpcOperation,
  fallbackTripId: string,
  fallbackDepartureId = ''
): DepartureMutationResult {
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const obj = data as Record<string, unknown>;
    return {
      operation: (obj.operation as DepartureRpcOperation) ?? fallbackOperation,
      departureId: String(obj.departure_id ?? fallbackDepartureId),
      tripId: String(obj.trip_id ?? fallbackTripId),
      activeParticipants: Number(obj.active_participants ?? 0) || 0,
    };
  }
  return {
    operation: fallbackOperation,
    departureId: fallbackDepartureId,
    tripId: fallbackTripId,
    activeParticipants: 0,
  };
}

export const departureService = {
  async getDeparturesByTrip(tripId: string): Promise<TripDeparture[]> {
    const client = requireSupabase();
    const cleanTripId = tripId.trim();
    if (!cleanTripId) return [];

    const { data, error } = await client
      .from('trip_departures')
      .select(TRIP_DEPARTURE_SELECT_COLUMNS)
      .eq('trip_id', cleanTripId)
      .order('start_date', { ascending: true });

    if (error) {
      throw mapDepartureDbError(
        error,
        'Gagal memuat daftar jadwal keberangkatan dari Supabase.'
      );
    }

    if (!Array.isArray(data)) return [];
    return data.map((row) =>
      normalizeTripDepartureRow((row ?? {}) as Record<string, unknown>)
    );
  },

  async createDeparture(
    input: DepartureSaveInput
  ): Promise<DepartureMutationResult> {
    const client = requireSupabase();
    const validated = validateDepartureInput(input);

    const { data, error } = await client.rpc('admin_save_departure', {
      p_operation: 'create',
      p_departure_id: null,
      p_trip_id: validated.tripId,
      p_start_date: validated.startDate,
      p_end_date: validated.endDate,
      p_price_per_person: validated.pricePerPerson,
      p_max_participants: validated.maxParticipants,
      p_booking_deadline: validated.bookingDeadline,
      p_status: validated.status,
    });

    if (error) {
      throw mapDepartureDbError(
        error,
        'Gagal membuat jadwal keberangkatan baru.'
      );
    }

    return parseRpcMutationResult(data, 'create', validated.tripId);
  },

  async updateDeparture(
    departureId: string,
    input: DepartureSaveInput
  ): Promise<DepartureMutationResult> {
    const client = requireSupabase();
    const cleanDepartureId = departureId.trim();
    if (!cleanDepartureId) {
      throw new DepartureServiceError(
        'ID jadwal keberangkatan tidak valid.',
        'validation_error'
      );
    }

    const validated = validateDepartureInput(input);

    const { data, error } = await client.rpc('admin_save_departure', {
      p_operation: 'update',
      p_departure_id: cleanDepartureId,
      p_trip_id: validated.tripId,
      p_start_date: validated.startDate,
      p_end_date: validated.endDate,
      p_price_per_person: validated.pricePerPerson,
      p_max_participants: validated.maxParticipants,
      p_booking_deadline: validated.bookingDeadline,
      p_status: validated.status,
    });

    if (error) {
      throw mapDepartureDbError(
        error,
        'Gagal memperbarui jadwal keberangkatan.'
      );
    }

    return parseRpcMutationResult(
      data,
      'update',
      validated.tripId,
      cleanDepartureId
    );
  },

  async deleteDeparture(
    departureId: string,
    tripId = ''
  ): Promise<DepartureMutationResult> {
    const client = requireSupabase();
    const cleanDepartureId = departureId.trim();
    if (!cleanDepartureId) {
      throw new DepartureServiceError(
        'ID jadwal keberangkatan tidak valid.',
        'validation_error'
      );
    }

    const { data, error } = await client.rpc('admin_save_departure', {
      p_operation: 'delete',
      p_departure_id: cleanDepartureId,
      p_trip_id: tripId.trim() || null,
      p_start_date: null,
      p_end_date: null,
      p_price_per_person: null,
      p_max_participants: null,
      p_booking_deadline: null,
      p_status: null,
    });

    if (error) {
      throw mapDepartureDbError(
        error,
        'Gagal menghapus jadwal keberangkatan.'
      );
    }

    return parseRpcMutationResult(
      data,
      'delete',
      tripId.trim(),
      cleanDepartureId
    );
  },
};
