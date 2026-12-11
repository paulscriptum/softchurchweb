import { getSiteData } from '@/lib/data';
import { llmsFullText } from '@/lib/llms';

export async function GET() {
  const body = await llmsFullText(await getSiteData());
  return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
}
