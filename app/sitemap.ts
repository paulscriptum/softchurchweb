import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/config/site';
import { objectPath } from '@/lib/artifact';
import { getSiteData } from '@/lib/data';
import { openedObjects, objectShareImage } from '@/lib/public-objects';
import { serviceOpensAt } from '@/lib/schedule';

const absolute = (src: string) => (src.startsWith('/') ? `${SITE_URL}${src}` : src);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = await getSiteData();
  const opened = openedObjects(site.artifacts, site.renderedAt, site.settings);
  const openedAt = (service: number) => new Date(serviceOpensAt(service, site.settings));
  const latest = opened.length ? openedAt(Math.max(...opened.map((a) => a.service))) : undefined;

  return [
    { url: SITE_URL, lastModified: latest, changeFrequency: 'weekly', priority: 1 },
    ...opened.map((artifact) => {
      const images = [artifact.image, objectShareImage(artifact)?.url].filter((src): src is string => Boolean(src));
      return {
        url: `${SITE_URL}${objectPath(artifact)}`,
        lastModified: openedAt(artifact.service),
        changeFrequency: 'monthly' as const,
        priority: 0.8,
        images: [...new Set(images.map(absolute))],
      };
    }),
    { url: `${SITE_URL}/press`, changeFrequency: 'monthly', priority: 0.4 },
    { url: `${SITE_URL}/imprint`, changeFrequency: 'yearly', priority: 0.2 },
    { url: `${SITE_URL}/privacy`, changeFrequency: 'yearly', priority: 0.2 },
  ];
}
