import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return [
    {
      url: 'https://s-peanut.vercel.app',
      lastModified,
      changeFrequency: 'weekly',
      priority: 1.0,
    },
    {
      url: 'https://s-peanut.vercel.app/privacy',
      lastModified,
      changeFrequency: 'monthly',
      priority: 0.9,
    },
    {
      url: 'https://s-peanut.vercel.app/terms',
      lastModified,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
    {
      url: 'https://s-peanut.vercel.app/login',
      lastModified,
      changeFrequency: 'monthly',
      priority: 0.8,
    },
  ];
}
