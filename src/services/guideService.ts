import { PREVIEW_GUIDES, PREVIEW_GUIDE_SCHEDULES } from '../data/previewData';
import { Guide, GuideScheduleItem } from '../types';

export const guideService = {
  async getGuides(): Promise<Guide[]> {
    return [...PREVIEW_GUIDES];
  },

  async getFeaturedGuides(): Promise<Guide[]> {
    return PREVIEW_GUIDES.filter((guide) => guide.featured);
  },

  async getGuideBySlug(slug: string): Promise<Guide | null> {
    const guide = PREVIEW_GUIDES.find((item) => item.slug === slug);
    return guide ?? null;
  },

  async getGuideSchedules(): Promise<GuideScheduleItem[]> {
    return [...PREVIEW_GUIDE_SCHEDULES];
  },
};
