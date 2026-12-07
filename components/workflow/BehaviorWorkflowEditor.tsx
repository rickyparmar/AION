'use client';

import { useMemo, useCallback, useState, useEffect } from 'react';
import {
    ReactFlow,
    Background,
    Controls,
    MiniMap,
    ReactFlowProvider,
    useNodesState,
    useEdgesState,
    useReactFlow,
    addEdge,
    reconnectEdge,
    type Node,
    type Edge,
    type Connection,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { cn } from '@/lib/utils';
import { nodeTypes as customNodeTypes, nodeColors, nodeIcons } from '@/components/workflow/NodeComponents';
import { deletableEdgeTypes } from '@/components/workflow/DeletableEdge';
import { Button } from '@/components/ui/button';
import {
    AIAgentConfig, IfElseConfig, SwitchConfig, FilterConfig, ParallelConfig,
    ConditionGroupConfig, RetryConfig, SlackConfig, TelegramConfig,
    NotionConfig, CodeConfig, SetVariableConfig, DelayConfig,
    CRMCaptureConfig, APIConfig, ToolConfig, MemoryConfig, LoopConfig,
    DataScrapingConfig, JSONSearchConfig, StructurizerConfig,
    GoogleCalendarConfig, GoogleGmailConfig, SheetsConfig, DocsConfig,
    DiscordConfig, AIConfig, FormTriggerConfig,
    ArxivRadarConfig, SecurityAuditConfig, MarketPulseConfig, GeoClimateConfig, SeismicMonitorConfig
} from '@/components/workflow/NodeConfigs';
import { Settings, X, Loader2, Zap, Settings2, Trash, Package, ChevronDown, ChevronUp, Save, Check, Plus, ShoppingCart, Search, CreditCard, DollarSign, Sparkles, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';

const nodeTypes = customNodeTypes as any;

export interface NodeCatalogItem {
    id: string;
    type: string;
    label: string;
    category: string;
    description: string;
    price: number;
    importance: number;
    config: any;
}

export const NODE_CATALOG: NodeCatalogItem[] = [
    // ── TRIGGERS (Importance: 4, Add: $7 - $10) ────────────────────────
    { id: 'cron', type: 'trigger', label: 'Schedule', category: 'TRIGGERS', description: 'Run workflow on a cron timer', price: 7.00, importance: 4, config: { integrationId: 'cron', actionId: 'schedule' } },
    { id: 'aion_form', type: 'trigger', label: 'Aion Form', category: 'TRIGGERS', description: 'Trigger from Aion form submission', price: 7.00, importance: 4, config: { integrationId: 'form', actionId: 'on_submission' } },
    { id: 'webhook', type: 'trigger', label: 'Webhook', category: 'TRIGGERS', description: 'Trigger via HTTP webhook POST request', price: 8.00, importance: 4, config: { integrationId: 'webhook', actionId: 'receive' } },
    { id: 'telegram_msg', type: 'trigger', label: 'Telegram Message', category: 'TRIGGERS', description: 'Trigger when a Telegram message arrives', price: 9.00, importance: 4, config: { integrationId: 'telegram', actionId: 'telegram_message' } },
    { id: 'gmail_trigger', type: 'trigger', label: 'Gmail Trigger', category: 'TRIGGERS', description: 'Trigger on new Gmail email', price: 10.00, importance: 4, config: { integrationId: 'google_gmail_trigger', actionId: 'on_new_email' } },

    // ── AI (Importance: 8 - 10, Add: $14 - $20) ─────────────────────────
    { id: 'memory_session', type: 'memory', label: 'Memory Session', category: 'AI', description: 'Session memory context manager', price: 14.00, importance: 8, config: { integrationId: 'memory', actionId: 'session' } },
    { id: 'chat_model', type: 'chat_model', label: 'Chat Model', category: 'AI', description: 'Model connector node (Groq / Gemini / OpenAI)', price: 15.00, importance: 8, config: { integrationId: 'groq', model: 'qwen/qwen3.8-27b' } },
    { id: 'chat_ai', type: 'ai_action', label: 'Chat AI', category: 'AI', description: 'Single prompt LLM text completion', price: 17.00, importance: 9, config: { integrationId: 'google_gemini', model: 'gemini-2.0-flash' } },
    { id: 'ai_agent', type: 'ai_agent', label: 'AI Agent', category: 'AI', description: 'Autonomous LLM agent with tools and memory', price: 20.00, importance: 10, config: { integrationId: 'groq', model: 'qwen/qwen3.8-27b' } },

    // ── SCRAPING (Importance: 6 - 8, Add: $10 - $15) ───────────────────
    { id: 'html_to_markdown', type: 'data_scraping', label: 'HTML to Markdown', category: 'SCRAPING', description: 'Convert raw HTML into clean Markdown', price: 10.00, importance: 6, config: { integrationId: 'data_scraping', actionId: 'html_to_markdown' } },
    { id: 'json_search', type: 'data_scraping', label: 'JSON Search', category: 'SCRAPING', description: 'Query structured JSON data with JSONPath', price: 11.00, importance: 6, config: { integrationId: 'data_scraping', actionId: 'json_search' } },
    { id: 'web_scraper', type: 'data_scraping', label: 'Web Scraper', category: 'SCRAPING', description: 'Scrape text and links from web URLs', price: 13.00, importance: 7, config: { integrationId: 'data_scraping', actionId: 'scrape_url' } },
    { id: 'ai_structurizer', type: 'data_scraping', label: 'AI Structurizer', category: 'SCRAPING', description: 'Extract clean schema fields using LLMs', price: 15.00, importance: 8, config: { integrationId: 'data_scraping', actionId: 'ai_structurizer' } },

    // ── COMMUNICATION (Importance: 5, Add: $9 - $10) ──────────────────
    { id: 'discord', type: 'social_action', label: 'Discord', category: 'COMMUNICATION', description: 'Post message to Discord webhook or channel', price: 9.00, importance: 5, config: { integrationId: 'discord', actionId: 'send_message' } },
    { id: 'slack', type: 'social_action', label: 'Slack', category: 'COMMUNICATION', description: 'Send Slack channel notification', price: 10.00, importance: 5, config: { integrationId: 'slack', actionId: 'send_message' } },

    // ── GOOGLE WORKSPACE (Importance: 7 - 8, Add: $13 - $15) ───────────
    { id: 'google_calendar', type: 'api_action', label: 'Google Calendar', category: 'GOOGLE WORKSPACE', description: 'Create and query calendar events', price: 13.00, importance: 7, config: { integrationId: 'google_calendar', actionId: 'create_event' } },
    { id: 'google_docs', type: 'api_action', label: 'Google Docs', category: 'GOOGLE WORKSPACE', description: 'Create and append documents', price: 14.00, importance: 7, config: { integrationId: 'google_docs', actionId: 'append_text' } },
    { id: 'google_sheets', type: 'api_action', label: 'Google Sheets', category: 'GOOGLE WORKSPACE', description: 'Read and append rows to spreadsheets', price: 15.00, importance: 8, config: { integrationId: 'google_sheets', actionId: 'append_row' } },

    // ── INTELLIGENCE (Importance: 6 - 7, Add: $12 - $14) ────────────────
    { id: 'market_pulse', type: 'api_action', label: 'HN Market Pulse', category: 'INTELLIGENCE', description: 'Live Hacker News startup & developer demand (Free)', price: 12.00, importance: 6, config: { integrationId: 'market_pulse', actionId: 'hn_search' } },
    { id: 'arxiv_radar', type: 'api_action', label: 'ArXiv Research Radar', category: 'INTELLIGENCE', description: 'Live AI & CS preprints from ArXiv.org (Free)', price: 13.00, importance: 7, config: { integrationId: 'arxiv_radar', actionId: 'search_papers' } },
    { id: 'security_audit', type: 'api_action', label: 'OSV Security & GitHub Audit', category: 'INTELLIGENCE', description: 'Live CVE vulnerability scan + GitHub stars (Free)', price: 14.00, importance: 7, config: { integrationId: 'security_audit', actionId: 'scan_package' } },
    { id: 'geo_climate', type: 'api_action', label: 'Live Weather & AQI Radar', category: 'INTELLIGENCE', description: 'Live weather, PM2.5, and US AQI for any city (Free)', price: 13.00, importance: 7, config: { integrationId: 'geo_climate', actionId: 'analyze_city' } },
    { id: 'seismic_monitor', type: 'api_action', label: 'USGS Seismic Disaster Feed', category: 'INTELLIGENCE', description: 'Real-time USGS earthquake feed within radius (Free)', price: 14.00, importance: 7, config: { integrationId: 'seismic_monitor', actionId: 'scan_earthquakes' } },

    // ── LOGIC (Importance: 1 - 2, Add: $5 - $7) ────────────────────────
    { id: 'filter', type: 'logic_gate', label: 'Filter', category: 'LOGIC', description: 'Filter items matching conditions', price: 5.00, importance: 1, config: { integrationId: 'filter', actionId: 'evaluate' } },
    { id: 'merge', type: 'logic_gate', label: 'Merge', category: 'LOGIC', description: 'Combine multiple execution branches', price: 5.00, importance: 1, config: { integrationId: 'merge', actionId: 'join' } },
    { id: 'if_else', type: 'logic_gate', label: 'IF / ELSE', category: 'LOGIC', description: 'Conditional branch routing (True / False)', price: 6.00, importance: 2, config: { integrationId: 'if_else', actionId: 'evaluate' } },
    { id: 'switch', type: 'logic_gate', label: 'Switch', category: 'LOGIC', description: 'Multi-branch pattern matching', price: 6.00, importance: 2, config: { integrationId: 'switch', actionId: 'evaluate' } },
    { id: 'condition_group', type: 'logic_gate', label: 'Condition Group', category: 'LOGIC', description: 'Evaluate AND / OR logical groups', price: 6.00, importance: 2, config: { integrationId: 'condition_group', actionId: 'evaluate' } },
    { id: 'retry', type: 'logic_gate', label: 'Retry', category: 'LOGIC', description: 'Auto-retry failed executions with backoff', price: 6.00, importance: 2, config: { integrationId: 'retry', actionId: 'retry' } },
    { id: 'loop', type: 'logic_gate', label: 'Loop', category: 'LOGIC', description: 'Iterate over arrays or items', price: 7.00, importance: 2, config: { integrationId: 'loop', actionId: 'iterate' } },
    { id: 'parallel', type: 'logic_gate', label: 'Parallel', category: 'LOGIC', description: 'Execute multiple downstream branches', price: 7.00, importance: 2, config: { integrationId: 'parallel', actionId: 'fork' } },

    // ── UTILITY (Importance: 2 - 3, Add: $5 - $9) ──────────────────────
    { id: 'delay_wait', type: 'delay', label: 'Delay / Wait', category: 'UTILITY', description: 'Pause execution for specified duration', price: 5.00, importance: 2, config: { integrationId: 'delay', actionId: 'wait' } },
    { id: 'set_variable', type: 'data_tool', label: 'Set Variable', category: 'UTILITY', description: 'Transform and assign flow variables', price: 5.00, importance: 2, config: { integrationId: 'set_variable', actionId: 'set' } },
    { id: 'crm_capture', type: 'data_tool', label: 'CRM Capture', category: 'UTILITY', description: 'Capture leads & outputs to CRM table', price: 6.00, importance: 3, config: { integrationId: 'crm_capture', actionId: 'save' } },
    { id: 'file_tool', type: 'tool', label: 'File Tool', category: 'UTILITY', description: 'Read local files, PDFs, CSVs, or URLs', price: 7.00, importance: 3, config: { integrationId: 'tool', actionId: 'file_reader' } },
    { id: 'notion', type: 'api_action', label: 'Notion', category: 'UTILITY', description: 'Read & write Notion pages or databases', price: 8.00, importance: 3, config: { integrationId: 'notion', actionId: 'create_page' } },
    { id: 'http_request', type: 'api_action', label: 'HTTP Request', category: 'UTILITY', description: 'Custom REST API fetch / POST / PUT', price: 8.00, importance: 3, config: { integrationId: 'api', actionId: 'request' } },
    { id: 'code_js', type: 'code', label: 'Code (JS)', category: 'UTILITY', description: 'Run custom JavaScript script', price: 9.00, importance: 3, config: { integrationId: 'code', actionId: 'execute' } },
];

const SPECIAL_RF_TYPES = new Set(['if_else', 'switch', 'parallel', 'condition_group', 'retry', 'ai_agent']);

function getRfTypeForCatalogItem(item: NodeCatalogItem): string {
    if (SPECIAL_RF_TYPES.has(item.id)) return item.id;
    if (SPECIAL_RF_TYPES.has(item.type)) return item.type;
    return 'custom';
}

function getCanvasNodeMeta(node: Node): { category: string; importance: number; catalogId: string | null } {
    const nodeData = (node.data as any) || {};
    const cfg = nodeData.config || {};
    const integId = cfg.integrationId;
    const actionId = cfg.actionId;
    const logType = nodeData.type || node.type || '';

    // Keep all triggers in TRIGGERS (importance 4) even if switched to Telegram/Gmail trigger
    if (
        logType === 'trigger' ||
        cfg.originalType === 'trigger' ||
        integId === 'cron' ||
        integId === 'webhook' ||
        integId === 'google_gmail_trigger' ||
        integId === 'form' ||
        integId === 'form_trigger'
    ) {
        const triggerMatch = NODE_CATALOG.find(
            c => c.category === 'TRIGGERS' && c.config.integrationId === integId
        );
        return {
            category: 'TRIGGERS',
            importance: 4,
            catalogId: triggerMatch?.id || (integId === 'form_trigger' ? 'aion_form' : null),
        };
    }

    if (node.type === 'ai_agent' || logType === 'ai_agent' || (logType === 'ai_action' && actionId === 'agent')) {
        return { category: 'AI', importance: 10, catalogId: 'ai_agent' };
    }
    if (logType === 'ai_action') {
        return { category: 'AI', importance: 9, catalogId: 'chat_ai' };
    }
    if (logType === 'chat_model') {
        return { category: 'AI', importance: 8, catalogId: 'chat_model' };
    }
    if (logType === 'memory' || integId === 'memory') {
        return { category: 'AI', importance: 8, catalogId: 'memory_session' };
    }
    if (integId === 'telegram') {
        return { category: 'COMMUNICATION', importance: 5, catalogId: null };
    }
    if (integId === 'google_gmail') {
        return { category: 'GOOGLE WORKSPACE', importance: 8, catalogId: null };
    }

    const exactMatch = NODE_CATALOG.find(
        c => c.config.integrationId === integId && (!actionId || c.config.actionId === actionId)
    ) || NODE_CATALOG.find(c => c.config.integrationId === integId) || NODE_CATALOG.find(c => c.type === logType);

    if (exactMatch) {
        return { category: exactMatch.category, importance: exactMatch.importance, catalogId: exactMatch.id };
    }

    return { category: 'UTILITY', importance: 3, catalogId: null };
}

function getCatalogActionPricing(
    item: NodeCatalogItem,
    replacingNode: Node | null
): { price: number; isFree: boolean; isSameNode: boolean; badgeText: string; reason: string } {
    if (!replacingNode) {
        return {
            price: item.price,
            isFree: false,
            isSameNode: false,
            badgeText: `$${item.price.toFixed(2)}`,
            reason: `Add new ${item.category.toLowerCase()} node`,
        };
    }

    const source = getCanvasNodeMeta(replacingNode);
    const isSameNode = source.catalogId === item.id;

    if (item.category === source.category) {
        return {
            price: 0,
            isFree: true,
            isSameNode,
            badgeText: isSameNode ? 'CURRENT' : 'FREE',
            reason: `Same section (${item.category}) — Free`,
        };
    }

    if (item.importance <= source.importance) {
        return {
            price: 0,
            isFree: true,
            isSameNode: false,
            badgeText: 'FREE',
            reason: `Lower/equal importance than ${source.category} — Free`,
        };
    }

    const diff = item.importance - source.importance;
    const raw = Math.round(((diff / 6) * 7) + (item.price >= 15 ? 1 : 0));
    const upgradePrice = Math.min(8, Math.max(1, raw));

    return {
        price: upgradePrice,
        isFree: false,
        isSameNode: false,
        badgeText: `$${upgradePrice.toFixed(2)}`,
        reason: `Higher importance (${source.category} → ${item.category})`,
    };
}

interface BehaviorWorkflowEditorProps {
    instance: any;
    overrides: Record<string, string>;
    onSaveOverride: (nodeId: string, property: string | null, value: any, updates?: Record<string, any>) => void;
    credentials: Record<string, { isValid: boolean }>;
    userIntegrations: any[];
    onSaveCredential: (key: string, value: string) => void;
    onDisconnectCredential: (key: string) => void;
    onConnectGoogle: () => void;
}

// Re-implementing TriggerConfiguration locally for Behavior tab
function TriggerConfiguration({ node, updateNode, instanceId }: { node: Node, updateNode: (data: any) => void, instanceId: string }) {
    const config = (node.data as any).config || {};
    const data = config.data || {};

    const updateData = (kv: Record<string, unknown>) => {
        updateNode({
            config: {
                ...config,
                data: { ...data, ...kv }
            }
        });
    };

    const isCron = config.integrationId === 'cron';
    const isGmail = config.integrationId === 'google_gmail_trigger';
    const isTelegram = config.integrationId === 'telegram';
    const isWebhook = config.integrationId === 'webhook' || (!isCron && !isGmail && !isTelegram);

    // Calculate webhook URL
    const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
    const webhookUrl = `${baseUrl}/api/webhooks/instance/${instanceId}`;

    return (
        <div className="space-y-3 animate-in fade-in slide-in-from-right-2 duration-200">
            <div className="space-y-1">
                <label className="text-[10px] font-bold text-(--muted-fg) uppercase tracking-tight ml-1">Trigger Type</label>
                <div className="flex bg-(--muted) p-1 rounded-lg gap-1">
                    <button
                        onClick={() => updateNode({ config: { ...config, integrationId: 'cron', actionId: 'schedule' } })}
                        className={cn("flex-1 px-2 py-1.5 rounded-md text-[10px] transition-all", isCron ? "bg-(--card) shadow-sm font-bold border border-(--border)" : "opacity-60")}
                    >
                        Cron
                    </button>
                    <button
                        onClick={() => updateNode({ config: { ...config, integrationId: 'webhook', actionId: 'receive' } })}
                        className={cn("flex-1 px-2 py-1.5 rounded-md text-[10px] transition-all", isWebhook ? "bg-(--card) shadow-sm font-bold border border-(--border)" : "opacity-60")}
                    >
                        Webhook
                    </button>
                    <button
                        onClick={() => updateNode({ config: { ...config, integrationId: 'telegram', actionId: 'telegram_message' } })}
                        className={cn("flex-1 px-2 py-1.5 rounded-md text-[10px] transition-all", isTelegram ? "bg-(--card) shadow-sm font-bold border border-(--border) text-sky-500" : "opacity-60")}
                    >
                        Telegram
                    </button>
                    <button
                        onClick={() => updateNode({ config: { ...config, integrationId: 'google_gmail_trigger', actionId: 'on_new_email' } })}
                        className={cn("flex-1 px-2 py-1.5 rounded-md text-[10px] transition-all flex items-center justify-center gap-1", isGmail ? "bg-(--card) shadow-sm font-bold border border-(--border) text-red-600 dark:text-red-400" : "opacity-60")}
                    >
                        Gmail
                    </button>
                </div>
            </div>

            {isCron && (
                <div className="space-y-2">
                    <div className="space-y-1">
                        <label className="text-[10px] font-bold text-(--muted-fg) uppercase tracking-tight ml-1">Cron Expression</label>
                        <input
                            type="text"
                            placeholder="* * * * *"
                            className="w-full bg-(--muted) border border-(--border) rounded-lg px-3 py-1.5 text-xs font-mono text-(--fg) outline-none focus:ring-1 focus:ring-amber-500"
                            value={(data.cron as string) || '0 * * * *'}
                            onChange={(e) => updateData({ cron: e.target.value })}
                        />
                        <div className="text-[9px] text-amber-600 dark:text-amber-400 font-mono ml-1">
                            Runs: Every hour at minute 0
                        </div>
                    </div>
                </div>
            )}

            {isWebhook && (
                <div className="space-y-2 p-2.5 bg-purple-500/5 border border-purple-500/20 rounded-lg">
                    <div className="space-y-1">
                        <label className="text-[10px] font-bold text-purple-400 uppercase tracking-tight">
                            Test Input / Topic (For Run)
                        </label>
                        <input
                            type="text"
                            placeholder="e.g. langchain, nextjs, pytorch, fastapi"
                            className="w-full bg-(--muted) border border-(--border) rounded-md px-2.5 py-1.5 text-[11px] text-(--fg) outline-none focus:ring-1 focus:ring-purple-500"
                            value={(data.text as string) ?? (data.query as string) ?? ''}
                            onChange={(e) => updateData({ text: e.target.value })}
                        />
                        <p className="text-[9px] text-(--muted-fg)">
                            Enter any technology or package name here before clicking Run Workflow.
                        </p>
                    </div>
                    <div className="space-y-1 pt-1 border-t border-purple-500/10">
                        <label className="text-[9px] font-black text-purple-400/60 uppercase tracking-widest">Webhook URL</label>
                        <div className="flex gap-1">
                            <input readOnly value={webhookUrl} className="flex-1 bg-black/20 border-none rounded px-2 py-1 text-[8px] font-mono text-purple-300" />
                            <button onClick={() => { navigator.clipboard.writeText(webhookUrl); toast.success('URL Copied'); }} className="px-2 py-1 bg-purple-500 rounded text-[8px] font-black text-white">Copy</button>
                        </div>
                    </div>
                </div>
            )}

            {isTelegram && (
                <div className="space-y-3 p-2.5 bg-sky-500/5 border border-sky-500/10 rounded-lg">
                    <div className="space-y-1">
                        <label className="text-[10px] font-bold text-sky-400 uppercase tracking-tight">Bot Token</label>
                        <input
                            type="password"
                            placeholder="123456... BotFather Token"
                            className="w-full bg-(--muted) border border-(--border) rounded-md px-2.5 py-1.5 text-[11px] text-(--fg) outline-none focus:ring-1 focus:ring-sky-500"
                            value={(data.botToken as string) || ''}
                            onChange={(e) => updateData({ botToken: e.target.value })}
                        />
                    </div>
                    
                    <div className="space-y-1 pt-1 border-t border-sky-500/10">
                         <label className="text-[9px] font-black text-sky-400/60 uppercase tracking-widest">Webhook URL</label>
                         <div className="flex gap-1">
                            <input readOnly value={webhookUrl} className="flex-1 bg-black/20 border-none rounded px-2 py-1 text-[8px] font-mono text-sky-300" />
                            <button onClick={() => { navigator.clipboard.writeText(webhookUrl); toast.success('URL Copied'); }} className="px-2 py-1 bg-sky-500 rounded text-[8px] font-black text-white">Copy</button>
                         </div>
                    </div>

                    <Button size="sm" className="w-full h-8 text-xs bg-sky-500 hover:bg-sky-600 text-white gap-2" onClick={() => toast.success('Webhook synced via background API')}>
                        <Zap className="w-3 h-3" />
                        Sync Bot Webhook
                    </Button>
                </div>
            )}
        </div>
    );
}

export function BehaviorWorkflowEditor({ instance, overrides, onSaveOverride,    credentials,
    userIntegrations,
    onSaveCredential,
    onDisconnectCredential,
    onConnectGoogle
}: BehaviorWorkflowEditorProps) {
    const workflow = instance?.listing?.workflow || { nodes: [], edges: [] };
    
    // Merge overrides and manage integration auto-binding (visual only)
    const automationId = instance?.id || instance?.listing?.id || 'default';
    const containerStorageKey = `workflow_container_${automationId}`;
    const edgesStorageKey = `workflow_edges_${automationId}`;
    const nodesStorageKey = `workflow_nodes_${automationId}`;

    const initialNodes = useMemo(() => {
        const baseNodes = (workflow.nodes || []).map((n: any) => {
            const config = { ...(n.data?.config || n.config || {}) };
            const data = { ...(config.data || {}) };
            
            // Apply overrides
            Object.keys(overrides).forEach(key => {
                if (key.startsWith(`${n.id}.`)) {
                    const prop = key.split('.')[1];
                    let val = overrides[key];
                    if (typeof val === 'string' && (val.startsWith('{') || val.startsWith('['))) {
                        try { val = JSON.parse(val); } catch(e) {}
                    }
                    data[prop] = val;
                    config[prop] = val;
                }
            });

            // Auto-bind managed keys visually if needed
            const isManaged = instance?.pricing_tier === 'managed';
            if (isManaged && (config.integrationId === 'groq' || config.integrationId === 'google_gemini')) {
                data.apiKey = 'managed-by-aion-platform';
            } else if (config.integrationId && credentials[config.integrationId]?.isValid) {
                data.apiKey = '••••••••••••••••••••••••';
            } else if (config.integrationId && (config.integrationId === 'openai' || config.integrationId === 'anthropic' || config.integrationId === 'groq' || config.integrationId === 'google_gemini' || config.integrationId === 'openrouter')) {
                data.apiKey = '';
            }

            if (config.integrationId === 'telegram') {
                if (credentials['telegram']?.isValid) {
                    data.botToken = '••••••••••••••••••••••••';
                } else {
                    if (!overrides[`${n.id}.botToken`]) data.botToken = '';
                }
                if (!overrides[`${n.id}.chatId`]) data.chatId = '';
            }

            config.data = data;

            const rfType = config.rfType || 'custom';
            const logType = config.originalType || n.type || n.data?.type || 'custom';

            return {
                id: n.id,
                type: rfType,
                position: { x: n.position_x || n.position?.x || 0, y: n.position_y || n.position?.y || 0 },
                data: { 
                    ...n.data, 
                    config, 
                    label: n.label || n.data?.label, 
                    type: logType,
                    instanceId: instance?.id 
                },
                draggable: true,
                selectable: true,
            };
        });

        if (typeof window !== 'undefined') {
            try {
                const saved = localStorage.getItem(nodesStorageKey);
                if (saved) {
                    const parsed = JSON.parse(saved);
                    if (Array.isArray(parsed)) {
                        return parsed;
                    }
                }
            } catch (e) {
                console.error('Failed to parse saved nodes:', e);
            }
        }

        const workflowNodesOverride = overrides['workflow_nodes'] ?? overrides[`${automationId}.workflow_nodes`];
        if (workflowNodesOverride) {
            try {
                const parsed = typeof workflowNodesOverride === 'string' ? JSON.parse(workflowNodesOverride) : workflowNodesOverride;
                if (Array.isArray(parsed)) {
                    return parsed;
                }
            } catch (e) {}
        }

        return baseNodes;
    }, [workflow.nodes, overrides, automationId, instance?.id, instance?.pricing_tier, credentials, nodesStorageKey]);

    const initialEdges = useMemo(() => {
        if (typeof window !== 'undefined') {
            try {
                const saved = localStorage.getItem(edgesStorageKey);
                if (saved) {
                    const parsed = JSON.parse(saved);
                    if (Array.isArray(parsed)) return parsed;
                }
            } catch (e) {
                console.error('Failed to parse saved edges:', e);
            }
        }

        const workflowEdgesOverride = overrides['workflow_edges'] ?? overrides[`${automationId}.workflow_edges`];
        if (workflowEdgesOverride) {
            try {
                const parsed = typeof workflowEdgesOverride === 'string' ? JSON.parse(workflowEdgesOverride) : workflowEdgesOverride;
                if (Array.isArray(parsed)) return parsed;
            } catch (e) {}
        }

        return (workflow.edges || []).map((e: any) => {
            let sH = e.sourceHandle || e.source_handle;
            let tH = e.targetHandle || e.target_handle;

            if (!sH && e.label && typeof e.label === 'string' && e.label.startsWith('{')) {
                try {
                    const parsed = JSON.parse(e.label);
                    if (parsed.__is_handle_data) {
                        sH = parsed.sourceHandle;
                        tH = parsed.targetHandle;
                    }
                } catch (err) {
                    console.error('Failed to parse edge label JSON:', err);
                }
            }

            return {
                id: e.id,
                source: e.source || e.source_node_id,
                target: e.target || e.target_node_id,
                sourceHandle: sH,
                targetHandle: tH,
                animated: true,
                style: { stroke: '#a855f7', strokeWidth: 2 }
            };
        });
    }, [workflow.edges, edgesStorageKey, overrides, automationId]);

    const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
    const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
    const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

    const [containerNodeIds, setContainerNodeIds] = useState<string[]>(() => {
        if (typeof window === 'undefined') return [];
        try {
            const saved = localStorage.getItem(containerStorageKey);
            return saved ? JSON.parse(saved) : [];
        } catch (e) {
            return [];
        }
    });

    const [isContainerOpen, setIsContainerOpen] = useState(true);

    // Node Marketplace Catalog, Replace & Purchase State
    const [isCatalogOpen, setIsCatalogOpen] = useState(false);
    const [replacingNodeId, setReplacingNodeId] = useState<string | null>(null);
    const [catalogSearch, setCatalogSearch] = useState('');
    const [catalogCategory, setCatalogCategory] = useState('ALL');
    const [selectedBuyNode, setSelectedBuyNode] = useState<NodeCatalogItem | null>(null);
    const [isProcessingPayment, setIsProcessingPayment] = useState(false);
    const [walletBalance, setWalletBalance] = useState<number>(50.00);

    const replacingNode = useMemo(
        () => (replacingNodeId ? nodes.find(n => n.id === replacingNodeId) || null : null),
        [replacingNodeId, nodes]
    );

    const handleBuyAndDeployNode = useCallback((item: NodeCatalogItem) => {
        const pricing = getCatalogActionPricing(item, replacingNode);
        if (!pricing.isFree && walletBalance < pricing.price) {
            toast.error(`Insufficient wallet balance ($${walletBalance.toFixed(2)}). Need $${pricing.price.toFixed(2)}.`);
            return;
        }

        setIsProcessingPayment(true);
        setTimeout(() => {
            const newId = `node-${item.id}-${Date.now()}`;
            const rfType = getRfTypeForCatalogItem(item);
            const logicalType = item.id === 'ai_agent' ? 'ai_action' : item.type;

            if (replacingNode) {
                const oldLabel = (replacingNode.data as any)?.label || replacingNode.id;
                const updatedNode: Node = {
                    id: newId,
                    type: rfType,
                    position: { ...replacingNode.position },
                    data: {
                        label: item.label,
                        type: logicalType,
                        config: {
                            ...item.config,
                            label: item.label,
                            rfType,
                            originalType: logicalType,
                            data: {},
                        },
                        instanceId: instance?.id,
                    },
                    draggable: true,
                    selectable: true,
                };

                const updatedNodes = nodes.map(n => (n.id === replacingNode.id ? updatedNode : n));
                const updatedEdges = edges.map(e => {
                    if (e.source !== replacingNode.id && e.target !== replacingNode.id) return e;
                    const remapped = {
                        ...e,
                        source: e.source === replacingNode.id ? newId : e.source,
                        target: e.target === replacingNode.id ? newId : e.target,
                    };
                    if (e.source === replacingNode.id && rfType !== replacingNode.type) {
                        delete (remapped as any).sourceHandle;
                    }
                    if (e.target === replacingNode.id && rfType !== replacingNode.type) {
                        delete (remapped as any).targetHandle;
                    }
                    return remapped;
                });

                setNodes(updatedNodes);
                setEdges(updatedEdges);

                if (containerNodeIds.includes(replacingNode.id)) {
                    const updatedContainer = containerNodeIds.map(id => (id === replacingNode.id ? newId : id));
                    setContainerNodeIds(updatedContainer);
                    try {
                        localStorage.setItem(containerStorageKey, JSON.stringify(updatedContainer));
                    } catch (e) {}
                }

                try {
                    localStorage.setItem(nodesStorageKey, JSON.stringify(updatedNodes));
                    localStorage.setItem(edgesStorageKey, JSON.stringify(updatedEdges));
                } catch (e) {}

                onSaveOverride(automationId, null, null, {
                    workflow_nodes: JSON.stringify(updatedNodes),
                    workflow_edges: JSON.stringify(updatedEdges),
                });

                if (!pricing.isFree) {
                    setWalletBalance(prev => Number((prev - pricing.price).toFixed(2)));
                }
                setSelectedNodeId(newId);
                toast.success(
                    pricing.isFree
                        ? `🔄 Replaced "${oldLabel}" with "${item.label}" (Free)`
                        : `🔄 Upgraded "${oldLabel}" → "${item.label}" ($${pricing.price.toFixed(2)})`
                );
            } else {
                const newNode: Node = {
                    id: newId,
                    type: rfType,
                    position: {
                        x: 280 + Math.floor(Math.random() * 80 - 40),
                        y: 180 + Math.floor(Math.random() * 80 - 40),
                    },
                    data: {
                        label: item.label,
                        type: logicalType,
                        config: {
                            ...item.config,
                            label: item.label,
                            rfType,
                            originalType: logicalType,
                            data: {},
                        },
                        instanceId: instance?.id,
                    },
                    draggable: true,
                    selectable: true,
                };

                const updatedNodes = [...nodes, newNode];
                setNodes(updatedNodes);
                try {
                    localStorage.setItem(nodesStorageKey, JSON.stringify(updatedNodes));
                } catch (e) {}
                onSaveOverride(automationId, 'workflow_nodes', JSON.stringify(updatedNodes));

                if (!pricing.isFree) {
                    setWalletBalance(prev => Number((prev - pricing.price).toFixed(2)));
                }
                toast.success(`🎉 Purchased & deployed "${item.label}" ($${pricing.price.toFixed(2)})!`);
            }

            setIsProcessingPayment(false);
            setSelectedBuyNode(null);
            setIsCatalogOpen(false);
            setReplacingNodeId(null);
        }, 600);
    }, [
        replacingNode,
        walletBalance,
        nodes,
        edges,
        containerNodeIds,
        containerStorageKey,
        nodesStorageKey,
        edgesStorageKey,
        automationId,
        onSaveOverride,
        instance?.id,
        setNodes,
        setEdges,
    ]);

    useEffect(() => {
        if (typeof window === 'undefined') return;
        try {
            const saved = localStorage.getItem(containerStorageKey);
            setContainerNodeIds(saved ? JSON.parse(saved) : []);
        } catch (e) {
            setContainerNodeIds([]);
        }
    }, [containerStorageKey]);

    const toggleContainerNode = useCallback((nodeId: string) => {
        setContainerNodeIds(prev => {
            const exists = prev.includes(nodeId);
            const updated = exists ? prev.filter(id => id !== nodeId) : [...prev, nodeId];
            try {
                localStorage.setItem(containerStorageKey, JSON.stringify(updated));
            } catch (e) {
                console.error('Failed to save container state:', e);
            }
            const targetNode = nodes.find(n => n.id === nodeId);
            const nodeLabel = (targetNode?.data as any)?.label || nodeId;
            if (exists) {
                toast.success(`"${nodeLabel}" removed from container`);
            } else {
                toast.success(`"${nodeLabel}" moved to container`);
            }
            return updated;
        });
    }, [containerStorageKey, nodes]);

    const displayNodes = useMemo(() => {
        return nodes
            .filter(n => !containerNodeIds.includes(n.id))
            .map(n => ({
                ...n,
                data: {
                    ...n.data,
                    isInContainer: false
                }
            }));
    }, [nodes, containerNodeIds]);

    const displayEdges = useMemo(() => {
        return edges.filter(e => !containerNodeIds.includes(e.source) && !containerNodeIds.includes(e.target));
    }, [edges, containerNodeIds]);

    const containedNodes = useMemo(() => {
        return nodes.filter(n => containerNodeIds.includes(n.id));
    }, [nodes, containerNodeIds]);

    const onNodeClick = useCallback((_: React.MouseEvent, node: Node) => {
        setSelectedNodeId(node.id);
    }, []);

    const onConnect = useCallback(
        (params: Connection) => {
            setEdges((eds) => {
                const updated = addEdge({
                    ...params,
                    id: `e-${params.source}-${params.sourceHandle || 'def'}-${params.target}-${params.targetHandle || 'def'}-${Date.now()}`,
                    animated: true,
                    style: { stroke: '#a855f7', strokeWidth: 2 }
                }, eds);
                try {
                    localStorage.setItem(edgesStorageKey, JSON.stringify(updated));
                } catch (e) {}
                onSaveOverride(automationId, 'workflow_edges', JSON.stringify(updated));
                return updated;
            });
            toast.success('Connection created');
        },
        [setEdges, edgesStorageKey, automationId, onSaveOverride]
    );

    const onReconnect = useCallback(
        (oldEdge: Edge, newConnection: Connection) => {
            setEdges((els) => {
                const updated = reconnectEdge(oldEdge, newConnection, els);
                try {
                    localStorage.setItem(edgesStorageKey, JSON.stringify(updated));
                } catch (e) {}
                onSaveOverride(automationId, 'workflow_edges', JSON.stringify(updated));
                return updated;
            });
            toast.success('Connection reconnected');
        },
        [setEdges, edgesStorageKey, automationId, onSaveOverride]
    );

    const onEdgeClick = useCallback(
        (_: React.MouseEvent, edge: Edge) => {
            if (confirm('Disconnect this edge connection?')) {
                setEdges((eds) => {
                    const updated = eds.filter((e) => e.id !== edge.id);
                    try {
                        localStorage.setItem(edgesStorageKey, JSON.stringify(updated));
                    } catch (e) {}
                    onSaveOverride(automationId, 'workflow_edges', JSON.stringify(updated));
                    return updated;
                });
                toast.success('Edge disconnected & removed');
            }
        },
        [setEdges, edgesStorageKey, automationId, onSaveOverride]
    );

    const handleSaveWorkflow = useCallback(() => {
        try {
            localStorage.setItem(edgesStorageKey, JSON.stringify(edges));
            localStorage.setItem(nodesStorageKey, JSON.stringify(nodes));
            onSaveOverride(automationId, null, null, {
                workflow_nodes: JSON.stringify(nodes),
                workflow_edges: JSON.stringify(edges),
            });
            toast.success('Workflow layout & edge connections saved!');
        } catch (e) {
            console.error('Failed to save workflow:', e);
            toast.error('Failed to save workflow');
        }
    }, [edges, nodes, edgesStorageKey, nodesStorageKey, automationId, onSaveOverride]);

    const handleDeleteNode = useCallback((nodeId: string) => {
        const targetNode = nodes.find(n => n.id === nodeId);
        const nodeLabel = (targetNode?.data as any)?.label || nodeId;

        if (!confirm(`Are you sure you want to delete "${nodeLabel}" from this workflow?`)) return;

        const updatedNodes = nodes.filter(n => n.id !== nodeId);
        const updatedEdges = edges.filter(e => e.source !== nodeId && e.target !== nodeId);

        setNodes(updatedNodes);
        setEdges(updatedEdges);

        try {
            localStorage.setItem(nodesStorageKey, JSON.stringify(updatedNodes));
            localStorage.setItem(edgesStorageKey, JSON.stringify(updatedEdges));
        } catch (e) {}

        onSaveOverride(automationId, null, null, {
            workflow_nodes: JSON.stringify(updatedNodes),
            workflow_edges: JSON.stringify(updatedEdges),
        });

        if (selectedNodeId === nodeId) {
            setSelectedNodeId(null);
        }

        toast.success(`🗑️ Deleted "${nodeLabel}" from workflow`);
    }, [nodes, edges, nodesStorageKey, edgesStorageKey, automationId, onSaveOverride, selectedNodeId, setNodes, setEdges]);

    const selectedNode = nodes.find(n => n.id === selectedNodeId) || null;

    const updateNodeConfig = useCallback((newData: any) => {
        if (!selectedNodeId) return;
        
        // This simulates saving overrides for the specific properties changed
        const newConfig = newData.config || {};
        const newDataPayload = newConfig.data || {};
        
        // Find what changed and call onSaveOverride or onSaveCredential
        if (newData.label !== undefined && newData.label !== selectedNode?.data?.label) {
            onSaveOverride(selectedNodeId, 'label', newData.label);
        }

        const oldNode = nodes.find(n => n.id === selectedNodeId);
        const oldDataPayload = (oldNode?.data as any)?.config?.data || {};
        const oldConfigPayload = (oldNode?.data as any)?.config || {};
        
        Object.keys(newDataPayload).forEach(key => {
            const newVal = newDataPayload[key];
            const oldVal = oldDataPayload[key];
            
            // Compare stringified versions for objects/arrays
            const isChanged = typeof newVal === 'object' 
                ? JSON.stringify(newVal) !== JSON.stringify(oldVal)
                : newVal !== oldVal;

            if (isChanged) {
                if (key === 'apiKey' || key === 'botToken') {
                    const integId = newConfig.integrationId || oldConfigPayload.integrationId || 'telegram';
                    if (newVal) {
                        onSaveCredential(integId, String(newVal));
                    } else {
                        onDisconnectCredential(integId);
                    }
                } else {
                    const strVal = typeof newVal === 'object' ? JSON.stringify(newVal) : String(newVal);
                    onSaveOverride(selectedNodeId, key, strVal);
                }
            }
        });

        if (newConfig.integrationId !== oldConfigPayload.integrationId) {
            onSaveOverride(selectedNodeId, 'integrationId', newConfig.integrationId);
            if (newConfig.integrationId === 'groq') onSaveOverride(selectedNodeId, 'model', 'qwen/qwen3.8-27b');
            if (newConfig.integrationId === 'google_gemini') onSaveOverride(selectedNodeId, 'model', 'gemini-2.0-flash');
            if (newConfig.integrationId === 'openai') onSaveOverride(selectedNodeId, 'model', 'gpt-4o-mini');
        }

        Object.keys(newConfig).forEach(key => {
            const newVal = newConfig[key];
            const oldVal = (oldNode?.data as any)?.config?.[key];
            const isChanged = typeof newVal === 'object' 
                ? JSON.stringify(newVal) !== JSON.stringify(oldVal)
                : newVal !== oldVal;

            if (key !== 'data' && isChanged) {
                const strVal = typeof newVal === 'object' ? JSON.stringify(newVal) : String(newVal);
                onSaveOverride(selectedNodeId, key, strVal);
            }
        });

        // Optimistically update locally
        setNodes(nds => nds.map(n => 
            n.id === selectedNodeId 
            ? { ...n, data: { ...n.data, ...newData } as any }
            : n
        ));
    }, [selectedNodeId, nodes, onSaveOverride, setNodes]);

    return (
        <ReactFlowProvider>
            <div className="flex h-[600px] bg-(--bg) rounded-2xl overflow-hidden border border-(--border) shadow-xl relative dark">
                <div className="flex-1 relative">
                    <ReactFlow
                        nodes={displayNodes}
                        edges={displayEdges}
                        onNodesChange={onNodesChange}
                        onEdgesChange={onEdgesChange}
                        onConnect={onConnect}
                        onReconnect={onReconnect}
                        onEdgeClick={onEdgeClick}
                        onNodeClick={onNodeClick}
                        onEdgesDelete={(deletedEdges) => {
                            const deletedIds = new Set(deletedEdges.map((de) => de.id));
                            const remaining = edges.filter((ed) => !deletedIds.has(ed.id));
                            try {
                                localStorage.setItem(edgesStorageKey, JSON.stringify(remaining));
                            } catch {
                                // ignore storage errors
                            }
                            onSaveOverride(automationId, 'workflow_edges', JSON.stringify(remaining));
                            toast.success('Edge disconnected');
                        }}
                        onNodesDelete={(nodesToDelete) => nodesToDelete.forEach(n => handleDeleteNode(n.id))}
                        deleteKeyCode={['Backspace', 'Delete']}
                        nodeTypes={nodeTypes}
                        edgeTypes={deletableEdgeTypes}
                        nodesDraggable={true}
                        nodesConnectable={true}
                        edgesReconnectable={true}
                        elementsSelectable={true}
                        panOnScroll
                        fitView
                        className="bg-(--bg)"
                    >
                        <Background color="rgba(255,255,255,0.05)" gap={16} size={1} />
                        <Controls className="fill-white bg-(--card) border-(--border)" />
                    </ReactFlow>

                    {/* Top-Right Save Workflow Button */}
                    <div className="absolute top-3 right-3 z-20">
                        <Button
                            type="button"
                            onClick={handleSaveWorkflow}
                            className="bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs px-3.5 py-1.5 rounded-lg shadow-lg flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                        >
                            <Save className="w-3.5 h-3.5" />
                            Save Workflow
                        </Button>
                    </div>

                    {/* Top-Left Container Box */}
                    <div className="absolute top-3 left-3 z-20 w-72 bg-(--card)/95 backdrop-blur-md border border-(--border) rounded-xl shadow-2xl overflow-hidden transition-all duration-300">
                        <div 
                            onClick={() => setIsContainerOpen(!isContainerOpen)}
                            className="px-3 py-2 bg-(--muted)/40 hover:bg-(--muted)/60 flex items-center justify-between cursor-pointer border-b border-(--border)/60 select-none"
                        >
                            <div className="flex items-center gap-2">
                                <div className="p-1 rounded-md bg-purple-500/10 text-purple-400">
                                    <Package className="w-3.5 h-3.5" />
                                </div>
                                <span className="text-xs font-bold text-(--fg)">Container</span>
                                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black bg-purple-500/20 text-purple-300">
                                    {containedNodes.length} {containedNodes.length === 1 ? 'node' : 'nodes'}
                                </span>
                            </div>
                            <button className="text-(--muted-fg) hover:text-(--fg) p-0.5">
                                {isContainerOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                            </button>
                        </div>

                        {isContainerOpen && (
                            <div className="p-2 max-h-60 overflow-y-auto space-y-1.5 custom-scrollbar bg-(--bg)/30">
                                {containedNodes.length === 0 ? (
                                    <div className="py-4 text-center text-(--muted-fg)">
                                        <Package className="w-6 h-6 mx-auto mb-1 opacity-40" />
                                        <p className="text-[10px] font-medium">Container is empty</p>
                                        <p className="text-[8px] opacity-70 mt-0.5">Click "Move to Container" in any node's settings to place it here.</p>
                                    </div>
                                ) : (
                                    containedNodes.map(n => {
                                        const nData = n.data as any;
                                        const nType = nData.type || 'custom';
                                        const nColors = nodeColors[nType] || nodeColors.input;
                                        const NIcon = nodeIcons[nType] || Settings2;
                                        const isSelected = selectedNodeId === n.id;

                                        return (
                                            <div 
                                                key={n.id}
                                                className={cn(
                                                    "flex items-center justify-between p-2 rounded-lg border transition-all text-left",
                                                    isSelected 
                                                        ? "bg-purple-500/10 border-purple-500/40" 
                                                        : "bg-(--card) border-(--border)/80 hover:border-purple-500/30 hover:bg-(--muted)/50"
                                                )}
                                            >
                                                <button 
                                                    onClick={() => setSelectedNodeId(n.id)}
                                                    className="flex items-center gap-2 min-w-0 flex-1 text-left"
                                                >
                                                    <div className={cn("p-1 rounded shrink-0", nColors.bg)}>
                                                        <NIcon className={cn("w-3 h-3", nColors.icon)} />
                                                    </div>
                                                    <div className="min-w-0 flex-1">
                                                        <p className="text-[11px] font-semibold text-(--fg) truncate leading-tight">
                                                            {nData.label || n.id}
                                                        </p>
                                                        <p className="text-[8px] text-(--muted-fg) uppercase font-medium truncate">
                                                            {nType.replace('_', ' ')}
                                                        </p>
                                                    </div>
                                                </button>
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        toggleContainerNode(n.id);
                                                    }}
                                                    className="p-1 rounded text-(--muted-fg) hover:text-emerald-400 hover:bg-emerald-500/10 transition-colors ml-1"
                                                    title="Restore to Workflow Canvas"
                                                >
                                                    <X className="w-3 h-3" />
                                                </button>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        )}
                        {/* Left Side ADD Button Below Container */}
                        <div className="p-2 border-t border-(--border)/60 bg-(--card)/95 backdrop-blur-md">
                            <button
                                type="button"
                                onClick={() => {
                                    setReplacingNodeId(null);
                                    setCatalogSearch('');
                                    setCatalogCategory('ALL');
                                    setIsCatalogOpen(true);
                                }}
                                className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-lg text-xs font-bold transition-all shadow-md active:scale-95 cursor-pointer"
                            >
                                <Plus className="w-4 h-4" />
                                <ShoppingCart className="w-3.5 h-3.5" />
                                <span>ADD NODE </span>
                            </button>
                        </div>
                    </div>

                    {/* Node Store Catalog Drawer / Modal */}
                    {isCatalogOpen && (
                        <div className="absolute inset-0 z-30 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
                            <div className="bg-(--card) border border-(--border) rounded-2xl w-full max-w-2xl max-h-[540px] flex flex-col shadow-2xl overflow-hidden">
                                {/* Drawer Header */}
                                <div className="px-5 py-4 border-b border-(--border) flex items-center justify-between bg-(--muted)/30">
                                    <div className="flex items-center gap-2.5">
                                        <div className={cn(
                                            "p-2 rounded-xl",
                                            replacingNode ? "bg-sky-500/10 text-sky-400" : "bg-emerald-500/10 text-emerald-400"
                                        )}>
                                            {replacingNode ? <RefreshCw className="w-5 h-5" /> : <ShoppingCart className="w-5 h-5" />}
                                        </div>
                                        <div>
                                            <h3 className="text-sm font-black text-(--fg) uppercase tracking-wider">
                                                {replacingNode
                                                    ? `Replace Node: ${(replacingNode.data as any)?.label || replacingNode.id}`
                                                    : 'Node Store & Catalog'}
                                            </h3>
                                            <p className="text-[10px] text-(--muted-fg)">
                                                {replacingNode
                                                    ? `Current section: ${getCanvasNodeMeta(replacingNode).category} · Same section or lower importance is FREE · Higher tier is $1 – $8`
                                                    : 'Browse, buy, and add creator nodes to your workflow layout ($5 – $20)'}
                                            </p>
                                        </div>
                                    </div>
                                    <button 
                                        onClick={() => {
                                            setIsCatalogOpen(false);
                                            setReplacingNodeId(null);
                                        }}
                                        className="p-1.5 rounded-lg text-(--muted-fg) hover:text-(--fg) hover:bg-(--muted) transition-colors"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                </div>

                                {/* Controls: Search & Category Filter */}
                                <div className="p-3 border-b border-(--border) space-y-2 bg-(--muted)/20">
                                    <div className="relative">
                                        <Search className="w-4 h-4 text-(--muted-fg) absolute left-3 top-2.5" />
                                        <input 
                                            type="text"
                                            placeholder="Search nodes (e.g. AI Agent, Web Scraper, Code, Discord)..."
                                            value={catalogSearch}
                                            onChange={(e) => setCatalogSearch(e.target.value)}
                                            className="w-full bg-(--muted) border border-(--border) rounded-xl pl-9 pr-3 py-2 text-xs text-(--fg) outline-none focus:ring-1 focus:ring-emerald-500"
                                        />
                                    </div>

                                    {/* Category Filter Pills */}
                                    <div className="flex gap-1.5 overflow-x-auto custom-scrollbar pb-1 text-[10px] font-bold">
                                        {['ALL', 'TRIGGERS', 'AI', 'INTELLIGENCE', 'SCRAPING', 'COMMUNICATION', 'GOOGLE WORKSPACE', 'LOGIC', 'UTILITY'].map(cat => (
                                            <button
                                                key={cat}
                                                onClick={() => setCatalogCategory(cat)}
                                                className={cn(
                                                    "px-2.5 py-1 rounded-lg transition-all shrink-0 uppercase tracking-tight",
                                                    catalogCategory === cat 
                                                        ? "bg-emerald-500 text-white shadow-sm" 
                                                        : "bg-(--muted) text-(--muted-fg) hover:text-(--fg)"
                                                )}
                                            >
                                                {cat}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Catalog Node Grid */}
                                <div className="p-4 overflow-y-auto custom-scrollbar grid grid-cols-2 gap-3 flex-1">
                                    {NODE_CATALOG
                                        .filter(item => {
                                            const matchesCat = catalogCategory === 'ALL' || item.category === catalogCategory;
                                            const matchesQuery = !catalogSearch || 
                                                item.label.toLowerCase().includes(catalogSearch.toLowerCase()) || 
                                                item.description.toLowerCase().includes(catalogSearch.toLowerCase());
                                            return matchesCat && matchesQuery;
                                        })
                                        .map(item => {
                                            const colors = nodeColors[item.type] || nodeColors.input;
                                            const IconComp = nodeIcons[item.type] || Settings2;
                                            const pricing = getCatalogActionPricing(item, replacingNode);

                                            return (
                                                <div 
                                                    key={item.id}
                                                    className={cn(
                                                        "p-3 bg-(--muted)/30 border rounded-xl flex flex-col justify-between transition-all group",
                                                        pricing.isSameNode
                                                            ? "border-(--border)/50 opacity-60"
                                                            : "border-(--border) hover:border-emerald-500/40 hover:bg-(--muted)/60"
                                                    )}
                                                >
                                                    <div className="space-y-2">
                                                        <div className="flex items-center justify-between">
                                                            <div className="flex items-center gap-2">
                                                                <div className={cn("p-1.5 rounded-lg", colors.bg)}>
                                                                    <IconComp className={cn("w-4 h-4", colors.icon)} />
                                                                </div>
                                                                <div>
                                                                    <h4 className="text-xs font-bold text-(--fg) group-hover:text-emerald-400 transition-colors">
                                                                        {item.label}
                                                                    </h4>
                                                                    <span className="text-[8px] font-black uppercase text-(--muted-fg) tracking-wider">
                                                                        {item.category}
                                                                    </span>
                                                                </div>
                                                            </div>

                                                            {/* Price Badge */}
                                                            <span className={cn(
                                                                "px-2 py-0.5 rounded-full text-[10px] font-black border",
                                                                pricing.isSameNode
                                                                    ? "bg-slate-500/20 border-slate-500/40 text-slate-300"
                                                                    : pricing.isFree
                                                                        ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300"
                                                                        : "bg-purple-500/20 border-purple-500/40 text-purple-300"
                                                            )}>
                                                                {pricing.badgeText}
                                                            </span>
                                                        </div>

                                                        <p className="text-[10px] text-(--muted-fg) leading-relaxed line-clamp-2">
                                                            {item.description}
                                                        </p>
                                                        {replacingNode && !pricing.isSameNode && (
                                                            <p className={cn(
                                                                "text-[9px] font-semibold",
                                                                pricing.isFree ? "text-emerald-400" : "text-purple-300"
                                                            )}>
                                                                {pricing.reason}
                                                            </p>
                                                        )}
                                                    </div>

                                                    <button
                                                        type="button"
                                                        disabled={pricing.isSameNode}
                                                        onClick={() => setSelectedBuyNode(item)}
                                                        className={cn(
                                                            "mt-3 w-full py-1.5 px-2 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1.5 transition-all shadow-sm",
                                                            pricing.isSameNode
                                                                ? "bg-(--muted) text-(--muted-fg) cursor-not-allowed"
                                                                : replacingNode
                                                                    ? pricing.isFree
                                                                        ? "bg-sky-600 hover:bg-sky-500 text-white active:scale-95 cursor-pointer"
                                                                        : "bg-purple-600 hover:bg-purple-500 text-white active:scale-95 cursor-pointer"
                                                                    : "bg-emerald-600 hover:bg-emerald-500 text-white active:scale-95 cursor-pointer"
                                                        )}
                                                    >
                                                        {replacingNode ? <RefreshCw className="w-3 h-3" /> : <ShoppingCart className="w-3 h-3" />}
                                                        {pricing.isSameNode
                                                            ? 'Current Node'
                                                            : replacingNode
                                                                ? pricing.isFree
                                                                    ? 'Replace (Free)'
                                                                    : `Pay $${pricing.price.toFixed(2)} & Replace`
                                                                : `Buy & Add ($${pricing.price.toFixed(2)})`}
                                                    </button>
                                                </div>
                                            );
                                        })
                                    }
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Checkout & Payment Modal */}
                    {selectedBuyNode && (() => {
                        const modalPricing = getCatalogActionPricing(selectedBuyNode, replacingNode);
                        const actionPrice = modalPricing.price;
                        const isFreeAction = modalPricing.isFree;

                        return (
                            <div className="absolute inset-0 z-40 bg-black/70 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
                                <div className="bg-(--card) border border-(--border) rounded-2xl w-full max-w-md p-5 shadow-2xl space-y-4">
                                    <div className="flex items-center justify-between border-b border-(--border) pb-3">
                                        <div className="flex items-center gap-2">
                                            {replacingNode ? <RefreshCw className="w-4 h-4 text-sky-400" /> : <Sparkles className="w-4 h-4 text-emerald-400" />}
                                            <h3 className="text-xs font-black text-(--fg) uppercase tracking-wider">
                                                {replacingNode
                                                    ? (isFreeAction ? 'Confirm Replace Node' : 'Complete Node Upgrade')
                                                    : 'Complete Purchase'}
                                            </h3>
                                        </div>
                                        <button onClick={() => setSelectedBuyNode(null)} className="text-(--muted-fg) hover:text-(--fg)">
                                            <X className="w-4 h-4" />
                                        </button>
                                    </div>

                                    <div className="p-3 bg-(--muted)/40 border border-(--border) rounded-xl flex items-center justify-between gap-3">
                                        <div className="min-w-0">
                                            <p className="text-xs font-bold text-(--fg) truncate">
                                                {replacingNode
                                                    ? `${(replacingNode.data as any)?.label || replacingNode.id} → ${selectedBuyNode.label}`
                                                    : selectedBuyNode.label}
                                            </p>
                                            <p className="text-[9px] text-(--muted-fg)">
                                                {replacingNode ? modalPricing.reason : `Category: ${selectedBuyNode.category}`}
                                            </p>
                                        </div>
                                        <span className="text-sm font-black text-emerald-400 font-mono shrink-0">
                                            {isFreeAction ? 'FREE' : `$${actionPrice.toFixed(2)}`}
                                        </span>
                                    </div>

                                    {!isFreeAction && (
                                        <div className="space-y-2 text-xs">
                                            <label className="text-[10px] font-bold text-(--muted-fg) uppercase">Select Payment Method</label>
                                            <div className="space-y-1.5">
                                                <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/30 rounded-lg flex items-center justify-between text-xs">
                                                    <div className="flex items-center gap-2">
                                                        <CreditCard className="w-4 h-4 text-emerald-400" />
                                                        <span className="font-semibold text-(--fg)">Aion Wallet Credits</span>
                                                    </div>
                                                    <span className="text-[10px] text-emerald-400 font-mono font-bold">
                                                        Balance: ${walletBalance.toFixed(2)}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    <div className="flex gap-2 pt-2">
                                        <button
                                            onClick={() => setSelectedBuyNode(null)}
                                            className="flex-1 py-2 px-3 bg-(--muted) hover:bg-(--muted)/80 text-(--fg) rounded-xl text-xs font-bold transition-all"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            disabled={isProcessingPayment}
                                            onClick={() => handleBuyAndDeployNode(selectedBuyNode)}
                                            className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-50 cursor-pointer shadow-lg"
                                        >
                                            {isProcessingPayment ? (
                                                <>
                                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                    {replacingNode ? 'Replacing...' : 'Deploying...'}
                                                </>
                                            ) : (
                                                <>
                                                    <Check className="w-3.5 h-3.5" />
                                                    {replacingNode
                                                        ? (isFreeAction ? 'Replace Node (Free)' : `Pay $${actionPrice.toFixed(2)} & Replace`)
                                                        : `Pay $${actionPrice.toFixed(2)} & Add`}
                                                </>
                                            )}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })()}
                </div>
                
                {/* Node Configuration Sidebar */}
                <div className={cn(
                    "w-[350px] bg-(--card) border-l border-(--border) flex flex-col transition-all duration-300 z-10 custom-scrollbar",
                    selectedNode ? 'translate-x-0' : 'translate-x-full absolute right-0 inset-y-0'
                )}>
                    {selectedNode && (() => {
                        const nodeData = selectedNode.data as any;
                        const logType = nodeData.type || 'custom';
                        const nColorConfig = nodeColors[logType] || nodeColors.input;
                        const Icon = nodeIcons[logType] || Settings2;

                        return (
                            <>
                                <div className="flex items-center justify-between px-3 py-2.5 border-b border-(--border) bg-(--muted)/30">
                                    <div className="flex items-center gap-2 min-w-0">
                                        <div className={cn("p-1.5 rounded-lg shrink-0", nColorConfig.bg)}>
                                            <Icon className={cn("w-3.5 h-3.5", nColorConfig.icon)} />
                                        </div>
                                        <div className="min-w-0">
                                            <h3 className="text-xs font-bold text-(--fg) leading-none truncate">Settings</h3>
                                            <p className="text-[8px] text-(--muted-fg) uppercase font-semibold tracking-wider mt-0.5 truncate">
                                                {logType.replace('_', ' ')}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-1">
                                        <button 
                                            onClick={() => handleDeleteNode(selectedNode.id)}
                                            className="p-1.5 rounded-md text-(--muted-fg) hover:text-red-500 hover:bg-red-500/10 transition-all"
                                            title="Delete Node from Workflow"
                                        >
                                            <Trash className="w-3.5 h-3.5" />
                                        </button>
                                        <button onClick={() => setSelectedNodeId(null)} className="p-1.5 rounded-md text-(--muted-fg) hover:bg-(--muted) transition-colors">
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>
                                
                                <div className="flex-1 overflow-y-auto p-3 space-y-4 custom-scrollbar">
                                    {/* Base Node Configuration */}
                                    <div className="space-y-1">
                                        <label className="text-[9px] font-bold text-(--muted-fg) uppercase tracking-tight ml-0.5 opacity-70">Label</label>
                                        <input
                                            type="text"
                                            value={nodeData.label || ''}
                                            onChange={(e) => updateNodeConfig({ label: e.target.value })}
                                            className="w-full bg-(--muted) border border-(--border) rounded-md px-2.5 py-1.5 text-[11px] text-(--fg) outline-none focus:ring-1 focus:ring-primary-500 font-medium"
                                        />
                                    </div>
                                    
                                    <div className="pt-3 border-t border-[var(--border)]">
                                        {(() => {
                                            const integId = nodeData.config?.integrationId;

                                            // Sub-Configuration Routing
                                            if (logType === 'trigger') {
                                                if (integId === 'form_trigger' || integId === 'form') return <FormTriggerConfig node={selectedNode as any} updateNode={updateNodeConfig} workflowId={instance.id} />;
                                                return <TriggerConfiguration node={selectedNode as any} updateNode={updateNodeConfig} instanceId={instance.id} />;
                                            }
                                            
                                            if (
                                                selectedNode.type === 'ai_agent' ||
                                                logType === 'ai_agent' ||
                                                nodeData.config?.rfType === 'ai_agent' ||
                                                nodeData.config?.actionId === 'agent'
                                            ) {
                                                return <AIAgentConfig node={selectedNode as any} updateNode={updateNodeConfig} />;
                                            }
                                            if (logType === 'ai_action') return <AIConfig node={selectedNode as any} updateNode={updateNodeConfig} />;
                                            
                                            // Component Support Nodes
                                            if (logType === 'chat_model') return <AIConfig node={selectedNode as any} updateNode={updateNodeConfig} />;
                                            if (logType === 'memory') return <MemoryConfig node={selectedNode as any} updateNode={updateNodeConfig} />;
                                            if (logType === 'tool') return <ToolConfig node={selectedNode as any} updateNode={updateNodeConfig} />;

                                            if (integId === 'if_else' || logType === 'if_else') return <IfElseConfig node={selectedNode as any} updateNode={updateNodeConfig} />;
                                            if (integId === 'switch' || logType === 'switch') return <SwitchConfig node={selectedNode as any} updateNode={updateNodeConfig} />;
                                            if (integId === 'filter') return <FilterConfig node={selectedNode as any} updateNode={updateNodeConfig} />;
                                            if (integId === 'parallel') return <ParallelConfig node={selectedNode as any} updateNode={updateNodeConfig} />;
                                            if (integId === 'condition_group') return <ConditionGroupConfig node={selectedNode as any} updateNode={updateNodeConfig} />;
                                            if (integId === 'retry') return <RetryConfig node={selectedNode as any} updateNode={updateNodeConfig} />;
                                            if (integId === 'loop') return <LoopConfig node={selectedNode as any} updateNode={updateNodeConfig} />;
                                            
                                            if (logType === 'social_action') {
                                                if (integId === 'slack') return <SlackConfig node={selectedNode as any} updateNode={updateNodeConfig} />;
                                                if (integId === 'telegram') return <TelegramConfig node={{ ...selectedNode, instanceId: instance.id } as any} updateNode={updateNodeConfig} />;
                                                if (integId === 'discord') return <DiscordConfig node={selectedNode as any} updateNode={updateNodeConfig} />;
                                                return <APIConfig node={selectedNode as any} updateNode={updateNodeConfig} />;
                                            }
                                            if (integId === 'slack') return <SlackConfig node={selectedNode as any} updateNode={updateNodeConfig} />;
                                            if (integId === 'telegram') return <TelegramConfig node={{ ...selectedNode, instanceId: instance.id } as any} updateNode={updateNodeConfig} />;

                                            const googleInteg = userIntegrations?.find(i => i.provider === 'google' && i.is_valid);
                                            const fakeGoogleIntegration = googleInteg ? { is_valid: true, account_email: googleInteg.account_email } : null;
                                            const disconnectGoogle = () => onDisconnectCredential('google');

                                            if (integId === 'google_calendar') return <GoogleCalendarConfig node={selectedNode as any} updateNode={updateNodeConfig} googleIntegration={fakeGoogleIntegration} onConnect={onConnectGoogle} onDisconnect={disconnectGoogle} />;
                                            if (integId === 'google_gmail') return <GoogleGmailConfig node={selectedNode as any} updateNode={updateNodeConfig} googleIntegration={fakeGoogleIntegration} onConnect={onConnectGoogle} onDisconnect={disconnectGoogle} />;
                                            if (integId === 'google_sheets') return <SheetsConfig node={selectedNode as any} updateNode={updateNodeConfig} googleIntegration={fakeGoogleIntegration} onConnectGoogle={onConnectGoogle} onDisconnect={disconnectGoogle} getAccessToken={async () => ''} />;
                                            if (integId === 'google_docs') return <DocsConfig node={selectedNode as any} updateNode={updateNodeConfig} googleIntegration={fakeGoogleIntegration} onConnectGoogle={onConnectGoogle} onDisconnect={disconnectGoogle} getAccessToken={async () => ''} />;

                                            if (integId === 'notion') return <NotionConfig node={selectedNode as any} updateNode={updateNodeConfig} />;
                                            if (integId === 'code') return <CodeConfig node={selectedNode as any} updateNode={updateNodeConfig} />;
                                            if (integId === 'set_variable') return <SetVariableConfig node={selectedNode as any} updateNode={updateNodeConfig} />;
                                            if (integId === 'delay') return <DelayConfig node={selectedNode as any} updateNode={updateNodeConfig} />;
                                            
                                            if (integId === 'data_scraping') {
                                                if (nodeData?.config?.actionId === 'json_search') return <JSONSearchConfig node={selectedNode as any} updateNode={updateNodeConfig} />;
                                                if (nodeData?.config?.actionId === 'structurizer' || nodeData?.config?.actionId === 'ai_structurizer') return <StructurizerConfig node={selectedNode as any} updateNode={updateNodeConfig} />;
                                                return <DataScrapingConfig node={selectedNode as any} updateNode={updateNodeConfig} />;
                                            }

                                            if (integId === 'arxiv_radar') return <ArxivRadarConfig node={selectedNode as any} updateNode={updateNodeConfig} />;
                                            if (integId === 'security_audit') return <SecurityAuditConfig node={selectedNode as any} updateNode={updateNodeConfig} />;
                                            if (integId === 'market_pulse') return <MarketPulseConfig node={selectedNode as any} updateNode={updateNodeConfig} />;
                                            if (integId === 'geo_climate') return <GeoClimateConfig node={selectedNode as any} updateNode={updateNodeConfig} />;
                                            if (integId === 'seismic_monitor') return <SeismicMonitorConfig node={selectedNode as any} updateNode={updateNodeConfig} />;
                                            if (integId === 'crm_capture') return <CRMCaptureConfig node={selectedNode as any} updateNode={updateNodeConfig} />;
                                            if (integId === 'api' || logType === 'api_action') return <APIConfig node={selectedNode as any} updateNode={updateNodeConfig} />;

                                            // Fallback
                                            return (
                                                <div className="space-y-1.5">
                                                    <label className="text-[9px] font-bold text-(--muted-fg) uppercase tracking-tight ml-0.5">JSON Config</label>
                                                    <textarea
                                                        className="w-full bg-[var(--muted)] border border-[var(--border)] rounded-md px-2.5 py-1.5 text-[10px] font-mono text-[var(--fg)] h-32 outline-none focus:ring-1 focus:ring-violet-500 resize-none shadow-inner"
                                                        value={JSON.stringify(nodeData.config || {}, null, 2)}
                                                        onChange={e => { try { updateNodeConfig({ config: JSON.parse(e.target.value) }); } catch { } }}
                                                    />
                                                </div>
                                            );
                                        })()}
                                    </div>
                                    <div className="pt-4 mt-auto space-y-2">
                                        {(() => {
                                            const isInContainer = containerNodeIds.includes(selectedNode.id);
                                            return (
                                                <Button
                                                    type="button"
                                                    onClick={() => toggleContainerNode(selectedNode.id)}
                                                    variant="outline"
                                                    className={cn(
                                                        "w-full h-8 text-[10px] font-bold uppercase tracking-wider transition-all gap-1.5 border",
                                                        isInContainer
                                                            ? "bg-amber-500/10 text-amber-400 border-amber-500/30 hover:bg-amber-500/20 hover:border-amber-500/50"
                                                            : "bg-purple-500/10 text-purple-400 border-purple-500/30 hover:bg-purple-500/20 hover:border-purple-500/50"
                                                    )}
                                                >
                                                    <Package className="w-3.5 h-3.5" />
                                                    {isInContainer ? 'Restore to Workflow' : 'Move to Container'}
                                                </Button>
                                            );
                                        })()}
                                        <Button
                                            type="button"
                                            onClick={() => {
                                                setReplacingNodeId(selectedNode.id);
                                                setCatalogSearch('');
                                                setCatalogCategory('ALL');
                                                setIsCatalogOpen(true);
                                            }}
                                            variant="outline"
                                            className="w-full h-8 text-[10px] font-bold uppercase tracking-wider transition-all gap-1.5 border bg-sky-500/10 text-sky-400 border-sky-500/30 hover:bg-sky-500/20 hover:border-sky-500/50 cursor-pointer"
                                        >
                                            <RefreshCw className="w-3.5 h-3.5" />
                                            Replace Node
                                        </Button>
                                        <Button
                                            type="button"
                                            onClick={() => handleDeleteNode(selectedNode.id)}
                                            variant="outline"
                                            className="w-full h-8 text-[10px] font-bold uppercase tracking-wider transition-all gap-1.5 border bg-rose-500/10 text-rose-400 border-rose-500/30 hover:bg-rose-500/20 hover:border-rose-500/50 cursor-pointer"
                                        >
                                            <Trash className="w-3.5 h-3.5" />
                                            Delete Node from Workflow
                                        </Button>
                                        <Button 
                                            onClick={() => toast.success('Node configuration saved successfully')}
                                            className="w-full h-8 text-[10px] font-black uppercase tracking-widest bg-emerald-500 hover:bg-emerald-600 text-white"
                                        >
                                            Save Settings
                                        </Button>
                                    </div>
                                </div>
                            </>
                        );
                    })()}
                </div>
            </div>
        </ReactFlowProvider>
    );
}
