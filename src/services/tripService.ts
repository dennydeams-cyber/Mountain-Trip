import {
  HERO_MEDIA,
  HOW_IT_WORKS_STEPS,
  PREVIEW_GUIDES,
  PREVIEW_USER_PROFILE,
  PRIVATE_EXPEDITION_MEDIA,
} from '../data/previewData';
import {
  AdminCatalogRow,
  AdminGuideRecord,
  AdminTripSummary,
  DepartureStatus,
  DifficultyLevel,
  DashboardPreviewBooking,
  Trip,
  TripDeparture,
  TripDetailData,
  TripPublicationStatus,
  TripType,
  TripWithSummary,
  UserProfile,
} from '../types';
import { formatDateID, formatDateRangeID } from '../utils/formatters';
import { previewStore } from './previewStore';

export type TripSortOption =
  | 'featured'
  | 'price-asc'
  | 'elevation-desc'
  | 'duration-asc';

export interface TripQueryFilters {
  destination?: string;
  month?: string;
  tripType?: 'Semua' | TripType;
  difficulty?: 'Semua' | DifficultyLevel;
  sortBy?: TripSortOption;
}

export interface TripInput {
  title: string;
  slug: string;
  destinationId: string;
  routeName: string;
  guideId: string;
  guideName?: string;
  guideSlug?: string;
  description: string;
  difficulty: DifficultyLevel;
  tripType: TripType;
  durationDays: number;
  durationLabel?: string;
  meetingPoint: string;
  included: string[];
  requiredGear: string[];
  imageUrl: string;
  publicationStatus: TripPublicationStatus;
  rejectionNote?: string;
  featured?: boolean;
}

export interface TripDepartureInput {
  tripId: string;
  startDate: string;
  endDate: string;
  pricePerPerson: number;
  maxParticipants: number;
  availableSlots: number;
  bookingDeadline: string;
  status: DepartureStatus;
  scheduleLabel?: string;
}

function getDeparturesForTrip(tripId: string): TripDeparture[] {
  return previewStore
    .getDepartures()
    .filter((dep) => dep.tripId === tripId)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
}

function slugifyGuideIdentifier(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function buildTripSummary(
  trip: Trip,
  preferredMonth?: string
): TripWithSummary | null {
  const departures = getDeparturesForTrip(trip.id).filter(
    (dep) => dep.status !== 'cancelled' && dep.status !== 'closed'
  );

  const matchingDeparture =
    (preferredMonth
      ? departures.find((dep) => dep.startDate.startsWith(preferredMonth))
      : undefined) ??
    departures.find((dep) => dep.status === 'open' || dep.status === 'flexible') ??
    departures[0];

  if (!matchingDeparture) return null;

  const previewGuide = PREVIEW_GUIDES.find((g) => g.id === trip.guideId);
  const guide = {
    id: trip.guideId,
    slug: previewGuide?.slug ?? trip.guideSlug,
    name: trip.guideName ?? previewGuide?.name ?? 'Pemandu Terverifikasi',
    roleTitle: previewGuide?.roleTitle ?? 'Mountain Guide',
  };

  return {
    trip,
    nextDeparture: matchingDeparture,
    guide,
  };
}

export function formatDepartureLabel(departure: TripDeparture): string {
  if (departure.scheduleLabel) {
    return departure.scheduleLabel;
  }
  return formatDateID(departure.startDate);
}

export function getDepartureBookingCount(departureId: string): number {
  return previewStore
    .getBookings()
    .filter((b) => b.tripDepartureId === departureId).length;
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
    const activeDestinationIds = new Set(
      previewStore
        .getDestinations()
        .filter((d) => d.isActive)
        .map((d) => d.id)
    );

    return previewStore
      .getTrips()
      .filter(
        (trip) =>
          trip.featured &&
          trip.publicationStatus === 'published' &&
          activeDestinationIds.has(trip.destinationId)
      )
      .slice(0, 3)
      .map((trip) => buildTripSummary(trip))
      .filter((item): item is TripWithSummary => item !== null);
  },

  async getTrips(filters: TripQueryFilters = {}): Promise<TripWithSummary[]> {
    const {
      destination = '',
      month = '',
      tripType = 'Semua',
      difficulty = 'Semua',
      sortBy = 'featured',
    } = filters;

    const activeDestinationIds = new Set(
      previewStore
        .getDestinations()
        .filter((d) => d.isActive)
        .map((d) => d.id)
    );

    const summaries = previewStore
      .getTrips()
      .filter((trip) => {
        if (trip.publicationStatus !== 'published') return false;
        if (!activeDestinationIds.has(trip.destinationId)) return false;
        if (destination && trip.mountainName !== destination) return false;
        if (tripType !== 'Semua' && trip.tripType !== tripType) return false;
        if (difficulty !== 'Semua' && trip.difficulty !== difficulty) return false;

        if (month) {
          const hasMonthMatch = getDeparturesForTrip(trip.id).some(
            (dep) =>
              dep.status !== 'cancelled' &&
              dep.status !== 'closed' &&
              dep.startDate.startsWith(month)
          );
          if (!hasMonthMatch) return false;
        }

        return true;
      })
      .map((trip) => buildTripSummary(trip, month))
      .filter((item): item is TripWithSummary => item !== null);

    const sorted = [...summaries];
    if (sortBy === 'price-asc') {
      sorted.sort(
        (a, b) => a.nextDeparture.pricePerPerson - b.nextDeparture.pricePerPerson
      );
    } else if (sortBy === 'elevation-desc') {
      sorted.sort((a, b) => b.trip.elevationMeters - a.trip.elevationMeters);
    } else if (sortBy === 'duration-asc') {
      sorted.sort((a, b) => a.trip.durationDays - b.trip.durationDays);
    }

    return sorted;
  },

  async getTripBySlug(
    slug: string,
    options: { includeUnpublished?: boolean } = {}
  ): Promise<TripDetailData | null> {
    const trip = previewStore.getTrips().find((item) => item.slug === slug);
    if (!trip) return null;

    if (!options.includeUnpublished) {
      if (trip.publicationStatus !== 'published') {
        return null;
      }
      const dest = previewStore
        .getDestinations()
        .find((d) => d.id === trip.destinationId);
      if (dest && !dest.isActive) {
        return null;
      }
    }

    const departures = getDeparturesForTrip(trip.id);
    const guide =
      PREVIEW_GUIDES.find((g) => g.id === trip.guideId) ?? PREVIEW_GUIDES[0];

    return {
      trip,
      departures,
      guide,
    };
  },

  async getTripsByGuideSlug(guideSlug: string): Promise<TripWithSummary[]> {
    const activeDestinationIds = new Set(
      previewStore
        .getDestinations()
        .filter((d) => d.isActive)
        .map((d) => d.id)
    );

    return previewStore
      .getTrips()
      .filter(
        (trip) =>
          trip.guideSlug === guideSlug &&
          trip.publicationStatus === 'published' &&
          activeDestinationIds.has(trip.destinationId)
      )
      .map((trip) => buildTripSummary(trip))
      .filter((item): item is TripWithSummary => item !== null);
  },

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

  async getAdminCatalogRows(): Promise<AdminCatalogRow[]> {
    return previewStore.getTrips().map((trip) => {
      const departure = getDeparturesForTrip(trip.id)[0];
      const guide = PREVIEW_GUIDES.find((g) => g.id === trip.guideId);

      return {
        id: trip.id,
        tripDepartureId: departure?.id ?? '',
        title: trip.title,
        region: trip.region,
        tripType: trip.tripType,
        guideAssigned: guide?.name ?? trip.guideName ?? 'Belum Ditugaskan',
        nextDate: departure ? formatDepartureLabel(departure) : '-',
        visibilityState: trip.publicationStatus,
      };
    });
  },

  async getAdminTrips(
    adminGuides: AdminGuideRecord[] = []
  ): Promise<AdminTripSummary[]> {
    const destinations = previewStore.getDestinations();
    const bookings = previewStore.getBookings();
    const adminGuideMap = new Map(
      adminGuides.map((guide) => [guide.userId, guide])
    );

    return previewStore.getTrips().map((trip) => {
      const destination = destinations.find((d) => d.id === trip.destinationId);
      const adminGuide = adminGuideMap.get(trip.guideId);
      const previewGuide = PREVIEW_GUIDES.find((g) => g.id === trip.guideId);
      const resolvedGuideName =
        adminGuide?.fullName ||
        trip.guideName ||
        previewGuide?.name ||
        'Belum Ditugaskan';

      const departures = getDeparturesForTrip(trip.id);
      const activeDepartures = departures.filter(
        (d) => d.status !== 'cancelled' && d.status !== 'closed'
      );

      const startingPrice =
        activeDepartures.length > 0
          ? Math.min(...activeDepartures.map((d) => d.pricePerPerson))
          : departures.length > 0
            ? Math.min(...departures.map((d) => d.pricePerPerson))
            : null;

      const nearestDeparture = activeDepartures[0] ?? departures[0] ?? null;
      const departureIds = new Set(departures.map((d) => d.id));
      const hasBookings = bookings.some((b) => departureIds.has(b.tripDepartureId));

      return {
        trip,
        destinationName: destination?.name ?? trip.mountainName,
        guideName: resolvedGuideName,
        startingPrice,
        nearestDeparture,
        departuresCount: departures.length,
        hasBookings,
      };
    });
  },

  async createTrip(input: TripInput): Promise<Trip> {
    const trips = previewStore.getTrips();
    const cleanSlug = input.slug.trim().toLowerCase();

    if (!cleanSlug) {
      throw new Error('Slug trip wajib diisi.');
    }
    if (trips.some((t) => t.slug === cleanSlug)) {
      throw new Error('Slug trip sudah digunakan. Gunakan slug lain yang unik.');
    }

    const destination = previewStore
      .getDestinations()
      .find((d) => d.id === input.destinationId);
    if (!destination) {
      throw new Error('Destinasi yang dipilih tidak ditemukan.');
    }

    const cleanGuideId = input.guideId.trim();
    if (!cleanGuideId) {
      throw new Error('Pilih pemandu pemilik / penanggung jawab.');
    }

    const previewGuide = PREVIEW_GUIDES.find((g) => g.id === cleanGuideId);
    const resolvedGuideName =
      input.guideName?.trim() || previewGuide?.name || 'Pemandu Terdaftar';
    const resolvedGuideSlug =
      input.guideSlug?.trim() ||
      previewGuide?.slug ||
      slugifyGuideIdentifier(resolvedGuideName) ||
      cleanGuideId;

    const durationDays = Math.max(1, input.durationDays);
    const durationLabel =
      input.durationLabel?.trim() ||
      (durationDays > 1
        ? `${durationDays} Hari ${durationDays - 1} Malam`
        : '1 Hari');

    const newTrip: Trip = {
      id: `t-${Date.now()}`,
      slug: cleanSlug,
      title: input.title.trim(),
      mountainName: destination.name,
      destinationId: destination.id,
      region: destination.province,
      routeName: input.routeName.trim(),
      description: input.description.trim(),
      elevationMeters: destination.elevationMeters,
      durationLabel,
      durationDays,
      tripType: input.tripType,
      difficulty: input.difficulty,
      publicationStatus: input.publicationStatus,
      rejectionNote: input.rejectionNote?.trim() || undefined,
      meetingPoint:
        input.meetingPoint.trim() || `Basecamp ${destination.name}`,
      imageUrl: input.imageUrl.trim() || destination.imageUrl || HERO_MEDIA.imageUrl,
      imageAlt: `Foto rute ${input.title.trim()}`,
      guideId: cleanGuideId,
      guideSlug: resolvedGuideSlug,
      guideName: resolvedGuideName,
      featured: input.featured ?? true,
      highlights: [
        input.description.trim() || `Ekspedisi terkurasi di ${destination.name}.`,
        `Rute: ${input.routeName.trim()}`,
      ],
      included: input.included.filter(Boolean),
      excluded: [
        'Transportasi menuju titik kumpul dari kota asal',
        'Perlengkapan pribadi peserta',
      ],
      requiredGear: input.requiredGear.filter(Boolean),
      itinerary: Array.from({ length: durationDays }, (_, idx) => ({
        day: idx + 1,
        title:
          idx === 0
            ? `Hari 1 — Registrasi & Pendakian Awal (${input.routeName.trim()})`
            : `Hari ${idx + 1} — Lanjutan Jalur ${destination.name}`,
        elevationGain: '+650 m',
        distance: '7.5 km',
        campSite:
          idx === durationDays - 1
            ? `Selesai di ${destination.trailheads[0] ?? 'Basecamp'}`
            : `Pos Camp ${idx + 1}`,
        summary:
          input.description.trim() ||
          `Agenda perjalanan hari ke-${idx + 1} bersama pemandu ${resolvedGuideName}.`,
      })),
    };

    previewStore.saveTrips([newTrip, ...trips]);
    return newTrip;
  },

  async updateTrip(id: string, input: Partial<TripInput>): Promise<Trip> {
    const trips = previewStore.getTrips();
    const index = trips.findIndex((t) => t.id === id);
    if (index === -1) {
      throw new Error('Trip tidak ditemukan.');
    }

    const existing = trips[index];
    const cleanSlug = input.slug ? input.slug.trim().toLowerCase() : existing.slug;
    if (trips.some((t) => t.id !== id && t.slug === cleanSlug)) {
      throw new Error('Slug trip sudah digunakan oleh trip lain.');
    }

    const destination = input.destinationId
      ? previewStore.getDestinations().find((d) => d.id === input.destinationId)
      : previewStore.getDestinations().find((d) => d.id === existing.destinationId);

    let nextGuideId = existing.guideId;
    let nextGuideSlug = existing.guideSlug;
    let nextGuideName = existing.guideName;

    if (input.guideId !== undefined) {
      const cleanGuideId = input.guideId.trim();
      if (!cleanGuideId) {
        throw new Error('Pilih pemandu pemilik / penanggung jawab.');
      }

      const previewGuide = PREVIEW_GUIDES.find((g) => g.id === cleanGuideId);
      nextGuideId = cleanGuideId;
      nextGuideName =
        input.guideName?.trim() ||
        previewGuide?.name ||
        (cleanGuideId === existing.guideId ? existing.guideName : undefined);
      nextGuideSlug =
        input.guideSlug?.trim() ||
        previewGuide?.slug ||
        (nextGuideName ? slugifyGuideIdentifier(nextGuideName) : '') ||
        (cleanGuideId === existing.guideId ? existing.guideSlug : cleanGuideId);
    }

    const nextDurationDays = input.durationDays ?? existing.durationDays;
    const nextDurationLabel =
      input.durationLabel?.trim() ||
      (input.durationDays
        ? nextDurationDays > 1
          ? `${nextDurationDays} Hari ${nextDurationDays - 1} Malam`
          : '1 Hari'
        : existing.durationLabel);

    const updated: Trip = {
      ...existing,
      title: input.title !== undefined ? input.title.trim() : existing.title,
      slug: cleanSlug,
      destinationId: destination?.id ?? existing.destinationId,
      mountainName: destination?.name ?? existing.mountainName,
      region: destination?.province ?? existing.region,
      elevationMeters: destination?.elevationMeters ?? existing.elevationMeters,
      routeName:
        input.routeName !== undefined ? input.routeName.trim() : existing.routeName,
      description:
        input.description !== undefined
          ? input.description.trim()
          : existing.description,
      difficulty: input.difficulty ?? existing.difficulty,
      tripType: input.tripType ?? existing.tripType,
      durationDays: nextDurationDays,
      durationLabel: nextDurationLabel,
      meetingPoint:
        input.meetingPoint !== undefined
          ? input.meetingPoint.trim()
          : existing.meetingPoint,
      included: input.included ?? existing.included,
      requiredGear: input.requiredGear ?? existing.requiredGear,
      imageUrl: input.imageUrl !== undefined ? input.imageUrl.trim() : existing.imageUrl,
      guideId: nextGuideId,
      guideSlug: nextGuideSlug,
      guideName: nextGuideName,
      publicationStatus: input.publicationStatus ?? existing.publicationStatus,
      rejectionNote:
        input.rejectionNote !== undefined
          ? input.rejectionNote.trim() || undefined
          : existing.rejectionNote,
    };

    const nextTrips = [...trips];
    nextTrips[index] = updated;
    previewStore.saveTrips(nextTrips);
    return updated;
  },

  async moderateTripPublication(
    id: string,
    status: TripPublicationStatus,
    rejectionNote?: string
  ): Promise<Trip> {
    return this.updateTrip(id, {
      publicationStatus: status,
      rejectionNote: status === 'rejected' ? rejectionNote : '',
    });
  },

  async deleteTrip(id: string): Promise<void> {
    const trips = previewStore.getTrips();
    const target = trips.find((t) => t.id === id);
    if (!target) {
      throw new Error('Trip tidak ditemukan.');
    }

    const departures = getDeparturesForTrip(id);
    const departureIds = new Set(departures.map((d) => d.id));
    const hasBookings = previewStore
      .getBookings()
      .some((b) => departureIds.has(b.tripDepartureId));

    if (hasBookings) {
      throw new Error(
        'Trip ini sudah memiliki transaksi booking pada jadwalnya sehingga tidak dapat dihapus. Ubah status publikasi menjadi Suspended untuk menonaktifkannya.'
      );
    }

    previewStore.saveTrips(trips.filter((t) => t.id !== id));
    previewStore.saveDepartures(
      previewStore.getDepartures().filter((d) => d.tripId !== id)
    );
  },

  async getTripDepartures(tripId: string): Promise<TripDeparture[]> {
    return getDeparturesForTrip(tripId);
  },

  async createTripDeparture(input: TripDepartureInput): Promise<TripDeparture> {
    if (!input.startDate || !input.endDate || !input.bookingDeadline) {
      throw new Error('Tanggal mulai, selesai, dan booking deadline wajib diisi.');
    }
    if (input.endDate < input.startDate) {
      throw new Error('Tanggal selesai tidak boleh lebih awal dari tanggal mulai.');
    }
    if (input.bookingDeadline > input.startDate) {
      throw new Error(
        'Booking deadline harus sebelum atau sama dengan tanggal keberangkatan.'
      );
    }
    if (input.pricePerPerson <= 0) {
      throw new Error('Harga per peserta harus lebih dari Rp 0.');
    }
    if (input.maxParticipants < 1) {
      throw new Error('Kuota maksimal minimal 1 peserta.');
    }
    if (input.availableSlots < 0 || input.availableSlots > input.maxParticipants) {
      throw new Error('Slot tersisa harus antara 0 hingga kuota maksimal.');
    }

    const resolvedStatus: DepartureStatus =
      input.availableSlots === 0 && input.status === 'open'
        ? 'full'
        : input.status;

    const newDeparture: TripDeparture = {
      id: `dep-${Date.now()}`,
      tripId: input.tripId,
      startDate: input.startDate,
      endDate: input.endDate,
      pricePerPerson: input.pricePerPerson,
      maxParticipants: input.maxParticipants,
      availableSlots: input.availableSlots,
      bookingDeadline: input.bookingDeadline,
      status: resolvedStatus,
      scheduleLabel: input.scheduleLabel?.trim() || undefined,
    };

    const departures = previewStore.getDepartures();
    previewStore.saveDepartures([...departures, newDeparture]);
    return newDeparture;
  },

  async updateTripDeparture(
    id: string,
    input: Partial<Omit<TripDepartureInput, 'tripId'>>
  ): Promise<TripDeparture> {
    const departures = previewStore.getDepartures();
    const index = departures.findIndex((d) => d.id === id);
    if (index === -1) {
      throw new Error('Jadwal keberangkatan tidak ditemukan.');
    }

    const existing = departures[index];
    const startDate = input.startDate ?? existing.startDate;
    const endDate = input.endDate ?? existing.endDate;
    const bookingDeadline = input.bookingDeadline ?? existing.bookingDeadline;
    const pricePerPerson = input.pricePerPerson ?? existing.pricePerPerson;
    const maxParticipants = input.maxParticipants ?? existing.maxParticipants;
    const availableSlots = input.availableSlots ?? existing.availableSlots;
    const status = input.status ?? existing.status;

    if (endDate < startDate) {
      throw new Error('Tanggal selesai tidak boleh lebih awal dari tanggal mulai.');
    }
    if (bookingDeadline > startDate) {
      throw new Error(
        'Booking deadline harus sebelum atau sama dengan tanggal keberangkatan.'
      );
    }
    if (pricePerPerson <= 0) {
      throw new Error('Harga per peserta harus lebih dari Rp 0.');
    }
    if (maxParticipants < 1) {
      throw new Error('Kuota maksimal minimal 1 peserta.');
    }
    if (availableSlots < 0 || availableSlots > maxParticipants) {
      throw new Error('Slot tersisa harus antara 0 hingga kuota maksimal.');
    }

    const resolvedStatus: DepartureStatus =
      availableSlots === 0 && status === 'open' ? 'full' : status;

    const updated: TripDeparture = {
      ...existing,
      startDate,
      endDate,
      bookingDeadline,
      pricePerPerson,
      maxParticipants,
      availableSlots,
      status: resolvedStatus,
      scheduleLabel:
        input.scheduleLabel !== undefined
          ? input.scheduleLabel.trim() || undefined
          : existing.scheduleLabel,
    };

    const nextDepartures = [...departures];
    nextDepartures[index] = updated;
    previewStore.saveDepartures(nextDepartures);
    return updated;
  },

  async deleteTripDeparture(id: string): Promise<void> {
    const departures = previewStore.getDepartures();
    const exists = departures.some((d) => d.id === id);
    if (!exists) {
      throw new Error('Jadwal keberangkatan tidak ditemukan.');
    }

    if (getDepartureBookingCount(id) > 0) {
      throw new Error(
        'Jadwal ini sudah memiliki booking sehingga tidak dapat dihapus. Ubah status jadwal menjadi Cancelled.'
      );
    }

    previewStore.saveDepartures(departures.filter((d) => d.id !== id));
  },
};
