export type TripType = 'Open Trip' | 'Private Trip' | 'Expedition';

export type DifficultyLevel = 'Pemula' | 'Menengah' | 'Teknis';

export type TripPublicationStatus =
  | 'draft'
  | 'pending_approval'
  | 'published'
  | 'rejected'
  | 'suspended';

export type DepartureStatus =
  | 'open'
  | 'full'
  | 'closed'
  | 'cancelled'
  | 'flexible';

export type UserRole = 'customer' | 'guide' | 'admin' | 'owner';

export type BookingStatus =
  | 'draft'
  | 'pending_confirmation'
  | 'confirmed'
  | 'cancelled';

export interface AuthProfile {
  id: string;
  full_name: string;
  phone: string | null;
  avatar_url: string | null;
  role: UserRole;
  is_active: boolean;
}

export type GuideVerificationStatus = 'pending' | 'verified' | 'rejected';

export interface GuideProfileRecord {
  id: string;
  bio: string | null;
  experienceYears: number | null;
  verificationStatus: GuideVerificationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface GuideCertificateRecord {
  id: string;
  certificateName: string;
  certificateNumber: string | null;
  issuingOrganization: string | null;
  issuedAt: string | null;
  expiresAt: string | null;
  storagePath: string;
  fileName: string;
  verificationStatus: GuideVerificationStatus;
  createdAt: string;
}

export interface CreateGuideCertificateInput {
  certificateName: string;
  certificateNumber?: string;
  issuingOrganization?: string;
  issuedAt?: string;
  expiresAt?: string;
  file: File;
}

export interface PublicGuideRecord {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  bio: string | null;
  experienceYears: number | null;
  initials: string;
}

export interface AdminGuideRecord {
  userId: string;
  fullName: string;
  email: string;
  phone: string | null;
  isActive: boolean;
  bio: string | null;
  experienceYears: number | null;
  verificationStatus: GuideVerificationStatus | null;
  hasGuideProfile: boolean;
  createdAt: string;
}

export interface OwnerUserRecord {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  whatsapp: string;
  role: UserRole;
  avatarUrl?: string;
  emergencyContact?: string;
  createdAt: string;
}

export interface ItineraryDay {
  day: number;
  title: string;
  elevationGain: string;
  distance: string;
  campSite: string;
  summary: string;
}

export type RouteDifficulty = 'easy' | 'moderate' | 'hard' | 'very_hard';

export interface Route {
  id: string;
  destinationId: string;
  name: string;
  trailhead: string | null;
  summit: string | null;
  distanceKm: number | null;
  elevationGainM: number | null;
  estimatedDurationHours: number | null;
  difficulty: RouteDifficulty | null;
  gpxStoragePath: string | null;
  description: string | null;
  isActive: boolean;
}

export type ActiveTripsCountStatus =
  | 'ok'
  | 'rls_denied'
  | 'network_error'
  | 'error';

export interface Destination {
  id: string;
  name: string;
  slug: string;
  province: string | null;
  region: string | null;
  description: string | null;
  elevationM: number | null;
  hikingDistanceKm: number | null;
  estimatedDurationHours: number | null;
  trailInfo: string | null;
  facilities: string[];
  waterSources: string[];
  safetyNotes: string | null;
  imageUrl: string | null;
  isActive: boolean;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  activeTripsCount: number | null;
  activeTripsCountStatus: ActiveTripsCountStatus;
  activeTripsCountError: string | null;
  routes?: Route[];
}

export interface PreviewDestination {
  id: string;
  slug: string;
  name: string;
  province: string;
  corridor: string;
  elevationMeters: number;
  bestSeason: string;
  difficulty: DifficultyLevel;
  activeTripsCount: number;
  isActive: boolean;
  description: string;
  trailheads: string[];
  hikingDistance?: string;
  estimatedDuration?: string;
  trailInfo?: string;
  facilities?: string[];
  waterSources?: string;
  safetyNotes?: string;
  imageUrl?: string;
  imageAlt?: string;
}

export interface Guide {
  id: string;
  slug: string;
  name: string;
  roleTitle: string;
  baseRegion: string;
  yearsExperience: number;
  expeditionsCompleted: number;
  certifications: string[];
  languages: string[];
  specialties: string[];
  bio: string;
  avatarUrl?: string;
  initials: string;
  featured?: boolean;
}

export interface Trip {
  id: string;
  slug: string;
  title: string;
  mountainName: string;
  destinationId: string;
  region: string;
  routeName?: string;
  description?: string;
  elevationMeters: number;
  durationLabel: string;
  durationDays: number;
  tripType: TripType;
  difficulty: DifficultyLevel;
  publicationStatus: TripPublicationStatus;
  rejectionNote?: string;
  meetingPoint: string;
  imageUrl: string;
  imageAlt: string;
  guideId: string;
  guideSlug: string;
  guideName?: string;
  highlights: string[];
  included: string[];
  excluded: string[];
  requiredGear: string[];
  itinerary: ItineraryDay[];
  featured?: boolean;
}

export interface TripDeparture {
  id: string;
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

export interface TripWithSummary {
  trip: Trip;
  nextDeparture: TripDeparture;
  guide: Pick<Guide, 'id' | 'slug' | 'name' | 'roleTitle'>;
}

export interface AdminTripSummary {
  trip: Trip;
  destinationName: string;
  guideName: string;
  startingPrice: number | null;
  nearestDeparture: TripDeparture | null;
  departuresCount: number;
  hasBookings: boolean;
}

export interface TripDetailData {
  trip: Trip;
  departures: TripDeparture[];
  guide: Guide;
}

export interface Booking {
  id: string;
  userId: string;
  tripDepartureId: string;
  participants: number;
  totalPrice: number;
  status: BookingStatus;
  createdAt: string;
}

export interface DashboardPreviewBooking {
  id: string;
  tripDepartureId: string;
  tripTitle: string;
  departureDate: string;
  participants: number;
  statusLabel: string;
  meetingPoint: string;
  guideName: string;
}

export interface GuideScheduleItem {
  id: string;
  tripDepartureId: string;
  tripTitle: string;
  departureDate: string;
  rosterCount: number;
  maxCapacity: number;
  readinessState: string;
  trailhead: string;
}

export interface AdminCatalogRow {
  id: string;
  tripDepartureId: string;
  title: string;
  region: string;
  tripType: TripType;
  guideAssigned: string;
  nextDate: string;
  visibilityState: string;
}
