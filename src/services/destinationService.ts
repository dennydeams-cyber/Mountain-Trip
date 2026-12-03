import { Destination, DifficultyLevel } from '../types';
import { previewStore } from './previewStore';

export interface DestinationInput {
  name: string;
  slug: string;
  province: string;
  corridor?: string;
  elevationMeters: number;
  bestSeason?: string;
  difficulty: DifficultyLevel;
  description: string;
  hikingDistance: string;
  estimatedDuration: string;
  trailInfo: string;
  trailheads: string[];
  facilities: string[];
  waterSources: string;
  safetyNotes: string;
  imageUrl?: string;
  isActive: boolean;
}

export const destinationService = {
  async getDestinations(
    difficulty: DifficultyLevel | 'Semua' = 'Semua',
    options: { activeOnly?: boolean } = { activeOnly: true }
  ): Promise<Destination[]> {
    const trips = previewStore.getTrips();

    return previewStore
      .getDestinations()
      .filter((dest) => {
        if (options.activeOnly && !dest.isActive) return false;
        if (difficulty !== 'Semua' && dest.difficulty !== difficulty) return false;
        return true;
      })
      .map((dest) => ({
        ...dest,
        activeTripsCount: trips.filter(
          (t) =>
            t.destinationId === dest.id && t.publicationStatus === 'published'
        ).length,
      }));
  },

  async getDestinationBySlug(slug: string): Promise<Destination | null> {
    const destination = previewStore
      .getDestinations()
      .find((dest) => dest.slug === slug);
    return destination ?? null;
  },

  async createDestination(input: DestinationInput): Promise<Destination> {
    const destinations = previewStore.getDestinations();
    const cleanSlug = input.slug.trim().toLowerCase();

    if (!cleanSlug) {
      throw new Error('Slug destinasi wajib diisi.');
    }
    if (destinations.some((d) => d.slug === cleanSlug)) {
      throw new Error('Slug destinasi sudah digunakan.');
    }
    if (input.elevationMeters < 100) {
      throw new Error('Ketinggian gunung tidak valid (minimal 100 mdpl).');
    }

    const newDest: Destination = {
      id: `d-${Date.now()}`,
      slug: cleanSlug,
      name: input.name.trim(),
      province: input.province.trim(),
      corridor: input.corridor?.trim() || input.province.trim(),
      elevationMeters: input.elevationMeters,
      bestSeason: input.bestSeason?.trim() || 'April – Oktober',
      difficulty: input.difficulty,
      activeTripsCount: 0,
      isActive: input.isActive,
      description: input.description.trim(),
      trailheads: input.trailheads.filter(Boolean),
      hikingDistance: input.hikingDistance.trim(),
      estimatedDuration: input.estimatedDuration.trim(),
      trailInfo: input.trailInfo.trim(),
      facilities: input.facilities.filter(Boolean),
      waterSources: input.waterSources.trim(),
      safetyNotes: input.safetyNotes.trim(),
      imageUrl: input.imageUrl?.trim() || undefined,
      imageAlt: `Panorama ${input.name.trim()}`,
    };

    previewStore.saveDestinations([newDest, ...destinations]);
    return newDest;
  },

  async updateDestination(
    id: string,
    input: Partial<DestinationInput>
  ): Promise<Destination> {
    const destinations = previewStore.getDestinations();
    const index = destinations.findIndex((d) => d.id === id);
    if (index === -1) {
      throw new Error('Destinasi tidak ditemukan.');
    }

    const existing = destinations[index];
    const cleanSlug = input.slug ? input.slug.trim().toLowerCase() : existing.slug;
    if (destinations.some((d) => d.id !== id && d.slug === cleanSlug)) {
      throw new Error('Slug destinasi sudah digunakan oleh destinasi lain.');
    }

    const updated: Destination = {
      ...existing,
      name: input.name !== undefined ? input.name.trim() : existing.name,
      slug: cleanSlug,
      province:
        input.province !== undefined ? input.province.trim() : existing.province,
      corridor:
        input.corridor !== undefined ? input.corridor.trim() : existing.corridor,
      elevationMeters: input.elevationMeters ?? existing.elevationMeters,
      bestSeason:
        input.bestSeason !== undefined
          ? input.bestSeason.trim()
          : existing.bestSeason,
      difficulty: input.difficulty ?? existing.difficulty,
      isActive: input.isActive ?? existing.isActive,
      description:
        input.description !== undefined
          ? input.description.trim()
          : existing.description,
      trailheads: input.trailheads ?? existing.trailheads,
      hikingDistance:
        input.hikingDistance !== undefined
          ? input.hikingDistance.trim()
          : existing.hikingDistance,
      estimatedDuration:
        input.estimatedDuration !== undefined
          ? input.estimatedDuration.trim()
          : existing.estimatedDuration,
      trailInfo:
        input.trailInfo !== undefined ? input.trailInfo.trim() : existing.trailInfo,
      facilities: input.facilities ?? existing.facilities,
      waterSources:
        input.waterSources !== undefined
          ? input.waterSources.trim()
          : existing.waterSources,
      safetyNotes:
        input.safetyNotes !== undefined
          ? input.safetyNotes.trim()
          : existing.safetyNotes,
      imageUrl:
        input.imageUrl !== undefined
          ? input.imageUrl.trim() || undefined
          : existing.imageUrl,
    };

    const nextDestinations = [...destinations];
    nextDestinations[index] = updated;
    previewStore.saveDestinations(nextDestinations);

    // Sync mountain metadata on trips linked to this destination
    const trips = previewStore.getTrips();
    const syncedTrips = trips.map((trip) =>
      trip.destinationId === id
        ? {
            ...trip,
            mountainName: updated.name,
            region: updated.province,
            elevationMeters: updated.elevationMeters,
          }
        : trip
    );
    previewStore.saveTrips(syncedTrips);

    return updated;
  },

  async toggleDestinationStatus(id: string, isActive: boolean): Promise<Destination> {
    return this.updateDestination(id, { isActive });
  },

  async deleteDestination(id: string): Promise<void> {
    const destinations = previewStore.getDestinations();
    const exists = destinations.some((d) => d.id === id);
    if (!exists) {
      throw new Error('Destinasi tidak ditemukan.');
    }

    const activeTripsUsingDestination = previewStore
      .getTrips()
      .filter(
        (t) =>
          t.destinationId === id &&
          t.publicationStatus !== 'rejected' &&
          t.publicationStatus !== 'suspended'
      );

    if (activeTripsUsingDestination.length > 0) {
      throw new Error(
        `Destinasi ini masih digunakan oleh ${activeTripsUsingDestination.length} trip aktif. Nonaktifkan destinasi terlebih dahulu atau pindahkan trip terkait.`
      );
    }

    previewStore.saveDestinations(destinations.filter((d) => d.id !== id));
  },
};
