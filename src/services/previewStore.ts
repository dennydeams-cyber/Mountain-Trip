import {
  PREVIEW_BOOKING_RECORDS,
  PREVIEW_DESTINATIONS,
  PREVIEW_TRIPS,
  PREVIEW_TRIP_DEPARTURES,
} from '../data/previewData';
import { PreviewDestination, PreviewTrip, TripDeparture } from '../types';

/**
 * ADAPTER PENYIMPANAN PREVIEW SEMENTARA (localStorage + in-memory fallback)
 * Lapisan ini hanya digunakan sebagai penyimpanan sementara selama sesi/browser sebelum integrasi Supabase.
 * Untuk berpindah ke Supabase, cukup ganti pemanggilan di src/services/* tanpa mengubah komponen UI.
 */

const STORAGE_KEYS = {
  trips: 'mt_preview_v2_trips',
  departures: 'mt_preview_v2_departures',
  destinations: 'mt_preview_v2_destinations',
  bookings: 'mt_preview_v2_bookings',
} as const;

export interface PreviewBookingRecord {
  id: string;
  userId: string;
  tripDepartureId: string;
  participants: number;
  statusLabel: string;
}

const memoryFallback: {
  trips?: PreviewTrip[];
  departures?: TripDeparture[];
  destinations?: PreviewDestination[];
  bookings?: PreviewBookingRecord[];
} = {};

function readFromStorage<T>(key: string, seed: T[]): T[] {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed as T[];
        }
      }
      window.localStorage.setItem(key, JSON.stringify(seed));
    }
  } catch {
    // Fallback to cloned seed in memory if localStorage is unavailable
  }
  return structuredClone(seed);
}

function writeToStorage<T>(key: string, items: T[]): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, JSON.stringify(items));
    }
  } catch {
    // Ignore storage quota or private mode failures safely
  }
}

export const previewStore = {
  getTrips(): PreviewTrip[] {
    if (!memoryFallback.trips) {
      memoryFallback.trips = readFromStorage<PreviewTrip>(
        STORAGE_KEYS.trips,
        PREVIEW_TRIPS
      );
    }
    return [...memoryFallback.trips];
  },

  saveTrips(trips: PreviewTrip[]): void {
    memoryFallback.trips = [...trips];
    writeToStorage(STORAGE_KEYS.trips, trips);
  },

  getDepartures(): TripDeparture[] {
    if (!memoryFallback.departures) {
      memoryFallback.departures = readFromStorage<TripDeparture>(
        STORAGE_KEYS.departures,
        PREVIEW_TRIP_DEPARTURES
      );
    }
    return [...memoryFallback.departures];
  },

  saveDepartures(departures: TripDeparture[]): void {
    memoryFallback.departures = [...departures];
    writeToStorage(STORAGE_KEYS.departures, departures);
  },

  getDestinations(): PreviewDestination[] {
    if (!memoryFallback.destinations) {
      memoryFallback.destinations = readFromStorage<PreviewDestination>(
        STORAGE_KEYS.destinations,
        PREVIEW_DESTINATIONS
      );
    }
    return [...memoryFallback.destinations];
  },

  saveDestinations(destinations: PreviewDestination[]): void {
    memoryFallback.destinations = [...destinations];
    writeToStorage(STORAGE_KEYS.destinations, destinations);
  },

  getBookings(): PreviewBookingRecord[] {
    if (!memoryFallback.bookings) {
      memoryFallback.bookings = readFromStorage<PreviewBookingRecord>(
        STORAGE_KEYS.bookings,
        PREVIEW_BOOKING_RECORDS
      );
    }
    return [...memoryFallback.bookings];
  },

  resetAll(): void {
    memoryFallback.trips = structuredClone(PREVIEW_TRIPS);
    memoryFallback.departures = structuredClone(PREVIEW_TRIP_DEPARTURES);
    memoryFallback.destinations = structuredClone(PREVIEW_DESTINATIONS);
    memoryFallback.bookings = structuredClone(PREVIEW_BOOKING_RECORDS);
    writeToStorage(STORAGE_KEYS.trips, memoryFallback.trips);
    writeToStorage(STORAGE_KEYS.departures, memoryFallback.departures);
    writeToStorage(STORAGE_KEYS.destinations, memoryFallback.destinations);
    writeToStorage(STORAGE_KEYS.bookings, memoryFallback.bookings);
  },
};
