/**
 * Optional native-tool promotion.
 *
 * The gateway's default shape — one tool, forever — is what keeps the request
 * prefix stable. `directTools` exists for the cases where that generality costs
 * more than it saves: a handful of tools called constantly, where the extra hop
 * through the proxy is pure overhead.
 *
 * Promotion is deliberately *not* the default and deliberately not automatic:
 *
 * - `true` / `string[]` register the selected tools natively at first
 *   opportunity. The model-facing surface grows, and the request prefix changes.
 * - `'search'` registers nothing up front. Tools become native only once
 *   `mcp({ search })` has actually matched them, so a session that never searches
 *   never pays for the change.
 * - `freezeDirectTools` stops promotion after the first pass, which bounds the
 *   prefix churn to a single event even if the server keeps editing its catalog.
 *   It bounds only what the surface *gains*: a tool the server has withdrawn is
 *   unregistered whether or not freezing is on, because its definition still
 *   names the tool the server used to have.
 *
 * Every sync re-derives both directions from the current catalogs, so promotion
 * is a projection of "what configuration asks for and the servers still offer",
 * not a running log of everything ever promoted.
 *
 * @module dsh-mcp-lazy/direct-tools
 */
import { type ToolDefinition } from '@deepseek-ai/dsh-tools';
import type { OutputGuard } from './output-guard.js';
import { McpGatewayRegistry } from './registry.js';
import type { ServerEntry, ToolMetadata } from './types.js';
/** How many native tools have been registered, for status and callers. */
export interface DirectToolState {
    /** Qualified names currently registered natively. */
    registered: Set<string>;
    /** Qualified names staged by `'search'` mode but not yet matched. */
    staged: Set<string>;
    /** Set once promotion has stopped accepting new tools. */
    frozen: boolean;
}
/**
 * Convert an advertised parameter object into DSL properties.
 *
 * @param inputSchema - The server's advertised input schema.
 * @returns Property specs plus the names the server marked required.
 */
export declare function toParameterSpec(inputSchema: unknown): {
    properties: Record<string, unknown>;
    required: string[];
};
/**
 * Build the native definition for one promoted MCP tool.
 *
 * The parameters are the server's own advertised schema, passed through
 * verbatim: a promoted tool is a real tool, and paraphrasing its schema would
 * make it a worse one.
 *
 * @param registry - The gateway registry, for invoking.
 * @param entry - The owning server entry.
 * @param tool - The tool to promote.
 * @param outputGuard - Optional bound on the server-authored result.
 * @returns A registry-ready tool definition.
 */
export declare function createNativeTool(registry: McpGatewayRegistry, entry: ServerEntry, tool: ToolMetadata, outputGuard?: OutputGuard): ToolDefinition;
/**
 * Manage native promotion for one gateway.
 *
 * Registration happens through the supplied `register` callback so this module
 * never needs the tool runtime, which keeps it testable without a host.
 */
export declare class DirectToolRegistrar {
    #private;
    /**
     * @param registry - The gateway registry.
     * @param register - Registers one definition and returns its disposer.
     * @param freeze - Stop promoting after the first pass.
     * @param outputGuard - Optional bound applied to every promoted tool's result.
     */
    constructor(registry: McpGatewayRegistry, register: (definition: ToolDefinition) => () => void, freeze?: boolean, outputGuard?: OutputGuard);
    /** Current promotion state. */
    get state(): DirectToolState;
    /** Promotions that could not be registered, with their reasons. */
    get failures(): ReadonlyMap<string, string>;
    /**
     * Bring the native surface in line with what configuration asks for now.
     *
     * Called after any catalog change. In `'search'` mode this only *stages*
     * names: staging is bookkeeping, and the model sees nothing until a search
     * matches one.
     *
     * A tool the server has since dropped is *withdrawn* here, not merely left
     * alone. Promotion used to be add-only, which turned a removed or renamed tool
     * into a ghost: its definition is a closure over the old name, so every call
     * sent a name the server no longer has — an error the model keeps paying for,
     * still occupying the model-facing surface.
     *
     * Freeze does not exempt a withdrawal. It bounds the surface *growing* again,
     * and a registration the server has withdrawn is not growth; keeping it would
     * trade a working surface for a stable-but-broken one. A name withdrawn this
     * way is still refused if it later comes back, because freeze is about
     * additions.
     *
     * @returns The qualified names registered by this call.
     */
    sync(): string[];
    /**
     * Activate the staged tools a search just matched.
     *
     * @param query - The query the model ran.
     * @param options - Regex mode, so activation mirrors what was displayed.
     * @returns The qualified names that became native tools.
     */
    activateFromSearch(query: string, options?: {
        regex?: boolean;
    }): string[];
    /** Forget every native registration. */
    dispose(): void;
}
//# sourceMappingURL=direct-tools.d.ts.map