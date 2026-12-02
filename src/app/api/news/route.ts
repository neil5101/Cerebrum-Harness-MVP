import { NextRequest, NextResponse } from 'next/server';
import { requireUser, UnauthorizedError } from '@/lib/firebase-admin';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { DEFAULT_CURATED_TOPICS, type CuratedTopicConfig } from '@/lib/news/topics';
import { runDailyNewsCuration } from '@/lib/news/curator';

async function loadActiveTopics(): Promise<CuratedTopicConfig[]> {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from('news_topics')
    .select('slug, label, query_hint, sort_order')
    .eq('is_active', true)
    .order('sort_order', { ascending: true });

  if (data && data.length > 0) {
    return data.map((t) => ({
      slug: t.slug,
      label: t.label,
      queryHint: t.query_hint,
      sortOrder: t.sort_order,
    }));
  }
  return [...DEFAULT_CURATED_TOPICS];
}

export async function GET(req: NextRequest) {
  try {
    await requireUser(req);
    const supabase = getSupabaseAdmin();
    const topics = await loadActiveTopics();

    const { data: latestBrief } = await supabase
      .from('curated_briefs')
      .select('*')
      .eq('status', 'completed')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!latestBrief) {
      return NextResponse.json({ brief: null, spotlight: null, developments: [], topics });
    }

    const { data: rows, error } = await supabase
      .from('curated_headlines')
      .select('*')
      .eq('brief_id', latestBrief.id)
      .order('is_spotlight', { ascending: false })
      .order('rank_order', { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const all = rows ?? [];
    const spotlight = all.find((h) => h.is_spotlight) ?? null;
    const developments = all.filter((h) => !h.is_spotlight);

    return NextResponse.json({ brief: latestBrief, spotlight, developments, topics });
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load news' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireUser(req);
    const topics = await loadActiveTopics();
    const curated = await runDailyNewsCuration(topics);
    const supabase = getSupabaseAdmin();

    const today = new Date().toISOString().slice(0, 10);
    const { data: brief, error: briefErr } = await supabase
      .from('curated_briefs')
      .insert({ brief_date: today, model_id: curated.modelId, status: 'completed' })
      .select('*')
      .single();

    if (briefErr || !brief) {
      return NextResponse.json({ error: briefErr?.message ?? 'Brief insert failed' }, { status: 500 });
    }

    const rows = curated.headlines.map((h) => ({ ...h, brief_id: brief.id }));
    const { error: headErr } = await supabase.from('curated_headlines').insert(rows);
    if (headErr) {
      return NextResponse.json({ error: headErr.message }, { status: 500 });
    }

    const spotlight = rows.find((h) => h.is_spotlight) ?? null;
    const developments = rows.filter((h) => !h.is_spotlight);
    return NextResponse.json({ brief, spotlight, developments, topics });
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to curate headlines' },
      { status: 500 }
    );
  }
}
