import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/config/site';

/** The keeper's rooms, draft previews and letter receipts stay out of every index. */
const PRIVATE = ['/admin', '/api/', '/objects/', '/witness/'];

/**
 * Search engines and AI agents are welcome in the house, by name, so no default list
 * somewhere upstream turns one of them away.
 */
const AGENTS = [
  'Googlebot',
  'Bingbot',
  'Applebot',
  'DuckDuckBot',
  'YandexBot',
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-User',
  'Claude-SearchBot',
  'anthropic-ai',
  'PerplexityBot',
  'Perplexity-User',
  'Google-Extended',
  'Applebot-Extended',
  'Meta-ExternalAgent',
  'Amazonbot',
  'CCBot',
  'MistralAI-User',
  'cohere-ai',
  'DuckAssistBot',
  'Pinterestbot',
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: PRIVATE },
      { userAgent: AGENTS, allow: '/', disallow: PRIVATE },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
