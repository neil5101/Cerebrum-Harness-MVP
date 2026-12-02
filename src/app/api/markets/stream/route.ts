import { NextRequest } from 'next/server';
import { requireUser } from '@/lib/firebase-admin';
import { fetchAllMarketSnapshots, getActiveMarketProvider } from '@/lib/market/provider';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Server-Sent Events (SSE) live market quote stream.
 * Pushes fresh LSEG (when configured) or Yahoo/FRED snapshots cleanly over HTTP streaming.
 */
export async function GET(req: NextRequest) {
  try {
    await requireUser(req);
  } catch {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const encoder = new TextEncoder();
  const provider = getActiveMarketProvider();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      };

      try {
        const snapshots = await fetchAllMarketSnapshots(provider);
        send('snapshot', {
          provider: provider.name,
          streamedAt: new Date().toISOString(),
          snapshots,
        });
      } catch (err) {
        send('error', { message: err instanceof Error ? err.message : 'Stream error' });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
