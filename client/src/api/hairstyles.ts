import axios from 'axios';

export interface AvantStyle {
  id: string;
  name: string;
  category: string;
  gender: 'Women' | 'Men' | 'Unisex';
  searchQuery: string;
  techniqueTags: string[];
  difficultyLevel: string;
  priority?: boolean;
  localImages?: string[];
}

export interface HairReference {
  url: string;
  title: string;
  source: string;
}

export const hairstyleAPI = {
  list: async (category = 'All', gender = 'All') => {
    const response = await axios.get('/api/hairstyles', { params: { category, gender } });
    return response.data as { count: number; items: AvantStyle[] };
  },
  references: async (id: string) => {
    const response = await axios.post('/api/hairstyles/fetch-references', { id });
    return response.data as {
      style: AvantStyle;
      images: HairReference[];
      configured: boolean;
      cached: boolean;
      detail: string;
    };
  },
  blend: async (headUrl: string, referenceUrl: string, styleId: string) => {
    const response = await axios.post('/api/hairstyles/blend', { headUrl, referenceUrl, styleId });
    return response.data as { status: string; engine: string; blendUrl: string | null; detail: string };
  },
  stylists: async (lat: number, lng: number, technique: string) => {
    const response = await axios.get('/api/hairstyles/stylists', { params: { lat, lng, technique } });
    return response.data as {
      configured: boolean;
      warning: string;
      detail: string;
      stylists: Array<{
        name: string;
        rating: number | null;
        ratings: number | null;
        address: string;
        mapsUrl: string;
        openNow: boolean | null;
      }>;
    };
  },
  imageObjectUrl: async (url: string) => {
    if (url.startsWith('/')) return url;
    const response = await axios.get('/api/hairstyles/image', { params: { url }, responseType: 'blob' });
    return URL.createObjectURL(response.data as Blob);
  },
};
