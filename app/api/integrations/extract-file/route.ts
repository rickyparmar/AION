import { NextRequest, NextResponse } from 'next/server';
import { extractEphemeralResume } from '@/lib/workflow/integrations/ephemeral-file';

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const result = await extractEphemeralResume({
            fileId: body.fileId,
            botToken: body.botToken || process.env.TELEGRAM_BOT_TOKEN,
            fileName: body.fileName,
            mimeType: body.mimeType,
            inlineBase64: body.inlineBase64,
            inlineText: body.inlineText,
            filePath: body.filePath,
        });
        return NextResponse.json(result);
    } catch (error: unknown) {
        const msg = error instanceof Error ? error.message : 'Extraction error';
        return NextResponse.json(
            {
                text: '',
                hasText: false,
                charCount: 0,
                fileName: 'unknown',
                mimeType: '',
                extractionFailed: true,
                errorReason: msg,
                _redactFromPersistedLogs: true,
            },
            { status: 500 }
        );
    }
}
