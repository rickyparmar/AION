import { pathToFileURL } from 'url';
import path from 'path';

// Bypass Next.js Turbopack/Webpack static bundler for native Node ESM imports of PDF/DOCX parsers
const runtimeImport = new Function(
    'specifier',
    'return import(specifier);'
) as <T = Record<string, unknown>>(specifier: string) => Promise<T>;

export interface EphemeralExtractionResult {
    text: string;
    hasText: boolean;
    charCount: number;
    fileName: string;
    mimeType: string;
    extractionFailed: boolean;
    errorReason: string | null;
    _redactFromPersistedLogs: true;
}

const MIN_READABLE_CHARS = 15;

function cleanExtractedText(raw: string): string {
    return raw
        .replace(/[\u0000-\u0008\u000B-\u000C\u000E-\u001F\u007F-\u009F]/g, ' ')
        .replace(/\r\n/g, '\n')
        .replace(/[ \t]{2,}/g, ' ')
        .trim();
}

export async function extractTextFromBuffer(
    buffer: Buffer,
    fileName = 'document',
    mimeType = ''
): Promise<EphemeralExtractionResult> {
    const emptyResult = (reason: string): EphemeralExtractionResult => ({
        text: '',
        hasText: false,
        charCount: 0,
        fileName,
        mimeType,
        extractionFailed: true,
        errorReason: reason,
        _redactFromPersistedLogs: true,
    });

    if (!buffer || buffer.length === 0) {
        return emptyResult('Empty file buffer received.');
    }

    const lowerName = fileName.toLowerCase();
    const lowerMime = mimeType.toLowerCase();
    const isPdf = lowerName.endsWith('.pdf') || lowerMime.includes('pdf');
    const isDocx =
        lowerName.endsWith('.docx') ||
        lowerName.endsWith('.doc') ||
        lowerName.endsWith('.odt') ||
        lowerMime.includes('wordprocessingml') ||
        lowerMime.includes('msword');
    const isText =
        lowerName.endsWith('.txt') ||
        lowerName.endsWith('.md') ||
        lowerName.endsWith('.csv') ||
        lowerMime.startsWith('text/');

    try {
        let extracted = '';

        if (isPdf) {
            const pdfjsRoot = path.join(process.cwd(), 'node_modules', 'pdfjs-dist');
            const pdfjsPath = path.join(pdfjsRoot, 'legacy', 'build', 'pdf.mjs');
            const workerPath = path.join(pdfjsRoot, 'legacy', 'build', 'pdf.worker.mjs');
            const standardFontDir = path.join(pdfjsRoot, 'standard_fonts') + path.sep;

            interface PdfJsModule {
                GlobalWorkerOptions: { workerSrc: string };
                getDocument: (src: Record<string, unknown>) => {
                    promise: Promise<{
                        numPages: number;
                        getPage: (n: number) => Promise<{
                            getTextContent: () => Promise<{ items?: Array<{ str?: string }> }>;
                        }>;
                    }>;
                };
            }

            const pdfjsLib = await runtimeImport<PdfJsModule>(pathToFileURL(pdfjsPath).href);
            pdfjsLib.GlobalWorkerOptions.workerSrc = pathToFileURL(workerPath).href;

            const doc = await pdfjsLib.getDocument({
                data: new Uint8Array(buffer),
                standardFontDataUrl: pathToFileURL(standardFontDir).href,
                verbosity: 0,
            }).promise;

            for (let i = 1; i <= doc.numPages; i++) {
                const page = await doc.getPage(i);
                const tc = await page.getTextContent();
                extracted += (tc.items || []).map((item) => item.str || '').join(' ') + '\n';
            }
        } else if (isDocx) {
            const officePath = path.join(process.cwd(), 'node_modules', 'officeparser', 'dist', 'index.js');
            type ParseOfficeFn = (input: Buffer) => Promise<{ toText?: () => string } | string>;
            interface OfficeParserModule {
                parseOffice?: ParseOfficeFn;
                default?: { parseOffice?: ParseOfficeFn };
            }
            const officeMod = await runtimeImport<OfficeParserModule>(pathToFileURL(officePath).href);
            const parseOffice = officeMod.parseOffice || officeMod.default?.parseOffice;
            if (!parseOffice) {
                throw new Error('officeparser module did not expose parseOffice.');
            }
            const ast = await parseOffice(buffer);
            extracted = typeof ast === 'object' && ast && typeof ast.toText === 'function' ? ast.toText() : String(ast || '');
        } else if (isText) {
            extracted = buffer.toString('utf8');
        } else {
            return emptyResult(`Unsupported file type (${fileName || mimeType || 'unknown'}). Please send a text-based PDF or DOCX.`);
        }

        const cleaned = cleanExtractedText(extracted);
        if (cleaned.length < MIN_READABLE_CHARS) {
            return emptyResult('No selectable text found (likely a scanned image PDF or empty file).');
        }

        const truncated = cleaned.slice(0, 12000);
        return {
            text: truncated,
            hasText: true,
            charCount: truncated.length,
            fileName,
            mimeType,
            extractionFailed: false,
            errorReason: null,
            _redactFromPersistedLogs: true,
        };
    } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Failed to parse document in memory.';
        return emptyResult(msg);
    }
}

export async function downloadTelegramFileToBuffer(
    botToken: string,
    fileId: string
): Promise<{ buffer: Buffer; telegramPath: string }> {
    const metaRes = await fetch(
        `https://api.telegram.org/bot${encodeURIComponent(botToken)}/getFile?file_id=${encodeURIComponent(fileId)}`
    );
    if (!metaRes.ok) {
        const errJson = await metaRes.json().catch(() => ({}));
        throw new Error(`Telegram getFile failed (${metaRes.status}): ${errJson.description || metaRes.statusText}`);
    }
    const metaJson = await metaRes.json();
    const filePath = metaJson?.result?.file_path;
    if (!metaJson?.ok || !filePath) {
        throw new Error('Telegram getFile did not return a valid file_path.');
    }

    const fileRes = await fetch(
        `https://api.telegram.org/file/bot${encodeURIComponent(botToken)}/${filePath}`
    );
    if (!fileRes.ok) {
        throw new Error(`Telegram file download failed (${fileRes.status}): ${fileRes.statusText}`);
    }

    const arrayBuf = await fileRes.arrayBuffer();
    return {
        buffer: Buffer.from(arrayBuf),
        telegramPath: filePath,
    };
}

export async function extractEphemeralResume(params: {
    fileId?: string;
    botToken?: string;
    fileName?: string;
    mimeType?: string;
    inlineBase64?: string;
    inlineText?: string;
    filePath?: string;
}): Promise<EphemeralExtractionResult> {
    const fileName = params.fileName || (params.filePath ? path.basename(params.filePath) : 'resume.pdf');
    const mimeType = params.mimeType || '';

    // 1. Direct inline text (for test/demo runs without binary upload)
    if (typeof params.inlineText === 'string' && params.inlineText.trim().length > 0) {
        const cleaned = cleanExtractedText(params.inlineText);
        if (cleaned.length < MIN_READABLE_CHARS) {
            return {
                text: '',
                hasText: false,
                charCount: 0,
                fileName,
                mimeType,
                extractionFailed: true,
                errorReason: 'Provided text is too short or empty.',
                _redactFromPersistedLogs: true,
            };
        }
        return {
            text: cleaned.slice(0, 12000),
            hasText: true,
            charCount: Math.min(cleaned.length, 12000),
            fileName,
            mimeType,
            extractionFailed: false,
            errorReason: null,
            _redactFromPersistedLogs: true,
        };
    }

    // 2. Transient base64 buffer (held strictly in memory during test)
    if (typeof params.inlineBase64 === 'string' && params.inlineBase64.trim().length > 0) {
        const rawB64 = params.inlineBase64.includes(',')
            ? params.inlineBase64.split(',').pop() || ''
            : params.inlineBase64;
        const buf = Buffer.from(rawB64, 'base64');
        return await extractTextFromBuffer(buf, fileName, mimeType);
    }

    // 3. Telegram getFile in-memory download
    if (params.fileId && !params.fileId.includes('{{')) {
        if (!params.botToken) {
            return {
                text: '',
                hasText: false,
                charCount: 0,
                fileName,
                mimeType,
                extractionFailed: true,
                errorReason: 'Telegram Bot Token is required to download attachment via getFile.',
                _redactFromPersistedLogs: true,
            };
        }
        try {
            const { buffer, telegramPath } = await downloadTelegramFileToBuffer(params.botToken, params.fileId);
            const resolvedName = fileName !== 'resume.pdf' ? fileName : path.basename(telegramPath);
            return await extractTextFromBuffer(buffer, resolvedName, mimeType);
        } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : 'Failed to download Telegram attachment.';
            return {
                text: '',
                hasText: false,
                charCount: 0,
                fileName,
                mimeType,
                extractionFailed: true,
                errorReason: msg,
                _redactFromPersistedLogs: true,
            };
        }
    }

    // 4. Remote HTTPS URL or local path fallback (read-only into memory)
    if (params.filePath && !params.filePath.includes('{{')) {
        const cleanPath = params.filePath.replace(/^"|"$/g, '').trim();
        if (cleanPath.startsWith('http://') || cleanPath.startsWith('https://')) {
            const res = await fetch(cleanPath);
            if (!res.ok) {
                return {
                    text: '',
                    hasText: false,
                    charCount: 0,
                    fileName,
                    mimeType,
                    extractionFailed: true,
                    errorReason: `Failed to fetch remote file (${res.status})`,
                    _redactFromPersistedLogs: true,
                };
            }
            const buf = Buffer.from(await res.arrayBuffer());
            return await extractTextFromBuffer(buf, fileName, res.headers.get('content-type') || mimeType);
        }

        const fs = await import('fs');
        if (fs.existsSync(cleanPath)) {
            const buf = fs.readFileSync(cleanPath);
            return await extractTextFromBuffer(buf, path.basename(cleanPath), mimeType);
        }
    }

    return {
        text: '',
        hasText: false,
        charCount: 0,
        fileName,
        mimeType,
        extractionFailed: true,
        errorReason: 'No readable document attachment or text was provided.',
        _redactFromPersistedLogs: true,
    };
}

/**
 * Strips sensitive/resume text before saving execution summaries or logs to Supabase.
 */
export function redactSensitiveLogPayload(payload: unknown): unknown {
    if (!payload || typeof payload !== 'object') return payload;
    if (Array.isArray(payload)) return payload.map(redactSensitiveLogPayload);

    const record = payload as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(record)) {
        if (k === 'inlineBase64' || k === 'testBase64') {
            out[k] = '[REDACTED_IN_MEMORY]';
        } else if (record._redactFromPersistedLogs && k === 'text') {
            out[k] = '[REDACTED - PROCESSED IN MEMORY ONLY]';
        } else if (v && typeof v === 'object') {
            out[k] = redactSensitiveLogPayload(v);
        } else {
            out[k] = v;
        }
    }
    return out;
}
