import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/privacy', '/terms', '/login'],
      disallow: ['/api/', '/admin/', '/dashboard'],
    },
    sitemap: 'https://s-peanut.vercel.app/sitemap.xml',
  };
}
