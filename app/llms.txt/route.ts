import { getSiteData } from '@/lib/data';
import { llmsText } from '@/lib/llms';

export async function GET() {
  const body = await llmsText(await getSiteData());
  return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
}
