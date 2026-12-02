import { NextRequest, NextResponse } from 'next/server';
import { requireUser, UnauthorizedError } from '@/lib/firebase-admin';
import { getSupabaseAdmin } from '@/lib/supabase-admin';
import { CORE_INSTRUMENTS } from '@/lib/market/instruments';
import { fetchAllMarketSnapshots } from '@/lib/market/provider';

export async function GET(req: NextRequest) {
  try {
    await requireUser(req);
    const supabase = getSupabaseAdmin();

    // Fetch latest snapshot per symbol
    const { data, error } = await supabase
      .from('market_snapshots')
      .select('*')
      .order('fetched_at', { ascending: false })
      .limit(100);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const latestBySymbol = new Map<string, (typeof data)[number]>();
    for (const row of data ?? []) {
      if (!latestBySymbol.has(row.symbol)) {
        latestBySymbol.set(row.symbol, row);
      }
    }

    const ordered = CORE_INSTRUMENTS.map((inst) => {
      const existing = latestBySymbol.get(inst.symbol);
      if (existing) return existing;
      return {
        symbol: inst.symbol,
        display_name: inst.displayName,
        asset_class: inst.assetClass,
        price: null,
        change_1d: null,
        change_unit: inst.changeUnit,
        zscore_1y: null,
        lookback_days: 0,
        is_outlier: false,
        is_stale: true,
        provider: 'fallback',
        as_of: null,
        fetched_at: null,
      };
    });

    return NextResponse.json({ snapshots: ordered });
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load markets' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireUser(req);
    const snapshots = await fetchAllMarketSnapshots();
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.from('market_snapshots').insert(snapshots);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ snapshots, refreshedAt: new Date().toISOString() });
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: err.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to refresh markets' },
      { status: 500 }
    );
  }
}
