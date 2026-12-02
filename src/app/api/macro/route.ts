import { NextRequest, NextResponse } from 'next/server';
import { requireUser, UnauthorizedError } from '@/lib/firebase-admin';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { ALLOWED_REGIONS, parseMacroCalendar, type MacroRegion } from '@/lib/macro/parser';
import { fetchLsegMacroCalendar, isLsegConfigured } from '@/lib/market/lseg';

export async function GET(req: NextRequest) {
  try {
    await requireUser(req);
    const supabase = getSupabaseAdmin();

    const regionParam = req.nextUrl.searchParams.get('region')?.toUpperCase();
    const rangeParam = req.nextUrl.searchParams.get('range') ?? 'week';

    const now = new Date();
    const startOfToday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const endDate =
      rangeParam === 'today'
        ? new Date(startOfToday.getTime() + 24 * 60 * 60 * 1000)
        : new Date(startOfToday.getTime() + 14 * 24 * 60 * 60 * 1000);

    let query = supabase
      .from('macro_events')
      .select('*')
      .gte('release_at', new Date(startOfToday.getTime() - 24 * 60 * 60 * 1000).toISOString())
      .lte('release_at', endDate.toISOString())
      .order('release_at', { ascending: true });

    if (regionParam && ALLOWED_REGIONS.includes(regionParam as MacroRegion)) {
      query = query.eq('region', regionParam);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ events: data ?? [], lsegConfigured: isLsegConfigured() });
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load macro calendar' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser(req);
    const body = (await req.json()) as {
      action?: 'sync_lseg' | 'upload';
      content?: string;
      format?: 'csv' | 'json';
      filename?: string;
    };

    const supabase = getSupabaseAdmin();

    if (body.action === 'sync_lseg') {
      if (!isLsegConfigured()) {
        return NextResponse.json(
          { error: 'LSEG credentials are not configured yet (set LSEG_APP_KEY + LSEG_USERNAME + LSEG_PASSWORD or LSEG_API_KEY).' },
          { status: 400 }
        );
      }
      const events = await fetchLsegMacroCalendar();
      if (events.length > 0) {
        const { error } = await supabase
          .from('macro_events')
          .upsert(events, { onConflict: 'region,event_name,release_at' });
        if (error) {
          return NextResponse.json({ error: error.message }, { status: 500 });
        }
      }
      return NextResponse.json({ imported: events.length, source: 'lseg' });
    }

    if (!body.content || (body.format !== 'csv' && body.format !== 'json')) {
      return NextResponse.json(
        { error: 'Provide { content: string, format: "csv" | "json" } or { action: "sync_lseg" }' },
        { status: 400 }
      );
    }

    const parsed = parseMacroCalendar(body.content, body.format, 'upload');
    if (parsed.events.length === 0) {
      return NextResponse.json(
        { error: 'No valid macro events found in upload.', details: parsed.errors },
        { status: 400 }
      );
    }

    const storagePath = `macro-calendars/${user.uid}/${Date.now()}-${body.filename || `calendar.${body.format}`}`;
    await supabase.storage
      .from('uploads')
      .upload(storagePath, body.content, {
        contentType: body.format === 'json' ? 'application/json' : 'text/csv',
        upsert: true,
      })
      .catch(() => null);

    const { error } = await supabase
      .from('macro_events')
      .upsert(parsed.events, { onConflict: 'region,event_name,release_at' });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      imported: parsed.events.length,
      warnings: parsed.errors,
    });
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update macro calendar' },
      { status: 500 }
    );
  }
}
