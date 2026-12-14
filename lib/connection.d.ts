/**
 * Lazy MCP connections.
 *
 * Every server in this plugin is contacted through this module, and none of them
 * is contacted until something asks for a tool. A connection is created on first
 * use, kept while it is being used, and reaped once it has been idle past its
 * window — so a session that never touches a server never pays for its process.
 *
 * Three properties matter and are enforced here rather than hoped for:
 *
 * - **No startup I/O.** The constructor starts one timer and nothing else.
 * - **One process per server.** Concurrent first calls share a single in-flight
 *   connection promise instead of racing to spawn two children.
 * - **Never reap work in progress.** The idle check requires zero in-flight
 *   calls and a live connection, so a long call cannot be killed underneath
 *   itself.
 *
 * @module dsh-mcp-lazy/connection
 */
import type { GatewayConnection, LiveToolCatalog } from './registry.js';
import type { ProjectedBlock, ServerEntry, ToolCallResult, ToolMetadata } from './types.js';
/** How often idle connections are checked, in milliseconds. */
export declare const IDLE_SWEEP_INTERVAL_MS = 30000;
/**
 * The version this plugin advertises to every MCP server it spawns.
 *
 * Read from `package.json` rather than written here. The literal it replaced
 * had already fallen two releases behind, and every server the gateway spoke
 * to was told the wrong version — a number nothing in the suite could notice,
 * because there was nothing to compare it against.
 */
export declare const CLIENT_VERSION: string;
/** Most characters of a child's stderr kept for a failure diagnostic. */
export declare const MAX_STDERR_CHARS: number;
/** How many of the child's last stderr lines get quoted in an error. */
export declare const MAX_STDERR_LINES = 3;
/**
 * A bounded rolling tail of a child process's stderr.
 *
 * Bounded because a server may log without limit and what is wanted is a
 * diagnostic, not a transcript: the last few lines of a crash explain it, and
 * the first megabytes do not.
 */
export declare class StderrTail {
    #private;
    /**
     * Append a chunk, keeping only the most recent {@link MAX_STDERR_CHARS}.
     *
     * @param chunk - Bytes or text from the child's stderr.
     */
    push(chunk: Buffer | string): void;
    /** The last few non-empty lines, joined for an error message. */
    get summary(): string;
}
/** Options for the lazy connection layer. */
export interface LazyConnectionOptions {
    /** Current epoch milliseconds; injectable for tests. */
    now?: () => number;
    /** Idle sweep interval in milliseconds. */
    sweepIntervalMs?: number;
    /** Whether to schedule the idle sweep at all (tests may drive it manually). */
    startSweeper?: boolean;
}
/**
 * Project one raw MCP content block.
 *
 * Images and audio are reported as metadata rather than inlined: this plugin's
 * tool output is text, and silently dropping a payload would be worse than
 * saying what arrived and how big it was. Durable image forwarding is a known v1
 * limitation (`docs/design.md` §7).
 *
 * @param block - One raw content block from the server.
 * @returns The projected block.
 */
export declare function projectBlock(block: unknown): ProjectedBlock;
/**
 * Project one raw MCP tool result.
 *
 * @param raw - The loosely-typed result record.
 * @returns The projected result.
 */
export declare function projectToolResult(raw: Record<string, unknown>): ToolCallResult;
/**
 * Normalize one advertised tool entry into {@link ToolMetadata}.
 *
 * A tool without a usable `name` is dropped rather than named `undefined`; the
 * server may also advertise a name the function-name contract cannot carry, in
 * which case the raw name is kept here and normalized later by the naming
 * module.
 *
 * @param raw - One entry from `tools/list`.
 * @param serverName - Owning server, for the qualified name.
 * @param qualify - Naming function, injected to keep this module dependency-free.
 * @returns The tool metadata, or `undefined` when the entry is unusable.
 */
export declare function normalizeTool(raw: unknown, serverName: string, qualify: (serverName: string, originalName: string) => string): ToolMetadata | undefined;
/**
 * The lazy connection layer.
 *
 * Implements the registry's {@link GatewayConnection} port: one live client per
 * server, created on demand and reaped when idle.
 */
export declare class LazyConnections implements GatewayConnection {
    #private;
    /**
     * @param idleWindowMs - Resolves a server's idle window in milliseconds.
     * @param options - Sweep interval and clock injection.
     */
    constructor(idleWindowMs?: (entry: ServerEntry) => number, options?: LazyConnectionOptions);
    /** Servers whose last operation failed, for status output. */
    get errors(): ReadonlyMap<string, string>;
    /**
     * Ensure a server is connected and return its catalog.
     *
     * Concurrent callers share one attempt: the in-flight promise is stored before
     * any awaiting happens, so a second call cannot start a second process.
     *
     * @param entry - The server entry.
     * @param signal - Caller cancellation.
     * @returns The live catalog.
     */
    connect(entry: ServerEntry, signal?: AbortSignal): Promise<LiveToolCatalog>;
    /**
     * Install the naming function used for fetched tools.
     *
     * @param qualify - The naming function.
     */
    setQualifier(qualify: (serverName: string, originalName: string) => string): void;
    /**
     * Observe live tool-list changes.
     *
     * A server that adds or removes tools mid-session must not leave the gateway
     * routing to a stale catalog. Re-fetching is driven by the server's own
     * `notifications/tools/list_changed`, so the cache stays truthful without
     * polling anything.
     *
     * @param listener - Called with the refreshed catalog.
     */
    onCatalogChanged(listener: (serverName: string, catalog: LiveToolCatalog) => void): void;
    /**
     * Call one tool on a connected server.
     *
     * @param entry - The server entry.
     * @param tool - The tool being called.
     * @param args - Arguments exactly as the caller supplied them.
     * @param signal - Caller cancellation.
     * @returns The projected result.
     */
    invokeTool(entry: ServerEntry, tool: ToolMetadata, args: Record<string, unknown>, signal?: AbortSignal): Promise<ToolCallResult>;
    /**
     * Close one server's connection.
     *
     * @param serverName - The server to disconnect.
     */
    disconnect(serverName: string): Promise<void>;
    /**
     * Whether a server currently holds a live connection.
     *
     * @param serverName - The server name.
     * @returns Whether a client exists for it.
     */
    isConnected(serverName: string): boolean;
    /**
     * Reap every connection that has been idle past its window.
     *
     * Exposed separately from the timer so tests can drive it deterministically
     * instead of waiting on wall-clock time.
     *
     * @returns The names of the servers that were reaped.
     */
    sweepIdle(): Promise<string[]>;
    /** Close every connection and stop the sweep timer. */
    dispose(): Promise<void>;
}
//# sourceMappingURL=connection.d.ts.map