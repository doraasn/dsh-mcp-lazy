/**
 * The gateway registry: one view over every configured server's tools,
 * regardless of whether that server is connected, disconnected, or disabled.
 *
 * The registry answers `search`, `describe`, and `status` from the metadata
 * cache alone — no connection, no child process. Only `invoke`, `connect`, and
 * `instructions` reach the live {@link GatewayConnection}, and the registry
 * caches whatever a live fetch returns so the next `search` stays offline.
 *
 * @module dsh-mcp-lazy/registry
 */
import type { Config, ToolCallResult, ServerCacheEntry, ServerEntry, ServerLifecycle, ServerStatus, ToolMetadata } from './types.js';
/**
 * How long a server that failed to start is left alone, in milliseconds.
 *
 * Without a window, one broken server is re-spawned and re-timed-out on every
 * call that mentions one of its tools — the cost lands on every request, and
 * the same failure is rediscovered each time.
 */
export declare const FAILURE_BACKOFF_MS = 60000;
/** What a live synchronous fetch from one connected server returns. */
export interface LiveToolCatalog {
    tools: ToolMetadata[];
    instructions?: string;
}
/**
 * The live half of the gateway, implemented by the connection layer.
 *
 * The registry depends on this narrow interface rather than on transports: it
 * needs "give me this server's catalog" and "call this tool", and nothing about
 * how either is achieved.
 */
export interface GatewayConnection {
    /** Ensure one server is connected, fetching its catalog. */
    connect: (entry: ServerEntry, signal?: AbortSignal) => Promise<LiveToolCatalog>;
    /** Call one tool on an already-connected server. */
    invokeTool: (entry: ServerEntry, tool: ToolMetadata, args: Record<string, unknown>, signal?: AbortSignal) => Promise<ToolCallResult>;
    /** Close one server's connection, if any. */
    disconnect: (serverName: string) => Promise<void>;
    /** Whether a server currently holds a live connection. */
    isConnected: (serverName: string) => boolean;
    /** Close every connection. */
    dispose: () => Promise<void>;
    /**
     * Last failure the connection layer saw per server, when it keeps one.
     *
     * Optional for the same reason as {@link GatewayConnection.onCatalogChanged}:
     * a minimal layer may not track failures. The registry reports its own errors
     * first and falls back to this, so a failure that never passed through a
     * connect attempt — a tool-list refresh whose listener threw, say — still
     * reaches `status` instead of dying in a private map nothing reads.
     */
    errors?: ReadonlyMap<string, string>;
    /**
     * Observe a server's live tool-list changes.
     *
     * Optional so a minimal embedded layer can omit it; the registry asks for it
     * through {@link McpGatewayRegistry.bindLiveCatalogRefresh} and degrades to
     * "the catalog only changes when something connects".
     */
    onCatalogChanged?: (listener: (serverName: string, catalog: LiveToolCatalog) => void) => void;
}
/** How one tool's live call failed, when that is useful to the model. */
export interface DeferredInvoke {
    /** Tool name as the caller wrote it. */
    requested: string;
    /** Arguments the caller passed. */
    args: Record<string, unknown>;
}
/** One search result, already projected for output. */
export interface SearchMatch {
    server: string;
    tool: string;
    originalName: string;
    description: string;
    /** Compact `name (type)` parameter list, when requested and known. */
    parameters?: string;
    score: number;
}
/** The full outcome of one `search` call. */
export interface SearchOutcome {
    query: string;
    matches: SearchMatch[];
    total: number;
    offset: number;
    hasMore: boolean;
    nextOffset: number | null;
    /** Servers whose catalogs are known only from cache, so results may be stale. */
    cachedServers: string[];
    /** True when nothing matched anywhere and no cache exists to search. */
    coldCache: boolean;
    /**
     * Set when the search itself was rejected — currently only an unusable regular
     * expression. `matches` is empty by construction, and the message is written
     * to be shown to the model verbatim rather than reported as "no matches".
     */
    error?: string;
}
/** A resolved invocation target. */
export interface InvokeTarget {
    entry: ServerEntry;
    tool: ToolMetadata;
}
/** How resolving a tool name failed. */
export type InvokeResolution = {
    kind: 'ok';
    target: InvokeTarget;
} | {
    kind: 'ambiguous';
    candidates: string[];
} | {
    kind: 'unknown';
    suggestions: string[];
} | {
    kind: 'disabled';
    entry: ServerEntry;
};
/** Compact parameter summary derived from an advertised JSON schema. */
export declare function summarizeParameters(schema: unknown): string | undefined;
/** Resolved per-server settings after defaults are applied. */
interface ResolvedServer {
    entry: ServerEntry;
    lifecycle: ServerLifecycle;
    /** Idle window in milliseconds; `0` means "never reap". */
    idleTimeoutMs: number;
}
/**
 * Resolve the lifecycle and idle window for one entry.
 *
 * Every mode except `lazy` means "keep this process", so it defaults to no
 * reaping at all and only `lazy` inherits the global window. An explicit
 * `idleTimeout`, `0` included, always wins.
 *
 * `pi-mcp-adapter` reaches the same outcome by two routes: it zeroes the window
 * for `eager` and `lazy-keep-alive`, and its idle sweep skips any server in its
 * keep-alive set — which is exactly the `keep-alive` mode. This plugin has no
 * separate keep-alive set, so `keep-alive` is zeroed here instead. Folding it in
 * rather than adding a second mechanism keeps one rule in one place; the
 * observable behaviour matches pi either way.
 *
 * @param entry - The configured server entry.
 * @param globalIdleMinutes - The plugin-level idle window in minutes.
 * @returns The resolved settings.
 */
export declare function resolveServer(entry: ServerEntry, globalIdleMinutes: number): ResolvedServer;
/** The gateway registry. */
export declare class McpGatewayRegistry {
    #private;
    /**
     * @param config - Resolved plugin configuration.
     * @param connection - Live connection layer; omitted before M2, in which case
     *   only cache-backed operations work.
     */
    constructor(config: Config, connection?: GatewayConnection);
    /** Absolute path of the metadata cache, for status output and diagnostics. */
    get cachePath(): string;
    /** Replace the live connection layer (used once M2 wires it in). */
    setConnection(connection: GatewayConnection): void;
    /** Every configured server, in configuration order. */
    get servers(): readonly ServerEntry[];
    /**
     * Servers whose configuration asks to be connected during activation.
     *
     * `eager` and `keep-alive` mean "resident from the start", and `pi-mcp-adapter`
     * connects exactly this pair at init. The two differ only in whether the
     * lifecycle manager also health-checks them; both resolve to no idle reaping.
     *
     * The default mode is `lazy`, so a default configuration yields an empty list
     * and activation still spawns nothing — which is the point of the plugin. This
     * is empty-in-the-common-case on purpose, not by accident.
     *
     * Disabled servers are excluded: they are configured but must not be started.
     */
    residentServers(): ServerEntry[];
    /**
     * Search every known catalog.
     *
     * @param query - Query text, or a regular expression when `regex` is set.
     * @param options - Paging, schema inclusion, and regex mode.
     * @returns The ranked, paged outcome.
     */
    search(query: string, options?: {
        regex?: boolean;
        includeSchemas?: boolean;
        limit?: number;
        offset?: number;
    }): SearchOutcome;
    /**
     * Resolve a tool name to exactly one live target.
     *
     * Ambiguity is reported rather than guessed at: two servers may legitimately
     * both expose `search`, and picking one silently would be worse than asking.
     *
     * @param requested - Tool name as written by the caller.
     * @param serverName - Optional server hint.
     * @returns The resolution outcome.
     */
    resolveInvoke(requested: string, serverName?: string): InvokeResolution;
    /**
     * Describe one tool from the known catalogs.
     *
     * @param requested - Tool name as written by the caller.
     * @param serverName - Optional server hint.
     * @returns The resolution, whose target carries the full input schema.
     */
    describe(requested: string, serverName?: string): InvokeResolution;
    /**
     * Ensure a server's catalog is live, fetching it when the connection layer is
     * available and remembering the result.
     *
     * @param entry - The server entry to connect.
     * @param signal - Cancellation signal from the tool call.
     * @returns The live catalog.
     */
    ensureConnected(entry: ServerEntry, signal?: AbortSignal, options?: {
        force?: boolean;
    }): Promise<LiveToolCatalog>;
    /**
     * Call one tool, connecting its server first when necessary.
     *
     * @param target - The resolved server and tool.
     * @param args - Arguments exactly as the caller supplied them.
     * @param signal - Cancellation signal from the tool call.
     * @returns The live MCP result value.
     */
    invoke(target: InvokeTarget, args: Record<string, unknown>, signal?: AbortSignal): Promise<ToolCallResult>;
    /**
     * Find a tool by connecting servers whose catalogs are not yet known.
     *
     * This is what makes a cold start work. Nothing is known about a server until
     * something needs it, so the first call for a tool has to go looking: catalogs
     * already in hand are consulted first (they are free), then each remaining
     * server is connected in configuration order until the name resolves. A server
     * that cannot start is skipped with its error recorded rather than aborting the
     * search — one broken server must not make every other server unreachable, and
     * its diagnostic still surfaces in status.
     *
     * @param requested - Tool name as written by the caller.
     * @param serverName - Optional server hint, which restricts the search.
     * @param signal - Cancellation signal from the tool call.
     * @returns The resolution after discovery, plus what was tried.
     */
    discoverAndResolve(requested: string, serverName: string | undefined, signal?: AbortSignal): Promise<{
        resolution: InvokeResolution;
        attempted: string[];
        failures: string[];
    }>;
    /** The server's published instructions, from a live connection or the cache. */
    instructions(serverName: string): string | undefined;
    /**
     * The known tools for one server, in catalog order.
     *
     * @param serverName - The server name.
     * @returns Its tools, or an empty array when nothing is known yet.
     */
    toolsOf(serverName: string): ToolMetadata[];
    /** Whether a catalog is known for one server. */
    hasCatalog(serverName: string): boolean;
    /** Cache-backed entry for one server, when the hash still matches. */
    cachedEntry(serverName: string): ServerCacheEntry | undefined;
    /** Per-server status, read without touching the network. */
    status(): ServerStatus[];
    /**
     * Whether `directTools` would make this gateway register a server's tools itself.
     *
     * Asked while advising a user to bring a natively-served server here, so it reads
     * the setting that server would serve under rather than what is registered right
     * now: a disabled entry promotes nothing at the moment — {@link directToolSelections}
     * skips it — but clearing that flag is what the advice says to do, and then it
     * would. Computed from the configuration alone, not from the catalogs, so the
     * answer does not change after a first connect.
     *
     * `'search'` is deliberately not counted. It stages tools until a search matches
     * one, which is the deferred form of promotion rather than a blanket
     * registration, and those servers are reported separately by
     * {@link searchModeServers}.
     *
     * A server that is not configured here still answers from the plugin-level
     * default, because that is the setting an arrival would inherit.
     *
     * @param serverName - The namespace to ask about, configured here or not.
     * @returns True when promotion would apply to it in this gateway.
     */
    promotesNatively(serverName: string): boolean;
    /**
     * Tools that should be promoted out of the proxy into native tools.
     *
     * Native promotion is the one thing that can move the model-facing surface, so
     * it is opt-in per server and computed from configuration plus whatever the
     * catalogs currently say. `'search'` returns nothing here: those tools are
     * staged as inactive by {@link stageDirectTools} and only become real once a
     * search actually matches them.
     *
     * @returns One selection per server that asked for promotion.
     */
    directToolSelections(): {
        serverName: string;
        tools: ToolMetadata[];
        mode: 'all' | 'named';
    }[];
    /**
     * Servers configured for `directTools: 'search'`.
     *
     * Their tools stay in the cache and behind the proxy until a search matches
     * one, which is what keeps the request prefix untouched for a session that
     * never goes looking.
     *
     * @returns The server names in search mode.
     */
    searchModeServers(): string[];
    /**
     * Tools a search just matched, for activation in `'search'` mode.
     *
     * @param query - The query the model ran.
     * @param options - Regex mode, so activation matches what was displayed.
     * @returns The matched tools, with their owning entries.
     */
    matchesForActivation(query: string, options?: {
        regex?: boolean;
    }): {
        entry: ServerEntry;
        tool: ToolMetadata;
    }[];
    /**
     * Subscribe to live catalog refreshes.
     *
     * Ownership matters here: a gateway that is told to stay in sync but was never
     * wired to the signal would silently serve a stale catalog, so the registry
     * owns the subscription and the plugin entry only has to ask for it once.
     */
    bindLiveCatalogRefresh(onChange?: () => void): void;
    /**
     * Accept a catalog a live connection refreshed on its own.
     *
     * Wired to the connection layer's tool-list-changed signal: the server pushed
     * a new list, so the known catalog and the disk cache are both updated. The
     * proxy tool's own schema is untouched, which is what keeps the request prefix
     * stable across a refresh.
     *
     * @param serverName - The server that changed.
     * @param catalog - Its refreshed catalog.
     */
    recordRefreshedCatalog(serverName: string, catalog: LiveToolCatalog): void;
    /** Close every connection and release the live layer. */
    dispose(): Promise<void>;
}
export {};
//# sourceMappingURL=registry.d.ts.map