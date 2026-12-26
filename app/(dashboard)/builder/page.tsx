'use client';

import { useCallback, useEffect, useMemo, useState, useRef, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import {
    ReactFlow,
    Background,
    BackgroundVariant,
    Controls,
    MiniMap,
    addEdge,
    useNodesState,
    useEdgesState,
    type Connection,
    type Node,
    type Edge,
    type NodeTypes,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import {
    Save, Play, Undo2, Redo2, Download, Upload,
    Cpu, Globe, GitFork,
    X, Zap, Settings2, Database, Clock, Search,
    Webhook as WebhookIcon, Calendar, Mail,
    BrainCircuit, Code2, SlidersHorizontal, Merge, Repeat,
    Send, FileSpreadsheet, FileText, Hash, Timer, Trash2, Terminal, Activity, Sparkles,
    BookOpen, ShieldAlert, TrendingUp, CloudSun,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { registry } from '@/lib/workflow/integrations/registry';
import { WorkflowRunner, type RunLog } from '@/lib/workflow/runner';
import { WorkflowNode, WorkflowEdge, NodeType } from '@/types';
import { PaletteItem, NodeData, ExecutionLog, CloudRun } from '@/types/builder';
import { nodeTypes as customNodeTypes, nodeColors, nodeIcons } from '@/components/workflow/NodeComponents';
import { deletableEdgeTypes } from '@/components/workflow/DeletableEdge';
import { useIntegrations } from '@/hooks/useIntegrations';
import { useAuth } from '@/hooks/use-auth';
import {
    AIAgentConfig, IfElseConfig, SwitchConfig, FilterConfig, ParallelConfig, ConditionGroupConfig, RetryConfig, SlackConfig, TelegramConfig,
    NotionConfig, SheetsConfig, DocsConfig, CodeConfig,
    SetVariableConfig, DelayConfig, AIConfig, GoogleCalendarConfig,
    GoogleGmailConfig, DiscordConfig, APIConfig, ToolConfig, MemoryConfig, LoopConfig,
    CRMCaptureConfig, DataScrapingConfig, JSONSearchConfig, StructurizerConfig,
    FormTriggerConfig, ArxivRadarConfig, SecurityAuditConfig, MarketPulseConfig,
    GeoClimateConfig, SeismicMonitorConfig,
} from '@/components/workflow/NodeConfigs';
import { PublishingPanel } from '@/components/workflow/PublishingPanel';

// ─── Node type registration (custom components) ─────────────
const nodeTypes: NodeTypes = customNodeTypes as unknown as NodeTypes;

// ─── Node Palette Categories & Items ────────────────────────
type PaletteCategory = 'Triggers' | 'AI' | 'Intelligence' | 'Scraping' | 'Communication' | 'Google' | 'Logic' | 'Utility';
// ─── Initial data ──────────────────────────────────────────
const initialNodes: Node[] = [];
const initialEdges: Edge[] = [];

// ─── Node Palette — all nodes grouped by category ──────────
const paletteCategories: { category: PaletteCategory; color: string; items: PaletteItem[] }[] = [
    {
        category: 'Triggers',
        color: 'text-amber-400',
        items: [
            { type: 'trigger', label: 'Schedule', icon: Clock, integrationId: 'cron', nodeType: 'custom' },
            { type: 'trigger', label: 'Webhook', icon: WebhookIcon, integrationId: 'webhook', nodeType: 'custom' },
            { type: 'trigger', label: 'Telegram Message', icon: Send, integrationId: 'telegram', nodeType: 'custom', actionId: 'telegram_message' },
            { type: 'trigger', label: 'Gmail Trigger', icon: Mail, integrationId: 'google_gmail_trigger', nodeType: 'custom' },
            { type: 'trigger', label: 'Aion Form', icon: FileText, integrationId: 'form_trigger', nodeType: 'custom', actionId: 'on_submit' },
        ],
    },
    {
        category: 'AI',
        color: 'text-violet-400',
        items: [
            { type: 'ai_action', label: 'AI Agent', icon: BrainCircuit, integrationId: 'google_gemini', nodeType: 'ai_agent', actionId: 'chat' },
            { type: 'ai_action', label: 'Chat AI', icon: Cpu, integrationId: 'google_gemini', nodeType: 'custom', actionId: 'chat' },
            { type: 'chat_model', label: 'Chat Model', icon: Cpu, integrationId: 'google_gemini', nodeType: 'custom', actionId: 'model' },
            { type: 'memory', label: 'Memory Session', icon: Database, integrationId: 'memory', nodeType: 'custom', actionId: 'session' },
        ],
    },
    {
        category: 'Intelligence',
        color: 'text-amber-300',
        items: [
            { type: 'api_action', label: 'HN Market Pulse', icon: TrendingUp, integrationId: 'market_pulse', nodeType: 'custom', actionId: 'hn_search' },
            { type: 'api_action', label: 'ArXiv Research Radar', icon: BookOpen, integrationId: 'arxiv_radar', nodeType: 'custom', actionId: 'search_papers' },
            { type: 'api_action', label: 'OSV Security & GitHub Audit', icon: ShieldAlert, integrationId: 'security_audit', nodeType: 'custom', actionId: 'scan_package' },
            { type: 'api_action', label: 'Live Weather & AQI Radar', icon: CloudSun, integrationId: 'geo_climate', nodeType: 'custom', actionId: 'analyze_city' },
            { type: 'api_action', label: 'USGS Seismic Disaster Feed', icon: Activity, integrationId: 'seismic_monitor', nodeType: 'custom', actionId: 'scan_earthquakes' },
        ],
    },
    {
        category: 'Scraping',
        color: 'text-teal-400',
        items: [
            { type: 'data_scraping', label: 'Web Scraper', icon: Globe, integrationId: 'data_scraping', nodeType: 'custom', actionId: 'scraper' },
            { type: 'data_scraping', label: 'HTML to Markdown', icon: FileText, integrationId: 'data_scraping', nodeType: 'custom', actionId: 'html_to_md' },
            { type: 'data_scraping', label: 'JSON Search', icon: Search, integrationId: 'data_scraping', nodeType: 'custom', actionId: 'json_search' },
            { type: 'data_scraping', label: 'AI Structurizer', icon: Sparkles, integrationId: 'data_scraping', nodeType: 'custom', actionId: 'structurizer' },
        ],
    },
    {
        category: 'Communication',
        color: 'text-indigo-400',
        items: [
            { type: 'social_action', label: 'Discord', icon: Hash, integrationId: 'discord', nodeType: 'custom', actionId: 'send_message' },
            { type: 'social_action', label: 'Slack', icon: Hash, integrationId: 'slack', nodeType: 'custom', actionId: 'send_message' },
            { type: 'social_action', label: 'Telegram', icon: Send, integrationId: 'telegram', nodeType: 'custom', actionId: 'send_message' },
        ],
    },
    {
        category: 'Google',
        color: 'text-blue-400',
        items: [
            { type: 'data_tool', label: 'Gmail', icon: Mail, integrationId: 'google_gmail', nodeType: 'custom', actionId: 'send_email' },
            { type: 'data_tool', label: 'Google Calendar', icon: Calendar, integrationId: 'google_calendar', nodeType: 'custom', actionId: 'get_events' },
            { type: 'data_tool', label: 'Google Sheets', icon: FileSpreadsheet, integrationId: 'google_sheets', nodeType: 'custom', actionId: 'append_row' },
            { type: 'data_tool', label: 'Google Docs', icon: FileText, integrationId: 'google_docs', nodeType: 'custom', actionId: 'create_doc' },
        ],
    },
    {
        category: 'Logic',
        color: 'text-orange-400',
        items: [
            { type: 'logic_gate', label: 'IF / ELSE', icon: GitFork, integrationId: 'if_else', nodeType: 'if_else', actionId: 'condition' },
            { type: 'logic_gate', label: 'Switch', icon: GitFork, integrationId: 'switch', nodeType: 'switch', actionId: 'evaluate' },
            { type: 'logic_gate', label: 'Filter', icon: Activity, integrationId: 'filter', nodeType: 'custom', actionId: 'filter' },
            { type: 'logic_gate', label: 'Parallel', icon: GitFork, integrationId: 'parallel', nodeType: 'custom', actionId: 'split' },
            { type: 'logic_gate', label: 'Condition Group', icon: SlidersHorizontal, integrationId: 'condition_group', nodeType: 'custom', actionId: 'evaluate' },
            { type: 'logic_gate', label: 'Loop', icon: Repeat, integrationId: 'loop', nodeType: 'custom', actionId: 'for_each' },
            { type: 'logic_gate', label: 'Retry', icon: Repeat, integrationId: 'retry', nodeType: 'retry', actionId: 'retry' },
            { type: 'data_tool', label: 'Merge', icon: Merge, integrationId: 'merge', nodeType: 'custom', actionId: 'combine' },
        ],
    },
    {
        category: 'Utility',
        color: 'text-emerald-400',
        items: [
            { type: 'api_action', label: 'HTTP Request', icon: Globe, integrationId: 'api', nodeType: 'custom', actionId: 'request' },
            { type: 'data_tool', label: 'Notion', icon: FileText, integrationId: 'notion', nodeType: 'custom', actionId: 'create_page' },
            { type: 'data_tool', label: 'Code (JS)', icon: Code2, integrationId: 'code', nodeType: 'custom', actionId: 'run_js' },
            { type: 'data_tool', label: 'Set Variable', icon: SlidersHorizontal, integrationId: 'set_variable', nodeType: 'custom', actionId: 'set' },
            { type: 'data_tool', label: 'Delay / Wait', icon: Timer, integrationId: 'delay', nodeType: 'custom', actionId: 'wait' },
            { type: 'tool', label: 'File Tool', icon: WebhookIcon, integrationId: 'tool', nodeType: 'custom', actionId: 'file_reader' },
            { type: 'data_tool', label: 'CRM Capture', icon: Database, integrationId: 'crm_capture', nodeType: 'custom', actionId: 'capture' },
        ],
    },
];
// ─── Helper for Google Connection status across configs ──────

// ─── Specialized Configuration Components ──────────────────





function TriggerConfiguration({ node, updateNode, workflowId }: { node: Node<NodeData>, updateNode: (data: Partial<NodeData>) => void, workflowId: string | null }) {
    const config = node.data.config || {};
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

    // Professional: Auto-detect environment base URL
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || (typeof window !== 'undefined' ? window.location.origin : '');
    const webhookUrl = `${baseUrl}/api/webhooks/${workflowId || 'SAVE_FIRST'}/${node.id}`;

    const handleTelegramSync = async () => {
        if (!data.botToken) {
            toast.error('Bot Token is required to sync');
            return;
        }

        let finalBaseUrl = baseUrl;

        // Smart Handle for Localhost (No UI clutter)
        if (!finalBaseUrl.startsWith('https://')) {
            const manualUrl = window.prompt(
                'Telegram Requires HTTPS.\n\nPlease paste your Ngrok link below (or use Vercel for production):',
                'https://your-tunnel.ngrok-free.app'
            );

            if (!manualUrl) return;
            if (!manualUrl.startsWith('https://')) {
                toast.error('The provided URL must start with https://');
                return;
            }
            // Strip trailing slash if present
            finalBaseUrl = manualUrl.endsWith('/') ? manualUrl.slice(0, -1) : manualUrl;
        }

        if (!workflowId) {
            toast.error('Save the workflow first!');
            return;
        }

        const finalWebhookUrl = `${finalBaseUrl}/api/webhooks/${workflowId}/${node.id}`;
        const tid = toast.loading(`Connecting to Telegram...`);

        try {
            const res = await fetch(`https://api.telegram.org/bot${data.botToken}/setWebhook?url=${finalWebhookUrl}`);
            const result = await res.json();
            if (result.ok) {
                toast.success('Bot synced successfully!', { id: tid });
            } else {
                toast.error(`Sync failed: ${result.description}`, { id: tid });
            }
        } catch (err) {
            const error = err as Error;
            toast.error(`Error: ${error.message}`, { id: tid });
        }
    };

    return (
        <div className="space-y-3 animate-in fade-in slide-in-from-right-2 duration-200">
            <div className="space-y-1">
                <label className="text-[10px] font-bold text-[var(--muted-fg)] uppercase tracking-tight ml-1">Trigger Type</label>
                <div className="flex bg-[var(--muted)] p-1 rounded-lg gap-1">
                    <button
                        onClick={() => updateNode({ config: { ...config, integrationId: 'cron', actionId: 'schedule' } })}
                        className={cn("flex-1 px-2 py-1.5 rounded-md text-[10px] transition-all", isCron ? "bg-[var(--card)] shadow-sm font-bold border border-[var(--border)]" : "opacity-60")}
                    >
                        Cron
                    </button>
                    <button
                        onClick={() => updateNode({ config: { ...config, integrationId: 'webhook', actionId: 'receive' } })}
                        className={cn("flex-1 px-2 py-1.5 rounded-md text-[10px] transition-all", isWebhook ? "bg-[var(--card)] shadow-sm font-bold border border-[var(--border)]" : "opacity-60")}
                    >
                        Webhook
                    </button>
                    <button
                        onClick={() => updateNode({ config: { ...config, integrationId: 'telegram', actionId: 'telegram_message' } })}
                        className={cn("flex-1 px-2 py-1.5 rounded-md text-[10px] transition-all", isTelegram ? "bg-[var(--card)] shadow-sm font-bold border border-[var(--border)] text-sky-500" : "opacity-60")}
                    >
                        Telegram
                    </button>
                    <button
                        onClick={() => updateNode({ config: { ...config, integrationId: 'google_gmail_trigger', actionId: 'on_new_email' } })}
                        className={cn("flex-1 px-2 py-1.5 rounded-md text-[10px] transition-all flex items-center justify-center gap-1", isGmail ? "bg-[var(--card)] shadow-sm font-bold border border-[var(--border)] text-red-600 dark:text-red-400" : "opacity-60")}
                    >
                        Gmail
                    </button>
                </div>
            </div>

            {isCron && (
                <div className="space-y-2">
                    <div className="space-y-1">
                        <label className="text-[10px] font-bold text-[var(--muted-fg)] uppercase tracking-tight ml-1">Cron Expression</label>
                        <input
                            type="text"
                            placeholder="* * * * *"
                            className="w-full bg-[var(--muted)] border border-[var(--border)] rounded-lg px-3 py-1.5 text-xs font-mono text-[var(--fg)] outline-none focus:ring-1 focus:ring-amber-500"
                            value={(data.cron as string) || '0 * * * *'}
                            onChange={(e) => updateData({ cron: e.target.value })}
                        />
                        <div className="text-[9px] text-amber-600 dark:text-amber-400 font-mono ml-1">
                            Runs: Every hour at minute 0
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
                            className="w-full bg-[var(--muted)] border border-[var(--border)] rounded-md px-2.5 py-1.5 text-[11px] text-[var(--fg)] outline-none focus:ring-1 focus:ring-sky-500"
                            value={(data.botToken as string) || ''}
                            onChange={(e) => updateData({ botToken: e.target.value })}
                        />
                    </div>

                    <div className="space-y-1">
                        <label className="text-[10px] font-bold text-sky-400 uppercase tracking-tight">Test Input (Local Run)</label>
                        <input
                            type="text"
                            placeholder="e.g. 42 or abc"
                            className="w-full bg-[var(--muted)] border border-[var(--border)] rounded-md px-2.5 py-1.5 text-[11px] text-[var(--fg)] outline-none focus:ring-1 focus:ring-sky-500"
                            value={(data.text as string) || ''}
                            onChange={(e) => updateData({ text: e.target.value })}
                        />
                    </div>

                    <Button
                        size="sm"
                        className="w-full h-8 text-xs bg-sky-500 hover:bg-sky-600 text-white gap-2"
                        onClick={handleTelegramSync}
                    >
                        <Zap className="w-3 h-3" />
                        Sync Bot Webhook
                    </Button>

                    {typeof window !== 'undefined' && !window.location.origin.startsWith('https://') && (
                        <p className="text-[8px] text-amber-500/60 leading-tight">
                            Note: Telegram requires HTTPS. For local testing, ensure your dev URL is accessible via tunnel.
                        </p>
                    )}
                </div>
            )}

            {isWebhook && (
                <div className="space-y-1.5 p-2.5 bg-purple-500/5 border border-purple-500/20 rounded-lg">
                    <label className="text-[10px] font-bold text-purple-400 uppercase tracking-tight">
                        Test Input / Topic (For Run)
                    </label>
                    <input
                        type="text"
                        placeholder="e.g. langchain, nextjs, pytorch, fastapi"
                        className="w-full bg-[var(--muted)] border border-[var(--border)] rounded-md px-2.5 py-1.5 text-[11px] text-[var(--fg)] outline-none focus:ring-1 focus:ring-purple-500"
                        value={(data.text as string) ?? (data.query as string) ?? ''}
                        onChange={(e) => updateData({ text: e.target.value, query: e.target.value })}
                    />
                    <p className="text-[9px] text-[var(--muted-fg)]">
                        Enter any technology or package name here before clicking Run.
                    </p>
                </div>
            )}

            {(isWebhook || isGmail || isTelegram) && (
                <div className="space-y-2 pt-2 border-t border-[var(--border)]">
                    <label className="text-[10px] font-bold text-[var(--muted-fg)] uppercase tracking-tight ml-1">
                        {isTelegram ? 'Final Webhook URL' : 'Endpoint (Production)'}
                    </label>
                    <div className="relative group">
                        <div className="p-2 bg-[var(--muted)] rounded-lg border border-dashed border-[var(--border)] text-[9px] font-mono break-all text-primary-600 dark:text-primary-400">
                            {webhookUrl}
                        </div>
                        <Button
                            variant="ghost"
                            size="sm"
                            className="absolute top-1 right-1 h-5 w-5 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                            onClick={() => {
                                navigator.clipboard.writeText(webhookUrl);
                                toast.success('Copied!');
                            }}
                        >
                            <Upload className="w-2.5 h-2.5" />
                        </Button>
                    </div>
                </div>
            )}
        </div>
    );
}



export default function BuilderPage() {
    return (
        <Suspense fallback={<div>Loading Builder...</div>}>
            <BuilderContent />
        </Suspense>
    );
}

function BuilderContent() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const { user } = useAuth();

    // Stable, component-scoped Supabase client
    const supabase = useMemo(() => createClient(), []);

    const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes as Node<NodeData>[]);
    const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
    const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
    const [workflowId, setWorkflowId] = useState<string | null>(searchParams.get('id'));
    const [workflowName, setWorkflowName] = useState('Untitled Workflow');
    const [isExecuting, setIsExecuting] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [executionLogs, setExecutionLogs] = useState<ExecutionLog[]>([]);
    const [showConsole, setShowConsole] = useState(false);
    const [activeConsoleTab, setActiveConsoleTab] = useState<'logs' | 'history'>('logs');
    const [cloudRunHistory, setCloudRunHistory] = useState<CloudRun[]>([]);
    const [paletteSearch, setPaletteSearch] = useState('');
    const [consoleHeight, setConsoleHeight] = useState(300);
    const [isResizing, setIsResizing] = useState(false);
    const [isPublishingPanelOpen, setIsPublishingPanelOpen] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Resizing logic for console
    const startResizing = useCallback((e: React.MouseEvent) => {
        e.preventDefault();
        setIsResizing(true);
    }, []);

    const stopResizing = useCallback(() => {
        setIsResizing(false);
    }, []);

    const resize = useCallback((e: MouseEvent) => {
        if (!isResizing) return;
        const newHeight = window.innerHeight - e.clientY;
        // Min 100px, Max 80vh
        if (newHeight > 100 && newHeight < window.innerHeight * 0.8) {
            setConsoleHeight(newHeight);
        }
    }, [isResizing]);

    useEffect(() => {
        if (isResizing) {
            window.addEventListener('mousemove', resize);
            window.addEventListener('mouseup', stopResizing);
        } else {
            window.removeEventListener('mousemove', resize);
            window.removeEventListener('mouseup', stopResizing);
        }
        return () => {
            window.removeEventListener('mousemove', resize);
            window.removeEventListener('mouseup', stopResizing);
        };
    }, [isResizing, resize, stopResizing]);

    const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const content = JSON.parse(event.target?.result as string);
                if (content.nodes && Array.isArray(content.nodes) && content.edges && Array.isArray(content.edges)) {
                    setNodes(content.nodes);
                    setEdges(content.edges);
                    if (content.name) setWorkflowName(content.name + ' (Imported)');
                    toast.success('Workflow imported successfully!');
                } else {
                    toast.error('Invalid workflow file format');
                }
            } catch (_err) {
                toast.error('Failed to parse workflow file');
                console.error(_err);
            }
            // Reset input
            if (fileInputRef.current) fileInputRef.current.value = '';
        };
        reader.readAsText(file);
    };

    // Google integration status
    const { getIntegration, connectGoogle, getAccessToken, disconnect: disconnectIntegration } = useIntegrations();

    const paramId = searchParams.get('id');
    useEffect(() => {
        if (paramId !== workflowId) {
            setWorkflowId(paramId);
        }
    }, [paramId, workflowId]);

    // Load workflow from Supabase or Local Storage
    useEffect(() => {
        if (!workflowId) {
            // Try loading local draft
            try {
                const savedNodes = localStorage.getItem('builder_nodes');
                const savedEdges = localStorage.getItem('builder_edges');
                if (savedNodes && savedEdges) {
                    const parsedNodes = JSON.parse(savedNodes);
                    if (parsedNodes.length > 0) {
                        setNodes(parsedNodes);
                        setEdges(JSON.parse(savedEdges));
                        return;
                    }
                }
            } catch (e) {
                console.error('Failed to load local draft', e);
            }

            // New Workflow: Load Template with Unique IDs
            const id1 = crypto.randomUUID();
            const id2 = crypto.randomUUID();
            const id3 = crypto.randomUUID();

            setNodes([
                {
                    id: id1,
                    type: 'custom',
                    position: { x: 300, y: 50 },
                    data: { label: 'Schedule', type: 'trigger', config: { integrationId: 'cron', actionId: 'schedule', data: { cron: '0 * * * *' } } },
                },
                {
                    id: id2,
                    type: 'ai_agent',
                    position: { x: 300, y: 200 },
                    data: { label: 'AI Agent', type: 'ai_action', config: { integrationId: 'google_gemini', actionId: 'chat' } },
                },
                {
                    id: id3,
                    type: 'custom',
                    position: { x: 300, y: 350 },
                    data: { label: 'Discord Output', type: 'social_action', config: { integrationId: 'discord', actionId: 'send_message' } },
                },
            ]);
            setEdges([
                { id: crypto.randomUUID(), source: id1, target: id2, animated: true },
                { id: crypto.randomUUID(), source: id2, target: id3, animated: true },
            ]);
            return;
        }

        const loadWorkflow = async () => {
            const toastId = toast.loading('Loading workflow...');

            try {
                const { data: wfList, error: wfError } = await supabase.from('workflows').select('name').eq('id', workflowId);
                if (wfError) {
                    console.error('Error loading workflow name:', wfError);
                } else if (wfList && wfList.length > 0) {
                    setWorkflowName(wfList[0].name);
                }

                const { data: wfNodes, error: nodesError } = await supabase.from('workflow_nodes').select('*').eq('workflow_id', workflowId);
                if (nodesError) console.error('Error loading workflow nodes:', nodesError);

                const { data: wfEdges, error: edgesError } = await supabase.from('workflow_edges').select('*').eq('workflow_id', workflowId);
                if (edgesError) console.error('Error loading workflow edges:', edgesError);

                if (wfNodes && wfNodes.length > 0) {
                    setNodes(wfNodes.map((n: any) => {
                        const config = n.config as Record<string, unknown> || {};
                        const integId = config?.integrationId as string | undefined;

                        let rfType = (config?.rfType as string) || 'custom';
                        if (!config?.rfType) {
                            // fallback for older records without rfType
                            if (integId === 'if_else') rfType = 'if_else';
                            else if (integId === 'switch') rfType = 'switch';
                            else if (config?.originalType === 'ai_action') rfType = 'ai_agent';
                            else if (config?.originalType === 'ai_agent') rfType = 'ai_agent';
                        }

                        // The 'input' dbType bypass requires us to load visual state from originalType
                        let logicType = (config?.originalType as string) || n.type;

                        // Recover lost types from older saves where everything was forced to 'input'
                        if (logicType === 'input' && !config?.originalType) {
                            const actionId = config?.actionId as string | undefined;
                            if (actionId === 'model') logicType = 'chat_model';
                            else if (integId === 'memory') logicType = 'memory';
                            else if (integId === 'tool') logicType = 'tool';
                            else if (actionId === 'chat') logicType = 'ai_action';
                            else if (integId && ['discord', 'slack', 'telegram'].includes(integId)) logicType = 'social_action';
                            else if (integId && ['cron', 'webhook', 'google_gmail_trigger'].includes(integId)) logicType = 'trigger';
                            else if (integId === 'api') logicType = 'api_action';
                            else if (integId === 'if_else' || integId === 'switch') logicType = 'logic_gate';
                            else logicType = 'data_tool'; // generic fallback
                        }

                        return {
                            id: n.id,
                            type: rfType,
                            position: { x: n.position_x, y: n.position_y },
                            data: { label: n.label, type: logicType, config } as unknown as NodeData
                        };
                    }));
                }
                if (wfEdges) {
                    setEdges(wfEdges.map((e: any) => {
                        let sourceH: string | null = null;
                        let targetH: string | null = null;
                        let realLabel: string | null = null;

                        // Handles are packed into the label column as JSON
                        if (e.label && e.label.startsWith('{')) {
                            try {
                                const parsed = JSON.parse(e.label);
                                if (parsed.__is_handle_data) {
                                    sourceH = parsed.sourceHandle || null;
                                    targetH = parsed.targetHandle || null;
                                    realLabel = parsed.label || null;
                                }
                            } catch (_err) { }
                        } else {
                            realLabel = e.label || null;
                        }

                        return {
                            id: e.id,
                            source: e.source_node_id,
                            target: e.target_node_id,
                            sourceHandle: sourceH,
                            targetHandle: targetH,
                            animated: true,
                            label: realLabel
                        };
                    }));
                }
                toast.dismiss(toastId);
            } catch (err) {
                console.error('Failed to load workflow:', err);
                toast.error('Failed to load workflow data', { id: toastId });
            }
        };

        loadWorkflow();
    }, [workflowId, supabase, setNodes, setEdges]);

    // Real-time Cloud Run History & Initial Load
    useEffect(() => {
        if (!workflowId) return;

        // 1. Fetch initial history
        const fetchHistory = async () => {
            const { data } = await supabase
                .from('workflow_runs')
                .select('*')
                .eq('workflow_id', workflowId)
                .order('created_at', { ascending: false })
                .limit(10);
            if (data) setCloudRunHistory(data);
        };
        fetchHistory();

        // 2. Subscribe to REALTIME updates
        const channel = supabase.channel(`workflow_runs_live_${workflowId}`)
            .on('postgres_changes', {
                event: 'INSERT',
                schema: 'public',
                table: 'workflow_runs',
                filter: `workflow_id=eq.${workflowId}`
            }, (payload) => {
                setCloudRunHistory(prev => [payload.new as CloudRun, ...prev]);
                // Automatically open console on new cloud run
                setShowConsole(true);
                setActiveConsoleTab('history');
                toast.success('Workflow triggered remotely!', { icon: '🚀' });
            })
            .on('postgres_changes', {
                event: 'UPDATE',
                schema: 'public',
                table: 'workflow_runs',
                filter: `workflow_id=eq.${workflowId}`
            }, (payload) => {
                setCloudRunHistory(prev => prev.map(r => r.id === (payload.new as CloudRun).id ? (payload.new as CloudRun) : r));
            })
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [workflowId, supabase]);

    // Auto-save local draft
    useEffect(() => {
        if (!workflowId) {
            // Prevent immediate overlap destroying cache before react flow initializes layout
            if (nodes.length === 0 && edges.length === 0) return;
            try {
                localStorage.setItem('builder_nodes', JSON.stringify(nodes));
                localStorage.setItem('builder_edges', JSON.stringify(edges));
            } catch (err) { }
        }
    }, [nodes, edges, workflowId]);

    // Derive selected node from nodes state to ensure it's always up to date
    const selectedNode = nodes.find(n => n.id === selectedNodeId) || null;

    // Helper to update the selected node's data
    const updateNode = useCallback((newData: Partial<NodeData>) => {
        if (!selectedNodeId) return;
        setNodes(nds => nds.map(n =>
            n.id === selectedNodeId
                ? { ...n, data: { ...(n.data as unknown as NodeData), ...newData } as unknown as NodeData }
                : n
        ));
    }, [selectedNodeId, setNodes]);

    // ─── Edge deletion handler ─────────────────────────────
    const onEdgeDoubleClick = useCallback((_: React.MouseEvent, edge: Edge) => {
        setEdges((eds) => eds.filter((e) => e.id !== edge.id));
        toast.success('Connection removed');
    }, [setEdges]);

    const onConnect = useCallback(
        (params: Connection) => {
            // Validation Logic: n8n specific ports
            const targetNode = nodes.find(n => n.id === params.target);
            const sourceNode = nodes.find(n => n.id === params.source);

            if (targetNode && (targetNode.data as NodeData).type === 'ai_action') {
                const sourceType = (sourceNode?.data as NodeData).type;
                if (params.targetHandle === 'chat_model' && sourceType !== 'chat_model') {
                    toast.error(`Only a Chat Model node can be connected here (Found: ${sourceType})`);
                    return;
                }
                if (params.targetHandle === 'memory' && sourceType !== 'memory') {
                    toast.error(`Only a Memory node can be connected here (Found: ${sourceType})`);
                    return;
                }
                if (params.targetHandle === 'knowledge') {
                    const allowedKBTypes = ['data_tool', 'tool', 'api_action'];
                    if (!allowedKBTypes.includes(sourceType)) {
                        toast.error(`Only Data/Tool nodes can be connected to Knowledge (Found: ${sourceType})`);
                        return;
                    }
                }
                if (params.targetHandle === 'tools') {
                    const allowedToolTypes = ['tool', 'api_action', 'social_action', 'data_tool'];
                    if (!allowedToolTypes.includes(sourceType)) {
                        toast.error(`Only Tool or Action nodes can be connected here (Found: ${sourceType})`);
                        return;
                    }
                }
            }

            setEdges((eds) => addEdge({ ...params, id: crypto.randomUUID(), animated: true }, eds));
        },
        [nodes, setEdges],
    );

    const onNodeClick = useCallback((_: React.MouseEvent, node: Node) => {
        setSelectedNodeId(node.id);
    }, []);

    const addNode = useCallback(
        (type: NodeType, label: string, integrationId?: string, nodeType: string = 'custom', actionId?: string) => {
            setNodes((nds: Node<NodeData>[]): Node<NodeData>[] => {
                const count = nds.filter(n => (n.data as NodeData).label?.startsWith(label)).length + 1;
                const id = crypto.randomUUID();
                const defaultActionId = actionId || registry.getIntegration(integrationId || '')?.actions[0]?.id;
                const newNode: Node<NodeData> = {
                    id,
                    type: nodeType,
                    position: { x: 250 + Math.random() * 200, y: 200 + Math.random() * 200 },
                    data: {
                        label: count > 1 ? `${label} ${count}` : label,
                        type,
                        config: (integrationId ? { integrationId, actionId: defaultActionId } : {}) as Record<string, unknown>
                    } as unknown as NodeData,
                };
                return [...nds, newNode];
            });
        },
        [setNodes],
    );

    // ─── Template Loader ─────────────────────────────────────────
    const loadTemplate = useCallback((templateId: string) => {
        if (!confirm('Load this template? Your current workflow will be replaced.')) return;

        if (templateId === 'smart_email_responder') {
            const t1 = crypto.randomUUID(); // Gmail Trigger
            const t2 = crypto.randomUUID(); // AI Agent (Groq)
            const t3 = crypto.randomUUID(); // IF/ELSE (Support?)
            const t4 = crypto.randomUUID(); // Gmail Reply (Support)
            const t5 = crypto.randomUUID(); // Notion Page (Sales)
            const t6 = crypto.randomUUID(); // Gmail Archive (Spam)

            const templateNodes: Node<NodeData>[] = [
                {
                    id: t1,
                    type: 'custom',
                    position: { x: 400, y: 50 },
                    data: {
                        label: 'Gmail Trigger',
                        type: 'trigger',
                        config: {
                            integrationId: 'google_gmail_trigger',
                            actionId: 'on_new_email',
                            rfType: 'custom',
                            originalType: 'trigger',
                        }
                    } as unknown as NodeData,
                },
                {
                    id: t2,
                    type: 'ai_agent',
                    position: { x: 400, y: 220 },
                    data: {
                        label: 'AI Email Classifier',
                        type: 'ai_action',
                        config: {
                            integrationId: 'groq',
                            actionId: 'agent',
                            rfType: 'ai_agent',
                            originalType: 'ai_action',
                            model: 'llama-3.1-8b-instant',
                            systemPrompt: `You are an email classification and response assistant. Analyze incoming emails and:
1. Classify the email as one of: SUPPORT, SALES, or SPAM
2. Draft a professional reply for SUPPORT or SALES emails

Respond in this exact JSON format:
{
  "category": "SUPPORT" | "SALES" | "SPAM",
  "subject": "Re: [original subject]",
  "replyBody": "Your drafted reply here (leave empty for SPAM)",
  "summary": "One-line summary of the email"
}

For SUPPORT: Be helpful, empathetic, acknowledge their issue, provide next steps.
For SALES: Be professional, express interest, ask qualifying questions.
For SPAM: Set category to SPAM and leave replyBody empty.`,
                            userPrompt: 'Email From: {{trigger.from}}\nSubject: {{trigger.subject}}\nDate: {{trigger.date}}\nContent:\n{{trigger.body}}',
                        }
                    } as unknown as NodeData,
                },
                {
                    id: t3,
                    type: 'if_else',
                    position: { x: 400, y: 430 },
                    data: {
                        label: 'Route by Category',
                        type: 'logic_gate',
                        config: {
                            integrationId: 'if_else',
                            actionId: 'condition',
                            rfType: 'if_else',
                            originalType: 'logic_gate',
                            conditions: [
                                { id: '1', leftValue: '{{AI Email Classifier.category}}', operator: 'equals', rightValue: 'SUPPORT' }
                            ],
                            trueLabel: 'Support',
                            falseLabel: 'Sales / Spam',
                        }
                    } as unknown as NodeData,
                },
                {
                    id: t4,
                    type: 'custom',
                    position: { x: 100, y: 650 },
                    data: {
                        label: 'Send Support Reply',
                        type: 'data_tool',
                        config: {
                            integrationId: 'google_gmail',
                            actionId: 'reply_email',
                            rfType: 'custom',
                            originalType: 'data_tool',
                            messageId: '{{trigger.id}}',
                            body: '{{AI Email Classifier.replyBody}}',
                            isHtml: false,
                        }
                    } as unknown as NodeData,
                },
                {
                    id: t5,
                    type: 'custom',
                    position: { x: 400, y: 650 },
                    data: {
                        label: 'Log Sales Opportunity',
                        type: 'data_tool',
                        config: {
                            integrationId: 'notion',
                            actionId: 'create_page',
                            rfType: 'custom',
                            originalType: 'data_tool',
                            title: '🎯 Sales Lead: {{trigger.from}}',
                            content: `**From:** {{trigger.from}}\n**Subject:** {{trigger.subject}}\n**Date:** {{trigger.date}}\n\n**Summary:** {{AI Email Classifier.summary}}\n\n**AI Draft Reply:**\n{{AI Email Classifier.replyBody}}`,
                            databaseId: '',
                        }
                    } as unknown as NodeData,
                },
                {
                    id: t6,
                    type: 'custom',
                    position: { x: 700, y: 650 },
                    data: {
                        label: 'Archive Spam',
                        type: 'data_tool',
                        config: {
                            integrationId: 'google_gmail',
                            actionId: 'delete_archive',
                            rfType: 'custom',
                            originalType: 'data_tool',
                            messageId: '{{trigger.id}}',
                            actionType: 'archive',
                        }
                    } as unknown as NodeData,
                },
            ];

            const templateEdges: Edge[] = [
                { id: crypto.randomUUID(), source: t1, target: t2, animated: true },
                { id: crypto.randomUUID(), source: t2, target: t3, animated: true },
                { id: crypto.randomUUID(), source: t3, target: t4, animated: true, sourceHandle: 'true', label: '✅ Support' },
                { id: crypto.randomUUID(), source: t3, target: t5, animated: true, sourceHandle: 'false', label: '💼 Sales' },
                { id: crypto.randomUUID(), source: t3, target: t6, animated: true, sourceHandle: 'false', label: '🗑 Spam' },
            ];

            setNodes(templateNodes);
            setEdges(templateEdges);
            setWorkflowName('Smart Email Auto-Responder');
            toast.success('📧 Smart Email Auto-Responder template loaded!', { duration: 4000 });
        } else if (templateId === 'telegram_resume_screener') {
            const nTrigger = crypto.randomUUID();
            const nFile = crypto.randomUUID();
            const nReadableGate = crypto.randomUUID();
            const nBadFileReply = crypto.randomUUID();
            const nModel = crypto.randomUUID();
            const nAnalyst = crypto.randomUUID();
            const nRetry = crypto.randomUUID();
            const nScoreGate = crypto.randomUUID();
            const nShortlist = crypto.randomUUID();
            const nReject = crypto.randomUUID();

            const defaultJD = 'Junior Full-Stack Developer: React, TypeScript, Node.js, SQL, Git, REST APIs, good communication';

            const templateNodes: Node<NodeData>[] = [
                {
                    id: nTrigger,
                    type: 'custom',
                    position: { x: 420, y: 30 },
                    data: {
                        label: 'Telegram Resume Trigger',
                        type: 'trigger',
                        config: {
                            integrationId: 'telegram',
                            actionId: 'telegram_message',
                            rfType: 'custom',
                            originalType: 'trigger',
                            data: {
                                botToken: '',
                                text: '',
                            },
                        },
                    } as unknown as NodeData,
                },
                {
                    id: nFile,
                    type: 'custom',
                    position: { x: 420, y: 180 },
                    data: {
                        label: 'Extract Resume Text',
                        type: 'tool',
                        config: {
                            integrationId: 'tool',
                            actionId: 'file_reader',
                            rfType: 'custom',
                            originalType: 'tool',
                            ephemeralInMemory: true,
                            data: {
                                fileId: '{{Telegram Resume Trigger.file_id}}',
                                fileName: '{{Telegram Resume Trigger.file_name}}',
                                mimeType: '{{Telegram Resume Trigger.mime_type}}',
                                ephemeralInMemory: true,
                                inlineText: '',
                                inlineBase64: '',
                            },
                        },
                    } as unknown as NodeData,
                },
                {
                    id: nReadableGate,
                    type: 'if_else',
                    position: { x: 420, y: 340 },
                    data: {
                        label: 'Readable Resume Text?',
                        type: 'logic_gate',
                        config: {
                            integrationId: 'if_else',
                            actionId: 'condition',
                            rfType: 'if_else',
                            originalType: 'logic_gate',
                            data: {
                                leftValue: '{{Extract Resume Text.hasText}}',
                                operator: 'equals',
                                rightValue: 'true',
                            },
                        },
                    } as unknown as NodeData,
                },
                {
                    id: nBadFileReply,
                    type: 'custom',
                    position: { x: 760, y: 520 },
                    data: {
                        label: 'Reply: Unreadable File',
                        type: 'social_action',
                        config: {
                            integrationId: 'telegram',
                            actionId: 'send_message',
                            rfType: 'custom',
                            originalType: 'social_action',
                            data: {
                                botToken: '',
                                chatId: '{{Telegram Resume Trigger.chat_id}}',
                                text: "I couldn't read this file. Please send a text-based PDF or DOCX.",
                            },
                        },
                    } as unknown as NodeData,
                },
                {
                    id: nModel,
                    type: 'custom',
                    position: { x: 40, y: 520 },
                    data: {
                        label: 'Groq Chat Model',
                        type: 'chat_model',
                        config: {
                            integrationId: 'groq',
                            actionId: 'model',
                            rfType: 'custom',
                            originalType: 'chat_model',
                            data: {
                                model: 'qwen/qwen3.8-27b',
                            },
                        },
                    } as unknown as NodeData,
                },
                {
                    id: nAnalyst,
                    type: 'ai_agent',
                    position: { x: 320, y: 510 },
                    data: {
                        label: 'AI Resume Analyst',
                        type: 'ai_action',
                        config: {
                            integrationId: 'groq',
                            actionId: 'agent',
                            rfType: 'ai_agent',
                            originalType: 'ai_action',
                            strictJson: true,
                            skipMemory: true,
                            jobDescription: defaultJD,
                            data: {
                                model: 'qwen/qwen3.8-27b',
                                strictJson: true,
                                skipMemory: true,
                                jobDescription: defaultJD,
                                systemPrompt: `You are an expert HR technical recruiter. Compare the candidate's resume against the Job Description and return STRICT JSON ONLY (no markdown, no explanation outside JSON) matching this exact schema:
{"score": 0-100 integer, "matched_skills": ["..."], "missing_skills": ["..."], "years_experience": number, "summary": "2 short sentences"}`,
                                userPrompt: `=== JOB DESCRIPTION ===
{{jobDescription}}

=== CANDIDATE RESUME TEXT ===
{{Extract Resume Text.text}}`,
                            },
                        },
                    } as unknown as NodeData,
                },
                {
                    id: nRetry,
                    type: 'retry',
                    position: { x: 320, y: 710 },
                    data: {
                        label: 'Retry Invalid JSON',
                        type: 'logic_gate',
                        config: {
                            integrationId: 'retry',
                            actionId: 'retry',
                            rfType: 'retry',
                            originalType: 'retry',
                            data: {
                                maxAttempts: 2,
                                delay: 2,
                            },
                        },
                    } as unknown as NodeData,
                },
                {
                    id: nScoreGate,
                    type: 'if_else',
                    position: { x: 320, y: 860 },
                    data: {
                        label: 'Score >= 70?',
                        type: 'logic_gate',
                        config: {
                            integrationId: 'if_else',
                            actionId: 'condition',
                            rfType: 'if_else',
                            originalType: 'logic_gate',
                            data: {
                                leftValue: '{{AI Resume Analyst.score}}',
                                operator: 'greater_than_or_equal',
                                rightValue: '70',
                            },
                        },
                    } as unknown as NodeData,
                },
                {
                    id: nShortlist,
                    type: 'custom',
                    position: { x: 110, y: 1050 },
                    data: {
                        label: 'Reply: SHORTLIST',
                        type: 'social_action',
                        config: {
                            integrationId: 'telegram',
                            actionId: 'send_message',
                            rfType: 'custom',
                            originalType: 'social_action',
                            data: {
                                botToken: '',
                                chatId: '{{Telegram Resume Trigger.chat_id}}',
                                text: `Candidate Score: {{AI Resume Analyst.score}}/100 ✅ SHORTLISTED
Matched: {{AI Resume Analyst.matched_skills_text}}
Missing: {{AI Resume Analyst.missing_skills_text}}
Summary: {{AI Resume Analyst.summary}}`,
                            },
                        },
                    } as unknown as NodeData,
                },
                {
                    id: nReject,
                    type: 'custom',
                    position: { x: 540, y: 1050 },
                    data: {
                        label: 'Reply: REJECT',
                        type: 'social_action',
                        config: {
                            integrationId: 'telegram',
                            actionId: 'send_message',
                            rfType: 'custom',
                            originalType: 'social_action',
                            data: {
                                botToken: '',
                                chatId: '{{Telegram Resume Trigger.chat_id}}',
                                text: `Candidate Score: {{AI Resume Analyst.score}}/100 ❌ REJECTED
Matched: {{AI Resume Analyst.matched_skills_text}}
Missing: {{AI Resume Analyst.missing_skills_text}}
Summary: {{AI Resume Analyst.summary}}`,
                            },
                        },
                    } as unknown as NodeData,
                },
            ];

            const templateEdges: Edge[] = [
                { id: crypto.randomUUID(), source: nTrigger, target: nFile, animated: true },
                { id: crypto.randomUUID(), source: nFile, target: nReadableGate, animated: true },
                { id: crypto.randomUUID(), source: nReadableGate, target: nBadFileReply, sourceHandle: 'false', animated: true, label: 'Unreadable / Empty' },
                { id: crypto.randomUUID(), source: nReadableGate, target: nAnalyst, sourceHandle: 'true', animated: true, label: 'Text Extracted' },
                { id: crypto.randomUUID(), source: nModel, target: nAnalyst, targetHandle: 'chat_model', animated: true },
                { id: crypto.randomUUID(), source: nAnalyst, target: nRetry, animated: true },
                { id: crypto.randomUUID(), source: nRetry, target: nScoreGate, animated: true },
                { id: crypto.randomUUID(), source: nScoreGate, target: nShortlist, sourceHandle: 'true', animated: true, label: 'SHORTLIST (>= 70)' },
                { id: crypto.randomUUID(), source: nScoreGate, target: nReject, sourceHandle: 'false', animated: true, label: 'REJECT (< 70)' },
            ];

            setNodes(templateNodes);
            setEdges(templateEdges);
            setWorkflowName('Telegram Resume Screener');
            toast.success('📄 Telegram Resume Screener template loaded (HR · 100% Free)!', { duration: 4000 });
        } else if (templateId === 'ai_tech_radar_cve_copilot') {
            const nTrigger = crypto.randomUUID();
            const nMarket = crypto.randomUUID();
            const nArxiv = crypto.randomUUID();
            const nSecurity = crypto.randomUUID();
            const nModel = crypto.randomUUID();
            const nAgent = crypto.randomUUID();
            const nGate = crypto.randomUUID();
            const nAlertOut = crypto.randomUUID();
            const nCleanOut = crypto.randomUUID();

            const templateNodes: Node<NodeData>[] = [
                {
                    id: nTrigger,
                    type: 'custom',
                    position: { x: 420, y: 40 },
                    data: {
                        label: 'Topic & Package Input',
                        type: 'trigger',
                        config: {
                            integrationId: 'webhook',
                            actionId: 'receive',
                            rfType: 'custom',
                            originalType: 'trigger',
                            data: {
                                text: 'langchain',
                                query: 'langchain',
                            },
                        },
                    } as unknown as NodeData,
                },
                {
                    id: nMarket,
                    type: 'custom',
                    position: { x: 80, y: 210 },
                    data: {
                        label: 'HN Market Pulse',
                        type: 'api_action',
                        config: {
                            integrationId: 'market_pulse',
                            actionId: 'hn_search',
                            rfType: 'custom',
                            originalType: 'api_action',
                            data: {
                                query: '{{Topic & Package Input.text}}',
                                defaultQuery: 'langchain',
                                limit: 4,
                            },
                        },
                    } as unknown as NodeData,
                },
                {
                    id: nArxiv,
                    type: 'custom',
                    position: { x: 420, y: 210 },
                    data: {
                        label: 'ArXiv Research Radar',
                        type: 'api_action',
                        config: {
                            integrationId: 'arxiv_radar',
                            actionId: 'search_papers',
                            rfType: 'custom',
                            originalType: 'api_action',
                            data: {
                                query: '{{Topic & Package Input.text}}',
                                defaultQuery: 'langchain',
                                maxResults: 4,
                            },
                        },
                    } as unknown as NodeData,
                },
                {
                    id: nSecurity,
                    type: 'custom',
                    position: { x: 760, y: 210 },
                    data: {
                        label: 'OSV Security & GitHub Audit',
                        type: 'api_action',
                        config: {
                            integrationId: 'security_audit',
                            actionId: 'scan_package',
                            rfType: 'custom',
                            originalType: 'api_action',
                            data: {
                                packageName: '{{Topic & Package Input.text}}',
                                ecosystem: 'Auto',
                                defaultQuery: 'langchain',
                            },
                        },
                    } as unknown as NodeData,
                },
                {
                    id: nModel,
                    type: 'custom',
                    position: { x: 100, y: 420 },
                    data: {
                        label: 'Groq Chat Model',
                        type: 'chat_model',
                        config: {
                            integrationId: 'groq',
                            actionId: 'model',
                            rfType: 'custom',
                            originalType: 'chat_model',
                            data: {
                                model: 'qwen/qwen3.8-27b',
                            },
                        },
                    } as unknown as NodeData,
                },
                {
                    id: nAgent,
                    type: 'ai_agent',
                    position: { x: 420, y: 410 },
                    data: {
                        label: 'AI Tech-Radar Analyst',
                        type: 'ai_action',
                        config: {
                            integrationId: 'groq',
                            actionId: 'agent',
                            rfType: 'ai_agent',
                            originalType: 'ai_action',
                            data: {
                                model: 'qwen/qwen3.8-27b',
                                systemPrompt: `You are an Autonomous AI Tech-Radar, Research & DevSecOps Due-Diligence Copilot.
Synthesize the three live intelligence feeds below into a crisp, high-signal Executive Briefing:
1. **Market Demand & Developer Buzz** (from Hacker News)
2. **Cutting-Edge Academic Research** (cite real ArXiv paper titles & dates)
3. **Open-Source Adoption & CVE Security Risk** (cite GitHub stars & OSV vulnerability counts/IDs)
4. **Adoption Verdict & Demand Score (1-100)** + concrete engineering recommendation.`,
                                userPrompt: `Analyze technology/package: {{Topic & Package Input.text}}

=== LIVE HACKER NEWS MARKET PULSE ===
{{HN Market Pulse.summary}}

=== LIVE ARXIV AI RESEARCH ===
{{ArXiv Research Radar.summary}}

=== LIVE OSV.DEV CVE & GITHUB AUDIT ===
{{OSV Security & GitHub Audit.summary}}`,
                            },
                        },
                    } as unknown as NodeData,
                },
                {
                    id: nGate,
                    type: 'if_else',
                    position: { x: 420, y: 630 },
                    data: {
                        label: 'CVE Advisories Found?',
                        type: 'logic_gate',
                        config: {
                            integrationId: 'if_else',
                            actionId: 'condition',
                            rfType: 'if_else',
                            originalType: 'logic_gate',
                            data: {
                                leftValue: '{{OSV Security & GitHub Audit.vulnerabilityCount}}',
                                operator: 'greater_than',
                                rightValue: '0',
                            },
                        },
                    } as unknown as NodeData,
                },
                {
                    id: nAlertOut,
                    type: 'custom',
                    position: { x: 180, y: 820 },
                    data: {
                        label: 'Security Alert Brief',
                        type: 'data_tool',
                        config: {
                            integrationId: 'crm_capture',
                            actionId: 'capture',
                            rfType: 'custom',
                            originalType: 'data_tool',
                            data: {
                                resultType: 'security_alert',
                                title: 'SECURITY ALERT: {{OSV Security & GitHub Audit.packageName}} ({{OSV Security & GitHub Audit.vulnerabilityCount}} CVEs)',
                                tags: 'tech-radar,security-alert,cve,arxiv',
                                sourceNodeId: nAgent,
                            },
                        },
                    } as unknown as NodeData,
                },
                {
                    id: nCleanOut,
                    type: 'custom',
                    position: { x: 660, y: 820 },
                    data: {
                        label: 'Clean Tech-Radar Digest',
                        type: 'data_tool',
                        config: {
                            integrationId: 'crm_capture',
                            actionId: 'capture',
                            rfType: 'custom',
                            originalType: 'data_tool',
                            data: {
                                resultType: 'tech_radar',
                                title: 'CLEAN RADAR: {{Topic & Package Input.text}} — Adoption & Research Brief',
                                tags: 'tech-radar,clean-audit,arxiv,market-pulse',
                                sourceNodeId: nAgent,
                            },
                        },
                    } as unknown as NodeData,
                },
            ];

            const templateEdges: Edge[] = [
                { id: crypto.randomUUID(), source: nTrigger, target: nMarket, animated: true },
                { id: crypto.randomUUID(), source: nTrigger, target: nArxiv, animated: true },
                { id: crypto.randomUUID(), source: nTrigger, target: nSecurity, animated: true },
                { id: crypto.randomUUID(), source: nModel, target: nAgent, targetHandle: 'chat_model', animated: true },
                { id: crypto.randomUUID(), source: nMarket, target: nAgent, animated: true },
                { id: crypto.randomUUID(), source: nArxiv, target: nAgent, animated: true },
                { id: crypto.randomUUID(), source: nSecurity, target: nAgent, animated: true },
                { id: crypto.randomUUID(), source: nAgent, target: nGate, animated: true },
                { id: crypto.randomUUID(), source: nGate, target: nAlertOut, sourceHandle: 'true', animated: true, label: 'CVEs > 0 (Alert)' },
                { id: crypto.randomUUID(), source: nGate, target: nCleanOut, sourceHandle: 'false', animated: true, label: '0 CVEs (Clean)' },
            ];

            setNodes(templateNodes);
            setEdges(templateEdges);
            setWorkflowName('AI Tech-Radar, ArXiv & CVE Security Copilot');
            toast.success('🚀 AI Tech-Radar & CVE Copilot loaded (100% Free Live APIs)!', { duration: 4000 });
        } else if (templateId === 'teacher_assignment_generator') {
            const nTrigger = crypto.randomUUID();
            const nModel = crypto.randomUUID();
            const nGenerator = crypto.randomUUID();
            const nRetry = crypto.randomUUID();
            const nDocGate = crypto.randomUUID();
            const nSheetGate = crypto.randomUUID();
            const nGoogleDoc = crypto.randomUUID();
            const nGoogleSheet = crypto.randomUUID();

            const formFields = JSON.stringify([
                { name: 'topic', label: 'Topic / Subject', type: 'text', required: false, placeholder: 'e.g. DBMS Normalization & SQL Joins' },
                { name: 'syllabus', label: 'Syllabus / Units (Optional)', type: 'textarea', required: false, placeholder: 'Paste unit syllabus or key topics...' },
                { name: 'studentCount', label: 'Number of Students', type: 'number', required: true, defaultValue: '5', placeholder: '5' },
                { name: 'outputFormat', label: 'Output Format', type: 'select', required: true, options: ['both', 'doc', 'sheet'], defaultValue: 'both' },
            ]);

            const templateNodes: Node<NodeData>[] = [
                {
                    id: nTrigger,
                    type: 'custom',
                    position: { x: 420, y: 30 },
                    data: {
                        label: 'Teacher Intake Form',
                        type: 'trigger',
                        config: {
                            integrationId: 'form_trigger',
                            actionId: 'on_submit',
                            rfType: 'custom',
                            originalType: 'trigger',
                            data: {
                                formTitle: 'Teacher Unique Assignment Generator',
                                formDescription: 'Enter a Topic or Syllabus and Student Count to generate unique assignments per student and export to Google Docs or Google Sheets (Excel).',
                                fields: formFields,
                            },
                        },
                    } as unknown as NodeData,
                },
                {
                    id: nModel,
                    type: 'custom',
                    position: { x: 80, y: 200 },
                    data: {
                        label: 'Groq Chat Model',
                        type: 'chat_model',
                        config: {
                            integrationId: 'groq',
                            actionId: 'model',
                            rfType: 'custom',
                            originalType: 'chat_model',
                            data: { model: 'qwen/qwen3.8-27b' },
                        },
                    } as unknown as NodeData,
                },
                {
                    id: nGenerator,
                    type: 'ai_agent',
                    position: { x: 420, y: 200 },
                    data: {
                        label: 'AI Assignment Generator',
                        type: 'ai_action',
                        config: {
                            integrationId: 'groq',
                            actionId: 'agent',
                            rfType: 'ai_agent',
                            originalType: 'ai_action',
                            strictAssignments: true,
                            skipMemory: true,
                            topic: 'Database Management Systems: Normalization & SQL Joins',
                            syllabus: '',
                            studentCount: 5,
                            outputFormat: 'both',
                            data: {
                                model: 'qwen/qwen3.8-27b',
                                strictAssignments: true,
                                skipMemory: true,
                                topic: 'Database Management Systems: Normalization & SQL Joins',
                                syllabus: '',
                                studentCount: 5,
                                outputFormat: 'both',
                                systemPrompt: 'You are an expert university instructor. Create unique, plagiarism-resistant individual assignments from the provided Topic and/or Syllabus for each student so no two students receive the same prompt.',
                                userPrompt: 'Create {{studentCount}} different assignments mapped Student 1 - Assignment 1 through Student {{studentCount}} - Assignment {{studentCount}}.\n\nTopic: {{topic}}\nSyllabus:\n{{syllabus}}',
                            },
                        },
                    } as unknown as NodeData,
                },
                {
                    id: nRetry,
                    type: 'custom',
                    position: { x: 420, y: 370 },
                    data: {
                        label: 'Retry Invalid JSON',
                        type: 'retry',
                        config: {
                            integrationId: 'retry',
                            actionId: 'retry',
                            rfType: 'retry',
                            originalType: 'retry',
                            data: { maxAttempts: 2, delay: 2 },
                        },
                    } as unknown as NodeData,
                },
                {
                    id: nDocGate,
                    type: 'if_else',
                    position: { x: 160, y: 540 },
                    data: {
                        label: 'Export Google Docs?',
                        type: 'logic_gate',
                        config: {
                            integrationId: 'if_else',
                            actionId: 'condition',
                            rfType: 'if_else',
                            originalType: 'logic_gate',
                            data: {
                                leftValue: '{{AI Assignment Generator.wantsDoc}}',
                                operator: 'equals',
                                rightValue: 'true',
                            },
                        },
                    } as unknown as NodeData,
                },
                {
                    id: nSheetGate,
                    type: 'if_else',
                    position: { x: 680, y: 540 },
                    data: {
                        label: 'Export Excel / Sheet?',
                        type: 'logic_gate',
                        config: {
                            integrationId: 'if_else',
                            actionId: 'condition',
                            rfType: 'if_else',
                            originalType: 'logic_gate',
                            data: {
                                leftValue: '{{AI Assignment Generator.wantsSheet}}',
                                operator: 'equals',
                                rightValue: 'true',
                            },
                        },
                    } as unknown as NodeData,
                },
                {
                    id: nGoogleDoc,
                    type: 'custom',
                    position: { x: 160, y: 720 },
                    data: {
                        label: 'Create Google Doc',
                        type: 'api_action',
                        config: {
                            integrationId: 'google_docs',
                            actionId: 'create_doc',
                            rfType: 'custom',
                            originalType: 'api_action',
                            data: {
                                title: '{{AI Assignment Generator.docTitle}}',
                                content: '{{AI Assignment Generator.docContent}}',
                            },
                        },
                    } as unknown as NodeData,
                },
                {
                    id: nGoogleSheet,
                    type: 'custom',
                    position: { x: 680, y: 720 },
                    data: {
                        label: 'Create Google Sheet (Excel)',
                        type: 'api_action',
                        config: {
                            integrationId: 'google_sheets',
                            actionId: 'create_sheet',
                            rfType: 'custom',
                            originalType: 'api_action',
                            data: {
                                title: '{{AI Assignment Generator.docTitle}}',
                                sheetName: 'Assignments',
                                values: '{{AI Assignment Generator.sheetValues}}',
                            },
                        },
                    } as unknown as NodeData,
                },
            ];

            const templateEdges: Edge[] = [
                { id: crypto.randomUUID(), source: nTrigger, target: nGenerator, animated: true },
                { id: crypto.randomUUID(), source: nModel, target: nGenerator, targetHandle: 'chat_model', animated: true },
                { id: crypto.randomUUID(), source: nGenerator, target: nRetry, animated: true },
                { id: crypto.randomUUID(), source: nRetry, target: nDocGate, animated: true },
                { id: crypto.randomUUID(), source: nRetry, target: nSheetGate, animated: true },
                { id: crypto.randomUUID(), source: nDocGate, target: nGoogleDoc, sourceHandle: 'true', animated: true, label: 'Doc Enabled' },
                { id: crypto.randomUUID(), source: nSheetGate, target: nGoogleSheet, sourceHandle: 'true', animated: true, label: 'Excel/Sheet Enabled' },
            ];

            setNodes(templateNodes);
            setEdges(templateEdges);
            setWorkflowName('Teacher Unique Assignment Generator');
            toast.success('🎓 Teacher Unique Assignment Generator loaded!', { duration: 4000 });
        }
    }, [setNodes, setEdges, setWorkflowName]);

    const handleSave = async () => {
        setIsSaving(true);
        const toastId = toast.loading('Saving workflow...');
        console.log('💾 [SAVE] Starting save process...');

        try {
            // 0. Validate user from auth state
            if (!user) throw new Error('User not authenticated');

            // --- Server-Side Save Call ---
            console.log('💾 [SAVE] Calling server-side save API...');
            const response = await fetch('/api/workflows/save', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    workflowId,
                    workflowName,
                    nodes,
                    edges
                })
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.error || 'Failed to save workflow');
            }

            console.log('✅ [SAVE] server-side save complete:', result.workflowId);

            localStorage.removeItem('builder_nodes');
            localStorage.removeItem('builder_edges');

            if (!workflowId) {
                setWorkflowId(result.workflowId);
                router.replace(`/builder?id=${result.workflowId}`);
            }

            toast.success('Workflow saved!', { id: toastId });
        } catch (err) {
            console.error('❌ [SAVE] Process failed:', err);
            const error = err as Error;
            const errorMessage = error.message || 'Unknown error';
            toast.error(`Save failed: ${errorMessage}`, { id: toastId });
        } finally {
            setIsSaving(false);
        }
    };

    const handleRun = async () => {
        setIsExecuting(true);
        setExecutionLogs([]);
        setShowConsole(true);
        toast.loading('Starting engine...', { id: 'exec' });

        let runner: WorkflowRunner | null = null;
        // Hoisted so catch/finally can always access them
        let startTime = Date.now();
        let runRecordId: string | null = null;
        try {
            // 1. Map ReactFlow state to engine types
            const engineNodes: WorkflowNode[] = nodes.map(n => ({
                id: n.id,
                workflow_id: 'local',
                type: (n.data as unknown as NodeData).type as NodeType,
                label: (n.data as unknown as NodeData).label,
                position_x: n.position.x,
                position_y: n.position.y,
                config: (n.data as unknown as NodeData).config || {},
                created_at: new Date().toISOString()
            }));

            const engineEdges: WorkflowEdge[] = edges.map(e => {
                // FAIL-SAFE: Check every possible property ReactFlow might use
                const sH = e.sourceHandle || (e as unknown as { source_id?: string }).source_id || (e as unknown as { src_handle?: string }).src_handle || null;
                const tH = e.targetHandle || (e as unknown as { target_id?: string }).target_id || (e as unknown as { tgt_handle?: string }).tgt_handle || null;

                // Polyfill for IF/ELSE nodes if sourceHandle is missing
                const srcNode = nodes.find(n => n.id === e.source);
                const srcType = (srcNode?.data as NodeData)?.type || srcNode?.type;

                if (!sH && (srcType === 'if_else' || srcType === 'logic_gate')) {
                    console.warn(`⚠️ [BUILDER] Edge ${e.id} from IF/ELSE node ${e.source} is missing a handle ID. Output may be dual-path.`);
                }

                return {
                    id: e.id,
                    workflow_id: 'local',
                    source_node_id: e.source,
                    target_node_id: e.target,
                    source_handle: sH ? String(sH) : null,
                    target_handle: tH ? String(tH) : null,
                    label: e.label?.toString() || null,
                    created_at: new Date().toISOString()
                };
            });

            console.log("🚀 [BUILDER] engineEdges (Repaired):", engineEdges.map(e => ({
                id: e.id,
                src: e.source_node_id,
                tgt: e.target_node_id,
                sH: e.source_handle
            })));

            // 2. Extract Trigger Data
            // We look for 'input' (manual) or 'trigger' (webhook/cron) nodes
            const triggerNode = nodes.find(n => ['input', 'trigger'].includes((n.data as NodeData).type));

            // Priority: triggerData (Manual Input) -> config.data (Legacy Code)
            let triggerData = ((triggerNode?.data as NodeData)?.config as Record<string, unknown>)?.triggerData || ((triggerNode?.data as NodeData)?.config as Record<string, unknown>)?.data || {};

            // LOCAL RUN FIX:
            // If running locally and no chat_id is provided, inject a mock one so Telegram action doesn't fail validation.
            // This allows users to test the "AI -> Telegram" flow without a real webhook event.
            if (!(triggerData as { chat_id?: string }).chat_id) {
                console.log("Injecting mock data for local execution");
                triggerData = {
                    ...triggerData,
                    chat_id: "123456789",
                    text: (triggerData as { text?: string }).text || "Hello from Aion Builder!" // Mock Text
                } as Record<string, unknown>;
            }

            // 3. Initialize Runner with environment context (tokens)
            console.log('🚀 [RUNNER] Fetching auth tokens...');
            const googleToken = await Promise.race([
                getAccessToken('google'),
                new Promise<null>((resolve) => setTimeout(() => resolve(null), 5000))
            ]);
            const env: Record<string, string> = {};
            if (googleToken) {
                console.log('🚀 [RUNNER] Google Token acquired.');
                env.GOOGLE_ACCESS_TOKEN = googleToken;
            }

            runner = new WorkflowRunner(engineNodes, engineEdges, env);

            // 4. Insert a "running" record BEFORE executing so it appears in Runs page immediately
            startTime = Date.now(); // Reset to capture actual execution start (post token fetch)
            if (workflowId && user) {
                const { data: runRecord } = await supabase
                    .from('workflow_runs')
                    .insert({
                        workflow_id: workflowId,
                        user_id: user.id,
                        status: 'running',
                        started_at: new Date(startTime).toISOString(),
                        logs: '[]',
                    })
                    .select('id')
                    .single();
                runRecordId = runRecord?.id || null;
            }

            // 5. Execute with live log updates
            toast.loading('Executing DAG...', { id: 'exec' });

            await runner.execute(triggerData, (log: RunLog) => {
                setExecutionLogs(prev => {
                    const existing = prev.findIndex(l => l.nodeId === log.nodeId);
                    const formattedLog = {
                        nodeId: log.nodeId,
                        status: log.status,
                        timestamp: new Date(log.timestamp).toLocaleTimeString(),
                        output: log.output,
                        error: log.error
                    };

                    if (existing !== -1) {
                        const newLogs = [...prev];
                        newLogs[existing] = formattedLog;
                        return newLogs;
                    }
                    return [...prev, formattedLog];
                });
            });

            const duration_ms = Date.now() - startTime;
            const finalLogs = runner.getLogs();
            const allSuccess = finalLogs.every(l => l.status !== 'failed');

            // 6. Update run record with final status + duration + redacted serialised logs (never persist resume text)
            if (runRecordId) {
                const sanitizedLogs = finalLogs.map((l) => {
                    const out = l.output as Record<string, unknown> | undefined;
                    if (out && out._redactFromPersistedLogs) {
                        return { ...l, output: { ...out, text: '[REDACTED - PROCESSED IN MEMORY ONLY]', inlineBase64: undefined } };
                    }
                    return l;
                });
                const { error: updateErr } = await supabase
                    .from('workflow_runs')
                    .update({
                        status: allSuccess ? 'success' : 'failed',
                        duration_ms,
                        logs: JSON.stringify(sanitizedLogs),
                        completed_at: new Date().toISOString(),
                    })
                    .eq('id', runRecordId);
                if (updateErr) {
                    console.error('[RUNS] Failed to update run record — RLS policy may be missing:', updateErr.message);
                    console.warn('[RUNS] → Run this SQL in Supabase Dashboard: CREATE POLICY "Users can update own runs" ON public.workflow_runs FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);');
                }
            }

            toast.success('Execution completed!', { id: 'exec' });
        } catch (error: any) {
            console.error('Execution Error:', error);

            // Add error log to the console if it failed at a specific node
            const lastLog = runner?.getLogs().slice(-1)[0];
            if (lastLog) {
                setExecutionLogs(prev => {
                    const existing = prev.findIndex(l => l.nodeId === lastLog.nodeId);
                    const errorLog = {
                        nodeId: lastLog.nodeId,
                        status: 'error' as any,
                        timestamp: new Date().toLocaleTimeString(),
                        error: error.message
                    };
                    if (existing !== -1) {
                        const newLogs = [...prev];
                        newLogs[existing] = { ...newLogs[existing], ...errorLog };
                        return newLogs;
                    }
                    return [...prev, errorLog];
                });
            }

            toast.error(`Error: ${error.message}`, { id: 'exec' });

            // Mark the run as failed in DB so it doesn't stay stuck as 'running'
            if (runRecordId) {
                await supabase
                    .from('workflow_runs')
                    .update({
                        status: 'failed',
                        duration_ms: Date.now() - startTime,
                        completed_at: new Date().toISOString(),
                        logs: JSON.stringify(runner?.getLogs() || []),
                    })
                    .eq('id', runRecordId);
            }
        } finally {
            setIsExecuting(false);
        }
    };

    return (
        <div className="flex flex-col h-screen bg-[var(--bg)] text-[var(--fg)] font-sans">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border)] bg-[var(--card)]">
                <div className="flex items-center gap-2">
                    <h2 className="text-lg font-semibold text-[var(--fg)]">Workflow Builder</h2>
                    <div className="w-px h-6 bg-[var(--border)] mx-2" />
                    <input
                        type="text"
                        value={workflowName}
                        onChange={(e) => setWorkflowName(e.target.value)}
                        placeholder="Name your worker..."
                        className="bg-transparent border-none text-sm font-medium text-(--muted-fg) focus:text-[var(--fg)] outline-none w-64 px-2 py-1 rounded transition-colors"
                    />
                </div>
                <div className="flex items-center gap-2">
                    <Button variant="ghost" size="icon" title="Undo">
                        <Undo2 className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" title="Redo">
                        <Redo2 className="w-4 h-4" />
                    </Button>
                    <div className="w-px h-6 bg-[var(--border)] mx-1" />
                    <Button variant="ghost" size="icon" title="Export" onClick={() => {
                        const blob = new Blob([JSON.stringify({ nodes, edges, name: workflowName }, null, 2)], { type: 'application/json' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `${workflowName.replace(/\s+/g, '_').toLowerCase()}.json`;
                        a.click();
                    }}>
                        <Download className="w-4 h-4" />
                    </Button>
                    <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleImport}
                        accept=".json"
                        className="hidden"
                    />
                    <Button variant="ghost" size="icon" title="Import" onClick={() => fileInputRef.current?.click()}>
                        <Upload className="w-4 h-4" />
                    </Button>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={handleRun}
                        disabled={isExecuting || isSaving}
                    >
                        <Play className={cn("w-4 h-4", isExecuting && "animate-pulse text-primary-500")} />
                        {isExecuting ? 'Running...' : 'Run'}
                    </Button>
                    <Button size="sm" onClick={handleSave} disabled={isSaving || isExecuting}>
                        <Save className={cn("w-4 h-4", isSaving && "animate-spin")} />
                        {isSaving ? 'Saving...' : 'Save'}
                    </Button>
                    <Button
                        size="sm"
                        variant="gradient"
                        onClick={() => setIsPublishingPanelOpen(true)}
                        className="shadow-lg shadow-primary-500/20"
                    >
                        <Sparkles className="w-4 h-4" />
                        Publish
                    </Button>
                    <div className="w-px h-6 bg-[var(--border)] mx-1" />
                    <Button
                        variant={showConsole ? "secondary" : "ghost"}
                        size="sm"
                        onClick={() => setShowConsole(!showConsole)}
                        className={cn(showConsole && "bg-primary-500/10 text-primary-500 hover:bg-primary-500/20")}
                    >
                        <Terminal className="w-4 h-4" />
                        Console {executionLogs.length > 0 && `(${executionLogs.length})`}
                    </Button>
                </div>
            </div>

            <div className="flex-1 flex overflow-hidden">
                {/* Node Palette — categorized with search */}
                <div className="w-56 border-r border-[var(--border)] bg-[var(--card)]/50 flex flex-col hidden md:flex">
                    {/* Templates */}
                    <div className="p-2 border-b border-[var(--border)] bg-gradient-to-b from-violet-500/5 to-transparent">
                        <p className="text-[9px] font-bold uppercase tracking-[0.1em] mb-1.5 opacity-70 ml-1 text-violet-400">⚡ Templates</p>
                        <button
                            onClick={() => loadTemplate('smart_email_responder')}
                            className="w-full flex items-start gap-2 px-2 py-2 rounded-md border border-violet-500/20 bg-violet-500/5 hover:bg-violet-500/10 hover:border-violet-500/40 transition-all text-left group"
                        >
                            <span className="text-base shrink-0 mt-0.5">📧</span>
                            <div className="min-w-0">
                                <p className="text-[11px] font-semibold text-[var(--fg)] truncate leading-tight">Email Auto-Responder</p>
                                <p className="text-[9px] text-(--muted-fg) leading-tight mt-0.5">Gmail → AI → Reply/Notion/Archive</p>
                            </div>
                        </button>
                        <button
                            onClick={() => loadTemplate('telegram_resume_screener')}
                            className="w-full mt-1.5 flex items-start gap-2 px-2 py-2 rounded-md border border-teal-500/30 bg-teal-500/10 hover:bg-teal-500/20 hover:border-teal-500/50 transition-all text-left group"
                        >
                            <span className="text-base shrink-0 mt-0.5">📄</span>
                            <div className="min-w-0">
                                <p className="text-[11px] font-semibold text-teal-300 truncate leading-tight">Telegram Resume Screener</p>
                                <p className="text-[9px] text-(--muted-fg) leading-tight mt-0.5">PDF/DOCX → Groq JSON → Shortlist/Reject</p>
                            </div>
                        </button>
                        <button
                            onClick={() => loadTemplate('ai_tech_radar_cve_copilot')}
                            className="w-full mt-1.5 flex items-start gap-2 px-2 py-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 hover:border-emerald-500/50 transition-all text-left group"
                        >
                            <span className="text-base shrink-0 mt-0.5">🛡️</span>
                            <div className="min-w-0">
                                <p className="text-[11px] font-semibold text-emerald-300 truncate leading-tight">AI Tech-Radar & CVE Copilot</p>
                                <p className="text-[9px] text-(--muted-fg) leading-tight mt-0.5">HN + ArXiv + OSV CVEs → AI → Alert</p>
                            </div>
                        </button>
                        <button
                            onClick={() => loadTemplate('teacher_assignment_generator')}
                            className="w-full mt-1.5 flex items-start gap-2 px-2 py-2 rounded-md border border-indigo-500/30 bg-indigo-500/10 hover:bg-indigo-500/20 hover:border-indigo-500/50 transition-all text-left group"
                        >
                            <span className="text-base shrink-0 mt-0.5">🎓</span>
                            <div className="min-w-0">
                                <p className="text-[11px] font-semibold text-indigo-300 truncate leading-tight">Teacher Assignment Gen</p>
                                <p className="text-[9px] text-(--muted-fg) leading-tight mt-0.5">Topic/Syllabus + N Students → Docs/Excel</p>
                            </div>
                        </button>
                    </div>
                    {/* Search */}
                    <div className="p-2.5 border-b border-[var(--border)]">
                        <div className="relative">
                            <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-(--muted-fg)" />
                            <input
                                placeholder="Filter nodes..."
                                value={paletteSearch}
                                onChange={e => setPaletteSearch(e.target.value)}
                                className="w-full pl-7 pr-2 py-1.5 text-[11px] bg-[var(--muted)] border border-[var(--border)] rounded-md text-[var(--fg)] outline-none focus:ring-1 focus:ring-violet-500"
                            />
                        </div>
                    </div>
                    {/* Categories */}
                    <div className="flex-1 overflow-y-auto p-2.5 space-y-3 custom-scrollbar">
                        {paletteCategories.map(cat => {
                            const filteredItems = cat.items.filter(item =>
                                !paletteSearch || item.label.toLowerCase().includes(paletteSearch.toLowerCase())
                            );
                            if (filteredItems.length === 0) return null;
                            return (
                                <div key={cat.category}>
                                    <p className={cn('text-[9px] font-bold uppercase tracking-[0.1em] mb-1.5 opacity-70 ml-1', cat.color)}>
                                        {cat.category}
                                    </p>
                                    <div className="space-y-0.5">
                                        {filteredItems.map(item => (
                                            <button
                                                key={item.label + item.integrationId}
                                                onClick={() => addNode(item.type as NodeType, item.label, item.integrationId, item.nodeType, item.actionId)}
                                                draggable
                                                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md border border-transparent hover:border-[var(--border)] hover:bg-[var(--muted)] transition-all text-left group"
                                            >
                                                <div className="w-6 h-6 rounded-md bg-[var(--muted)] flex items-center justify-center shrink-0 group-hover:bg-[var(--card)] transition-colors">
                                                    <item.icon className="w-3 h-3 text-(--muted-fg) group-hover:text-violet-400 transition-colors" />
                                                </div>
                                                <span className="text-[11px] font-medium text-[var(--fg)] truncate">{item.label}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Workflow Canvas */}
                <div className="flex-1 relative">
                    <ReactFlow
                        nodes={nodes}
                        edges={edges}
                        onNodesChange={onNodesChange}
                        onEdgesChange={onEdgesChange}
                        onConnect={onConnect}
                        onNodeClick={onNodeClick}
                        onEdgeDoubleClick={onEdgeDoubleClick}
                        onEdgesDelete={() => toast.success('Connection removed')}
                        deleteKeyCode={['Backspace', 'Delete']}
                        nodeTypes={nodeTypes}
                        edgeTypes={deletableEdgeTypes}
                        fitView
                        minZoom={0.2}
                        maxZoom={1.5}
                        defaultViewport={{ x: 0, y: 0, zoom: 0.8 }}
                        snapToGrid={true}
                        snapGrid={[15, 15]}
                        className="bg-(--bg)"
                    >
                        <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="var(--border)" />
                        <Controls className="!rounded-xl !border-[var(--border)]" />
                        <MiniMap
                            className="!rounded-xl !border-[var(--border)] !bg-[var(--card)]"
                            nodeColor="#8b5cf6"
                            maskColor="rgba(0,0,0,0.1)"
                        />
                    </ReactFlow>
                </div>

                {/* Node Settings Panel */}
                {selectedNode && (
                    <div className="w-72 border-l border-[var(--border)] bg-[var(--card)] flex flex-col animate-in slide-in-from-right duration-300 shadow-xl">
                        {/* Panel Header */}
                        <div className="flex items-center justify-between px-3 py-2.5 border-b border-[var(--border)] bg-[var(--muted)]/30">
                            <div className="flex items-center gap-2">
                                <div className={cn("p-1.5 rounded-lg", (nodeColors[(selectedNode.data as NodeData).type] || nodeColors.input).bg)}>
                                    {(() => {
                                        const Icon = nodeIcons[(selectedNode.data as NodeData).type] || Settings2;
                                        return <Icon className={cn("w-3.5 h-3.5", (nodeColors[(selectedNode.data as NodeData).type] || nodeColors.input).icon)} />;
                                    })()}
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-xs font-bold text-[var(--fg)] leading-none truncate">Settings</h3>
                                    <p className="text-[8px] text-(--muted-fg) uppercase font-semibold tracking-wider mt-0.5 truncate">
                                        {(selectedNode.data as NodeData).type.replace('_', ' ')}
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-center gap-1">
                                <button
                                    title="Delete Node"
                                    onClick={() => {
                                        setNodes((nds) => nds.filter((n) => n.id !== selectedNode.id));
                                        setEdges((eds) =>
                                            eds.filter(
                                                (e) =>
                                                    e.source !== selectedNode.id && e.target !== selectedNode.id,
                                            ),
                                        );
                                        setSelectedNodeId(null);
                                        toast.success('Node deleted');
                                    }}
                                    className="p-1 rounded-md text-rose-500 hover:bg-rose-500/10 transition-colors"
                                >
                                    <Trash2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                    onClick={() => setSelectedNodeId(null)}
                                    className="p-1 rounded-md text-(--muted-fg) hover:bg-[var(--muted)] transition-colors"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto p-3 space-y-4 custom-scrollbar">
                            {/* Base Settings */}
                            <div className="space-y-1">
                                <label className="text-[9px] font-bold text-(--muted-fg) uppercase tracking-tight ml-0.5 opacity-70">Label</label>
                                <input
                                    type="text"
                                    value={(selectedNode.data as NodeData).label}
                                    onChange={(e) => updateNode({ label: e.target.value })}
                                    className="w-full bg-[var(--muted)] border border-[var(--border)] rounded-md px-2.5 py-1.5 text-[11px] text-[var(--fg)] outline-none focus:ring-1 focus:ring-primary-500 font-medium"
                                />
                            </div>

                            {/* Specialized Settings dispatcher */}
                            <div className="pt-3 border-t border-[var(--border)]">
                                {(() => {
                                    const nodeData = selectedNode.data as NodeData;
                                    const integId = nodeData?.config?.integrationId;

                                    // Trigger nodes
                                    if (nodeData.type === 'trigger') {
                                        if (integId === 'form_trigger') return <FormTriggerConfig node={selectedNode} updateNode={updateNode} workflowId={workflowId as string} />;
                                        return <TriggerConfiguration node={selectedNode} updateNode={updateNode} workflowId={workflowId} />;
                                    }

                                    // AI Agent (multi-panel with tools/RAG)
                                    if (nodeData.type === 'ai_action' && selectedNode.type === 'ai_agent') return (
                                        <AIAgentConfig node={selectedNode} updateNode={updateNode} />
                                    );

                                    // All standard AI nodes (Google Gemini, OpenAI, Groq, OpenRouter)
                                    if (nodeData.type === 'ai_action') return (
                                        <AIConfig node={selectedNode} updateNode={updateNode} />
                                    );

                                    // Component Support Nodes
                                    if (nodeData.type === 'chat_model') return <AIConfig node={selectedNode} updateNode={updateNode} />;
                                    if (nodeData.type === 'memory') return <MemoryConfig node={selectedNode} updateNode={updateNode} />;
                                    if (nodeData.type === 'tool') return <ToolConfig node={selectedNode} updateNode={updateNode} />;

                                    // IF/ELSE
                                    if (integId === 'if_else') return (
                                        <IfElseConfig node={selectedNode} updateNode={updateNode} />
                                    );

                                    // Filter
                                    if (integId === 'filter') return (
                                        <FilterConfig node={selectedNode} updateNode={updateNode} />
                                    );

                                    // Parallel
                                    if (integId === 'parallel') return (
                                        <ParallelConfig node={selectedNode} updateNode={updateNode} />
                                    );

                                    // Condition Group
                                    if (integId === 'condition_group') return (
                                        <ConditionGroupConfig node={selectedNode} updateNode={updateNode} />
                                    );

                                    // Retry
                                    if (integId === 'retry') return (
                                        <RetryConfig node={selectedNode} updateNode={updateNode} />
                                    );

                                    // Loop
                                    if (integId === 'loop') return (
                                        <LoopConfig node={selectedNode} updateNode={updateNode} />
                                    );

                                    // Switch
                                    if (integId === 'switch' || (selectedNode.type as string) === 'switch') return (
                                        <SwitchConfig node={selectedNode} updateNode={updateNode} />
                                    );

                                    // Communication nodes
                                    if (nodeData.type === 'social_action') {
                                        if (integId === 'slack') return <SlackConfig node={selectedNode} updateNode={updateNode} />;
                                        if (integId === 'telegram') return <TelegramConfig node={selectedNode} updateNode={updateNode} />;
                                        if (integId === 'discord') return <DiscordConfig node={selectedNode} updateNode={updateNode} />;
                                        return <APIConfig node={selectedNode} updateNode={updateNode} />;
                                    }

                                    // Google nodes
                                    const googleIntegration = getIntegration('google');
                                    if (integId === 'google_calendar') return (
                                        <GoogleCalendarConfig node={selectedNode} updateNode={updateNode} googleIntegration={googleIntegration} onConnect={() => connectGoogle('calendar')} onDisconnect={() => disconnectIntegration('google')} />
                                    );
                                    if (integId === 'google_gmail') return (
                                        <GoogleGmailConfig node={selectedNode} updateNode={updateNode} googleIntegration={googleIntegration} onConnect={() => connectGoogle('gmail')} onDisconnect={() => disconnectIntegration('google')} />
                                    );
                                    if (integId === 'google_sheets') return (
                                        <SheetsConfig
                                            node={selectedNode}
                                            updateNode={updateNode}
                                            googleIntegration={googleIntegration}
                                            onConnectGoogle={() => connectGoogle('all')}
                                            onDisconnect={() => disconnectIntegration('google')}
                                            getAccessToken={getAccessToken}
                                        />
                                    );
                                    if (integId === 'google_docs') return (
                                        <DocsConfig
                                            node={selectedNode}
                                            updateNode={updateNode}
                                            googleIntegration={googleIntegration}
                                            onConnectGoogle={() => connectGoogle('all')}
                                            onDisconnect={() => disconnectIntegration('google')}
                                            getAccessToken={getAccessToken}
                                        />
                                    );

                                    // Notion
                                    if (integId === 'notion') return <NotionConfig node={selectedNode} updateNode={updateNode} />;

                                    // Code
                                    if (integId === 'code') return <CodeConfig node={selectedNode} updateNode={updateNode} />;

                                    // Set Variable
                                    if (integId === 'set_variable') return <SetVariableConfig node={selectedNode} updateNode={updateNode} />;

                                    // Delay
                                    if (integId === 'delay') return <DelayConfig node={selectedNode} updateNode={updateNode} />;

                                    // Data & Scraping
                                    if (integId === 'data_scraping') {
                                        if (nodeData?.config?.actionId === 'json_search') return <JSONSearchConfig node={selectedNode} updateNode={updateNode} />;
                                        if (nodeData?.config?.actionId === 'structurizer') return <StructurizerConfig node={selectedNode} updateNode={updateNode} />;
                                        return <DataScrapingConfig node={selectedNode} updateNode={updateNode} />;
                                    }

                                    // Free Public Intelligence Nodes
                                    if (integId === 'arxiv_radar') return <ArxivRadarConfig node={selectedNode} updateNode={updateNode} />;
                                    if (integId === 'security_audit') return <SecurityAuditConfig node={selectedNode} updateNode={updateNode} />;
                                    if (integId === 'market_pulse') return <MarketPulseConfig node={selectedNode} updateNode={updateNode} />;
                                    if (integId === 'geo_climate') return <GeoClimateConfig node={selectedNode} updateNode={updateNode} />;
                                    if (integId === 'seismic_monitor') return <SeismicMonitorConfig node={selectedNode} updateNode={updateNode} />;

                                    // CRM Capture
                                    if (integId === 'crm_capture') return <CRMCaptureConfig node={selectedNode} updateNode={updateNode} />;

                                    // HTTP Request
                                    if (nodeData.type === 'api_action') return (
                                        <APIConfig node={selectedNode} updateNode={updateNode} />
                                    );

                                    // Fallback — raw JSON
                                    return (
                                        <div className="space-y-1.5">
                                            <label className="text-[9px] font-bold text-(--muted-fg) uppercase tracking-tight ml-0.5">JSON Config</label>
                                            <textarea
                                                className="w-full bg-[var(--muted)] border border-[var(--border)] rounded-md px-2.5 py-1.5 text-[10px] font-mono text-[var(--fg)] h-32 outline-none focus:ring-1 focus:ring-violet-500 resize-none shadow-inner"
                                                value={JSON.stringify(nodeData.config || {}, null, 2)}
                                                onChange={e => { try { updateNode({ config: JSON.parse(e.target.value) }); } catch { } }}
                                            />
                                        </div>
                                    );
                                })()}
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Console / Logs Overlay */}
            {showConsole && (
                <div
                    style={{ height: consoleHeight }}
                    className="fixed bottom-0 left-0 right-0 bg-black/95 text-[var(--fg)] font-mono text-xs overflow-hidden border-t border-white/10 z-50 shadow-2xl animate-in slide-in-from-bottom duration-300 flex flex-col"
                >
                    {/* Resize Handle */}
                    <div
                        onMouseDown={startResizing}
                        className="absolute top-0 left-0 right-0 h-1 cursor-ns-resize hover:bg-primary-500/50 transition-colors z-[60]"
                    />

                    <div className="flex flex-col flex-1 p-4 overflow-hidden pt-3">
                        <div className="flex items-center justify-between mb-2 pb-2 border-b border-white/10 sticky top-0 bg-transparent shrink-0">

                            <div className="flex items-center gap-6">
                                <span className="font-bold flex items-center gap-2 text-green-400">
                                    <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                                    CONSOLE
                                </span>
                                <div className="flex gap-4">
                                    <button
                                        onClick={() => setActiveConsoleTab('logs')}
                                        className={cn("pb-2 border-b-2 transition-colors", activeConsoleTab === 'logs' ? "border-primary-500 text-primary-500" : "border-transparent text-white/40 hover:text-white/60")}
                                    >
                                        Live Logs
                                    </button>
                                    <button
                                        onClick={() => setActiveConsoleTab('history')}
                                        className={cn("pb-2 border-b-2 transition-colors", activeConsoleTab === 'history' ? "border-primary-500 text-primary-500" : "border-transparent text-white/40 hover:text-white/60")}
                                    >
                                        Execution History {cloudRunHistory.length > 0 && `(${cloudRunHistory.length})`}
                                    </button>
                                </div>
                                {activeConsoleTab === 'history' && cloudRunHistory.length > 0 && (
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={async () => {
                                            if (!workflowId) return;
                                            if (!confirm('Clear all run history for this workflow?')) return;

                                            const { error } = await supabase
                                                .from('workflow_runs')
                                                .delete()
                                                .eq('workflow_id', workflowId);

                                            if (error) {
                                                toast.error('Failed to clear history');
                                            } else {
                                                setCloudRunHistory([]);
                                                toast.success('History cleared');
                                            }
                                        }}
                                        className="h-7 px-2 text-[10px] text-rose-500 hover:text-rose-400 hover:bg-rose-500/10 gap-1.5 ml-4"
                                    >
                                        <Trash2 className="w-3 h-3" />
                                        Clear History
                                    </Button>
                                )}
                            </div>
                            <button onClick={() => setShowConsole(false)} className="text-white/50 hover:text-white">
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <div className="flex-1 overflow-y-auto space-y-3 custom-scrollbar pr-2 pt-2">
                            {activeConsoleTab === 'logs' ? (
                                <>
                                    {executionLogs.length === 0 && (
                                        <div className="flex flex-col items-center justify-center h-full opacity-30 text-white">
                                            <Terminal className="w-8 h-8 mb-2" />
                                            <p>No local logs yet. Click &apos;Run&apos; to test.</p>
                                        </div>
                                    )}
                                    {(() => {
                                        // Extract clean Final Output (AI text + captured route title + generated Docs/Sheets URLs)
                                        const successLogs = executionLogs.filter(l => l.status === 'success' && l.output != null);
                                        let finalText = '';
                                        let finalTitle = '';
                                        let finalBadge = '';
                                        const finalUrls: Array<{ label: string; url: string }> = [];

                                        for (let idx = successLogs.length - 1; idx >= 0; idx--) {
                                            const out = successLogs[idx].output as any;
                                            if (typeof out?.url === 'string' && out.url.startsWith('http')) {
                                                const label = out.url.includes('/spreadsheets/')
                                                    ? 'Open Google Sheet (Excel)'
                                                    : out.url.includes('/document/')
                                                        ? 'Open Google Doc'
                                                        : 'Open Link';
                                                if (!finalUrls.some(u => u.url === out.url)) {
                                                    finalUrls.unshift({ label, url: out.url });
                                                }
                                            }
                                            if (out?.__crm_capture) {
                                                if (!finalTitle && out.title) finalTitle = String(out.title);
                                                if (!finalBadge && out.result_type) finalBadge = String(out.result_type).replace(/_/g, ' ').toUpperCase();
                                                if (!finalText && out.data && typeof out.data === 'object') {
                                                    if (typeof out.data.text === 'string') finalText = out.data.text;
                                                    else {
                                                        const nestedWithText = Object.values(out.data).find((v: any) => v && typeof v === 'object' && typeof v.text === 'string') as any;
                                                        if (nestedWithText?.text) finalText = nestedWithText.text;
                                                    }
                                                }
                                            }
                                            if (Array.isArray(out?.assignments) && typeof out?.text === 'string' && out.text.trim()) {
                                                finalText = out.text;
                                            }
                                            if (!finalText && typeof out?.result?.text === 'string' && out.result.text.trim()) {
                                                finalText = out.result.text;
                                            }
                                            if (!finalText && !(out?._redactFromPersistedLogs && out?.type === 'file_reader') && typeof out?.text === 'string' && out.text.trim()) {
                                                finalText = out.text;
                                            }
                                        }

                                        if (!finalText && !finalTitle && finalUrls.length === 0) return null;

                                        return (
                                            <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-4 space-y-2.5 shadow-lg">
                                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                                    <div className="flex items-center gap-2">
                                                        <Sparkles className="w-4 h-4 text-emerald-400" />
                                                        <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                                                            Final Output
                                                        </span>
                                                        {finalBadge && (
                                                            <span className="px-2 py-0.5 rounded-full text-[9px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                                                                {finalBadge}
                                                            </span>
                                                        )}
                                                    </div>
                                                    {finalText && (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                navigator.clipboard.writeText(finalText);
                                                                toast.success('Final output copied!');
                                                            }}
                                                            className="px-2.5 py-1 rounded-md bg-emerald-600/80 hover:bg-emerald-500 text-white text-[10px] font-bold transition-colors cursor-pointer"
                                                        >
                                                            Copy Result
                                                        </button>
                                                    )}
                                                </div>
                                                {finalUrls.length > 0 && (
                                                    <div className="flex flex-wrap gap-2">
                                                        {finalUrls.map((u, idx) => (
                                                            <a
                                                                key={idx}
                                                                href={u.url}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold transition-colors"
                                                            >
                                                                {u.label} ↗
                                                            </a>
                                                        ))}
                                                    </div>
                                                )}
                                                {finalTitle && (
                                                    <div className="text-xs font-bold text-white/90 bg-black/30 px-3 py-1.5 rounded-lg border border-white/10">
                                                        {finalTitle}
                                                    </div>
                                                )}
                                                {finalText && (
                                                    <div className="text-xs font-sans leading-relaxed text-white/90 whitespace-pre-wrap bg-black/40 p-3.5 rounded-lg border border-white/10 max-h-72 overflow-y-auto custom-scrollbar">
                                                        {finalText}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })()}

                                    {executionLogs.length > 0 && (
                                        <div className="space-y-1.5 pt-1">
                                            <p className="text-[10px] font-bold uppercase tracking-wider text-white/40 px-1">
                                                Step-by-Step Execution ({executionLogs.length} nodes)
                                            </p>
                                            {executionLogs.map((log, i) => {
                                                const matchedNode = nodes.find(n => n.id === log.nodeId);
                                                const nodeLabel = (matchedNode?.data as NodeData)?.label || log.nodeId;
                                                const out = log.output as any;
                                                let quickSummary = '';
                                                if (log.status === 'success' && out && typeof out === 'object') {
                                                    if (out.storyCount !== undefined) quickSummary = `${out.storyCount} HN stories · ${out.totalPoints} pts (${out.buzzLevel})`;
                                                    else if (out.totalResults !== undefined) quickSummary = `${out.totalResults} ArXiv papers found`;
                                                    else if (out.vulnerabilityCount !== undefined) quickSummary = `${out.vulnerabilityCount} CVEs (${out.riskLevel}) · GitHub ★ ${Number(out.githubStars || 0).toLocaleString()}`;
                                                    else if (out.extractionFailed !== undefined) quickSummary = out.hasText ? `Extracted ${out.charCount} chars (${out.fileName})` : `Unreadable/empty file (${out.errorReason || 'no text'})`;
                                                    else if (out.score !== undefined) quickSummary = `Candidate Score: ${out.score}/100 (${out.years_experience ?? 0} yrs)`;
                                                    else if (out.ok && out.result?.text) quickSummary = `Telegram reply prepared`;
                                                    else if (out.usAqi !== undefined) quickSummary = `${out.city}: ${out.tempC}°C · US AQI ${out.usAqi} (${out.aqiCategory})`;
                                                    else if (out.quakeCount !== undefined) quickSummary = `${out.quakeCount} quakes · Max M${out.maxMagnitude} (${out.seismicRisk})`;
                                                    else if (out.result?.hazardScore !== undefined) quickSummary = `Hazard Score: ${out.result.hazardScore}/100 (${out.result.riskTier})`;
                                                    else if (out.branch !== undefined) quickSummary = `Condition evaluated → ${String(out.branch).toUpperCase()}`;
                                                    else if (out.__crm_capture) quickSummary = `Captured: ${out.title}`;
                                                    else if (typeof out.text === 'string') quickSummary = `${out.text.slice(0, 90).replace(/\s+/g, ' ')}...`;
                                                }

                                                return (
                                                    <div key={i} className={cn(
                                                        "flex flex-col gap-1 border-l-2 pl-3 py-2 rounded-r-lg transition-colors",
                                                        log.status === 'running' ? "border-primary-500 bg-primary-500/5" :
                                                            log.status === 'error' ? "border-red-500 bg-red-500/5" : "border-emerald-500/60 bg-white/[0.03]"
                                                    )}>
                                                        <div className="flex items-center justify-between gap-3 flex-wrap">
                                                            <div className="flex items-center gap-3 min-w-0">
                                                                <span className="text-white/40 text-[10px] font-mono shrink-0">{log.timestamp}</span>
                                                                <span className={cn(
                                                                    "font-bold uppercase text-[9px] px-1.5 py-0.5 rounded shrink-0",
                                                                    log.status === 'running' ? "bg-primary-500/20 text-primary-400" :
                                                                        log.status === 'error' ? "bg-red-500/20 text-red-400" : "bg-emerald-500/20 text-emerald-400"
                                                                )}>
                                                                    {log.status}
                                                                </span>
                                                                <span className="text-white font-semibold text-xs truncate">
                                                                    {nodeLabel}
                                                                </span>
                                                            </div>
                                                            {quickSummary && (
                                                                <span className="text-[10px] text-emerald-300/80 font-sans truncate max-w-md">
                                                                    {quickSummary}
                                                                </span>
                                                            )}
                                                        </div>
                                                        {log.status === 'error' && (
                                                            <p className="text-red-400 bg-red-950/20 p-2 rounded border border-red-500/20 break-words text-[11px] mt-1">
                                                                {log.error || 'Unknown error occurred'}
                                                            </p>
                                                        )}
                                                        {log.output != null && (
                                                            <details className="mt-1">
                                                                <summary className="text-[10px] text-white/45 hover:text-white/80 cursor-pointer select-none">
                                                                    View Raw JSON Output
                                                                </summary>
                                                                <pre className="mt-1.5 bg-[var(--muted)] p-2 rounded text-[10px] text-(--muted-fg) border border-[var(--border)] overflow-x-auto max-h-52">
                                                                    {JSON.stringify(log.output, null, 2)}
                                                                </pre>
                                                            </details>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </>
                            ) : (
                                <div className="space-y-3">
                                    {cloudRunHistory.length === 0 && (
                                        <div className="flex flex-col items-center justify-center h-full opacity-30 text-white min-h-[140px]">
                                            <Activity className="w-8 h-8 mb-2" />
                                            <p>No remote executions detected for this workflow.</p>
                                        </div>
                                    )}
                                    {cloudRunHistory.map((run: CloudRun) => {
                                        let logs: ExecutionLog[] = [];
                                        try { logs = typeof run.logs === 'string' ? JSON.parse(run.logs) : (run.logs as ExecutionLog[] || []); } catch { }

                                        const getStatusColor = (s: string) => {
                                            if (s === 'success') return 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30';
                                            if (s === 'failed') return 'bg-rose-500/10 text-rose-500 border-rose-500/30';
                                            return 'bg-blue-500/10 text-blue-500 border-blue-500/30';
                                        };

                                        return (
                                            <div key={run.id} className="bg-[var(--card)] border border-[var(--border)] rounded-xl overflow-hidden hover:border-violet-500/30 transition-all shadow-sm">
                                                <div className="p-4 flex items-center justify-between border-b border-[var(--border)] bg-gray-500/5">
                                                    <div className="flex items-center gap-3">
                                                        <Badge className={cn("px-2 py-0.5 rounded-full text-[10px] font-bold uppercase", getStatusColor(run.status))}>
                                                            {run.status === 'running' && <Activity className="w-2.5 h-2.5 mr-1.5 animate-pulse" />}
                                                            {run.status}
                                                        </Badge>
                                                        <span className="text-xs font-mono text-(--muted-fg)">{new Date(run.created_at || run.started_at as string).toLocaleString()}</span>
                                                    </div>
                                                    <div className="text-[10px] font-mono text-(--muted-fg) opacity-50 uppercase tracking-tighter">ID: {run.id.slice(-8)}</div>
                                                </div>

                                                {run.error && (
                                                    <div className="p-3 bg-rose-500/10 border-b border-[var(--border)] text-rose-500 text-[10px] font-mono flex items-start gap-2">
                                                        <X className="w-3 h-3 mt-0.5 shrink-0" />
                                                        <div className="flex-1 font-bold">{run.error}</div>
                                                    </div>
                                                )}

                                                <div className="p-4 space-y-3">
                                                    {logs.length > 0 ? (
                                                        <div className="space-y-1.5">
                                                            <p className="text-[10px] font-bold text-(--muted-fg) uppercase tracking-wider mb-2">Execution Steps</p>
                                                            {logs.map((log: ExecutionLog, i: number) => (
                                                                <div key={i} className="flex items-center gap-3 text-xs border-l-2 border-violet-500/10 pl-3 py-0.5">
                                                                    <div className={cn(
                                                                        "w-1.5 h-1.5 rounded-full",
                                                                        log.status === 'success' ? 'bg-emerald-500' : (log.status === 'failed' ? 'bg-rose-500' : 'bg-blue-500 animate-pulse')
                                                                    )} />
                                                                    <span className="font-semibold text-(--fg) min-w-[120px]">
                                                                        {(nodes.find(n => n.id === log.nodeId)?.data as NodeData)?.label || 'Node'}
                                                                    </span>
                                                                    <span className="text-[10px] text-(--muted-fg) italic">{log.status}</span>
                                                                    {log.output != null && (
                                                                        <span className="text-[9px] text-violet-400 opacity-70 ml-auto font-mono">
                                                                            Output: {typeof log.output === 'object' ? 'JSON' : String(log.output).slice(0, 20)}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <div className="flex items-center justify-center p-8 bg-[var(--muted)]/30 rounded-lg border border-dashed border-[var(--border)]">
                                                            <div className="text-center">
                                                                <Activity className="w-5 h-5 text-(--muted-fg) mx-auto mb-2 animate-pulse opacity-50" />
                                                                <p className="text-[10px] font-medium text-(--muted-fg)">Waiting for background session logs...</p>
                                                            </div>
                                                        </div>
                                                    )}

                                                    {run.output != null && (
                                                        <div className="mt-4 pt-4 border-t border-[var(--border)]">
                                                            <p className="text-[10px] font-bold text-(--muted-fg) uppercase tracking-wider mb-2">Final Output</p>
                                                            <pre className="text-[10px] bg-[var(--muted)] p-3 rounded-lg overflow-x-auto font-mono text-violet-400 border border-[var(--border)]">
                                                                {JSON.stringify(run.output, null, 2)}
                                                            </pre>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            <PublishingPanel
                isOpen={isPublishingPanelOpen}
                onClose={() => setIsPublishingPanelOpen(false)}
                workflowName={workflowName}
                workflowId={workflowId}
                onSaveFirst={async () => {
                    // Auto-save the workflow and return the ID
                    try {
                        const { data: { user } } = await supabase.auth.getUser();
                        if (!user) throw new Error('Not authenticated');

                        let currentWfId = workflowId;
                        if (!currentWfId) {
                            const { data: wf, error: wfErr } = await supabase
                                .from('workflows')
                                .insert({ user_id: user.id, name: workflowName, status: 'draft' })
                                .select()
                                .single();
                            if (wfErr) throw wfErr;
                            currentWfId = wf.id;
                        } else {
                            await supabase.from('workflows').update({ name: workflowName }).eq('id', currentWfId);
                        }

                        // Sync nodes
                        await supabase.from('workflow_nodes').delete().eq('workflow_id', currentWfId);
                        const nodesToInsert = nodes.map(n => {
                            const nodeData = n.data as NodeData;
                            const realType = nodeData.type;
                            const rfType = n.type;
                            const config = { ...(nodeData.config || {}) };
                            const data = { ...(config.data as any || {}) };

                            // Bake edge connections into config.data (important for AI Agents in Sandbox)
                            const isAiNode = rfType === 'ai_agent' || rfType === 'agent' || realType === 'ai_agent' || realType === 'ai_action';
                            if (isAiNode) {
                                // Tools
                                const connectedTools = edges
                                    .filter(e => e.target === n.id && (e.targetHandle === 'tools' || e.targetHandle === 'tool'))
                                    .map(e => e.source);
                                if (connectedTools.length > 0) {
                                    const existingTools = Array.isArray(data.tools) ? data.tools : [];
                                    data.tools = Array.from(new Set([...existingTools, ...connectedTools]));
                                }

                                // Knowledge Bases
                                const connectedKbs = edges
                                    .filter(e => e.target === n.id && (e.targetHandle === 'knowledge' || e.targetHandle === 'kb'))
                                    .map(e => e.source);
                                if (connectedKbs.length > 0) {
                                    // AIAgentConfig uses a single string for knowledgeBase URL, 
                                    // but we can store the IDs in a separate field or just take the first one.
                                    data.knowledgeBases = Array.from(new Set([...(data.knowledgeBases || []), ...connectedKbs]));
                                    if (connectedKbs[0] && !data.knowledgeBase) {
                                        data.knowledgeBase = connectedKbs[0]; // Primary KB reference
                                    }
                                }
                            }

                            return {
                                id: n.id,
                                workflow_id: currentWfId,
                                type: 'input',
                                label: (n.data as any).label,
                                position_x: n.position.x,
                                position_y: n.position.y,
                                config: { ...config, data, originalType: realType, rfType }
                            };
                        });
                        await supabase.from('workflow_nodes').insert(nodesToInsert);

                        // Sync edges
                        await supabase.from('workflow_edges').delete().eq('workflow_id', currentWfId);
                        const edgesToInsert = edges.map(e => {
                            const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(e.id);
                            return {
                                id: isUUID ? e.id : crypto.randomUUID(),
                                workflow_id: currentWfId,
                                source_node_id: e.source,
                                target_node_id: e.target,
                                label: JSON.stringify({
                                    __is_handle_data: true,
                                    sourceHandle: e.sourceHandle || null,
                                    targetHandle: e.targetHandle || null,
                                    label: typeof e.label === 'string' ? e.label : null
                                })
                            };
                        });
                        await supabase.from('workflow_edges').insert(edgesToInsert);

                        // Update local state
                        if (!workflowId) {
                            setWorkflowId(currentWfId);
                            router.replace(`/builder?id=${currentWfId}`);
                        }

                        return currentWfId;
                    } catch (err) {
                        console.error('Auto-save for publish failed:', err);
                        return null;
                    }
                }}
                onPublish={(details) => {
                    console.log('Published to marketplace:', details);
                }}
            />
        </div>
    );
}
