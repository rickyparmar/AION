import { NextRequest, NextResponse } from 'next/server';
import {
    fetchArxivPapers,
    fetchSecurityAudit,
    fetchMarketPulse,
    fetchGeoClimate,
    fetchSeismicMonitor,
} from '@/lib/workflow/integrations/public-intel';

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { provider, query, maxResults, ecosystem, limit, radiusKm } = body;

        if (provider === 'arxiv_radar') {
            const result = await fetchArxivPapers(query, maxResults);
            return NextResponse.json(result);
        }

        if (provider === 'security_audit') {
            const result = await fetchSecurityAudit(query, ecosystem);
            return NextResponse.json(result);
        }

        if (provider === 'market_pulse') {
            const result = await fetchMarketPulse(query, limit);
            return NextResponse.json(result);
        }

        if (provider === 'geo_climate') {
            const result = await fetchGeoClimate(query);
            return NextResponse.json(result);
        }

        if (provider === 'seismic_monitor') {
            const result = await fetchSeismicMonitor(query, radiusKm);
            return NextResponse.json(result);
        }

        return NextResponse.json({ error: `Unknown intel provider: ${provider}` }, { status: 400 });
    } catch (error: any) {
        console.error('[PUBLIC INTEL API ERROR]', error);
        return NextResponse.json(
            { error: error.message || 'Failed to fetch live public intelligence' },
            { status: 500 }
        );
    }
}
