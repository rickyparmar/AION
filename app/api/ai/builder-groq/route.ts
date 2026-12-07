import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

const DEFAULT_GROQ_MODEL = 'qwen/qwen3.8-27b';
const FALLBACK_GROQ_MODEL = 'openai/gpt-oss-20b';
const DEPRECATED_MAP: Record<string, string> = {
    'llama-3.3-70b-versatile': DEFAULT_GROQ_MODEL,
    'llama-3.1-8b-instant': FALLBACK_GROQ_MODEL,
    'mixtral-8x7b-32768': FALLBACK_GROQ_MODEL,
    'gemma2-9b-it': FALLBACK_GROQ_MODEL,
};

export async function POST(req: NextRequest) {
    try {
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const apiKey = process.env.GROQ_API_KEY;
        if (!apiKey) {
            return NextResponse.json({ error: 'Platform Groq API key not configured' }, { status: 500 });
        }

        const body = await req.json();
        const requestedModel = body.model || DEFAULT_GROQ_MODEL;
        const model = DEPRECATED_MAP[requestedModel] || requestedModel;
        const messages = Array.isArray(body.messages) ? body.messages : [];
        const requestedMax = Number(body.max_tokens) || 2048;
        const max_tokens = model === 'qwen/qwen3.8-27b' ? Math.min(requestedMax, 900) : Math.min(requestedMax, 4096);

        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ model, messages, max_tokens }),
        });

        if (!res.ok) {
            const errJson = await res.json().catch(() => ({}));
            // Fallback attempt
            const fallbackModel = model === FALLBACK_GROQ_MODEL ? DEFAULT_GROQ_MODEL : FALLBACK_GROQ_MODEL;
            const retryRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${apiKey}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ model: fallbackModel, messages, max_tokens: 1024 }),
            });
            if (!retryRes.ok) {
                return NextResponse.json(
                    { error: errJson.error?.message || res.statusText },
                    { status: res.status }
                );
            }
            const retryData = await retryRes.json();
            return NextResponse.json({ text: retryData.choices?.[0]?.message?.content || '', model: fallbackModel });
        }

        const data = await res.json();
        return NextResponse.json({ text: data.choices?.[0]?.message?.content || '', model });
    } catch (error: any) {
        return NextResponse.json({ error: error.message || 'Groq proxy error' }, { status: 500 });
    }
}
