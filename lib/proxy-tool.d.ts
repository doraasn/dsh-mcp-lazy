/**
 * The one model-facing tool.
 *
 * A single gateway tool is registered under a constant name with a constant
 * parameter schema, no matter how many servers are configured. That is the
 * entire token story: the model pays for one small tool instead of every MCP
 * tool's description and input schema, on every request, forever.
 *
 * The tool performs no caching itself — it validates its arguments, delegates to
 * the registry, and projects the result into text the model can act on.
 *
 * @module dsh-mcp-lazy/proxy-tool
 */
import { type ToolDefinition } from '@deepseek-ai/dsh-tools';
import type { OutputGuard } from './output-guard.js';
import { McpGatewayRegistry } from './registry.js';
/** Arguments accepted by the proxy tool, as written by the model. */
interface ProxyArgs {
    search?: string;
    describe?: string;
    tool?: string;
    args?: Record<string, unknown>;
    server?: string;
    connect?: string;
    instructions?: string;
    regex?: boolean;
    includeSchemas?: boolean;
    limit?: number;
    offset?: number;
}
/**
 * The co-mounted `dsh-mcp-client` servers, as a fixed list or a live getter.
 *
 * A getter is the one that matters. Reading the declared entry tree once at
 * `apply` time goes stale whenever a change lands in a *different* layer: the
 * loader re-composes the tree and re-runs the entries whose own config changed,
 * and this plugin's config is not one of them. A server moved out of
 * `dsh-mcp-client` would then still be reported as co-mounted — wrong in the
 * direction that hides the saving this plugin exists to provide.
 *
 * The plain-array form stays in the union because it is the published signature
 * of `createProxyTool`; existing callers pass a snapshot and keep working.
 */
export type NativeServersSource = readonly string[] | (() => readonly string[]);
/**
 * Called after a search, so optional native promotion can react to what the
 * model just looked at.
 *
 * Passed in rather than reached for globally: two gateway instances in one
 * process must not share promotion state.
 */
export type SearchActivationHook = (query: string, options: {
    regex?: boolean;
}) => string[];
/**
 * Unwrap the argument envelope a gateway-named tool is dispatched with.
 *
 * A host that reserves a tool name for "call any tool" — `mcp` here, because
 * this gateway's whole purpose is to front every MCP server under that one name
 * — delivers arguments as `{ tool: "<the tool being called>", args: <its
 * arguments> }` rather than passing them straight through. Every other tool on
 * the host is affected the same way, and the host unwraps for its own tools.
 *
 * This plugin's tool is called `mcp`, so it collides with that reserved name and
 * receives the envelope. Left wrapped, `{ search: "x" }` arrives as
 * `{ tool: "mcp", args: { search: "x" } }`, the gateway reads `tool` as *a tool
 * to call on some MCP server*, and every call answers
 * `No known MCP tool named "mcp"` — the plugin looks installed and working while
 * being unable to do anything at all.
 *
 * The signature is unambiguous: the envelope's `tool` is this gateway's own name.
 * A caller meaning something else by `tool` is asking an MCP server for a tool
 * literally named `mcp`, which cannot exist — this gateway is the only `mcp`.
 *
 * @param args - The arguments as dispatched.
 * @returns The arguments the gateway should act on.
 */
export declare function unwrapGatewayEnvelope(args: ProxyArgs | Record<string, unknown>): ProxyArgs | Record<string, unknown>;
/**
 * Build the proxy tool definition.
 *
 * @param registry - The gateway registry the tool delegates to.
 * @param activateDirectTools - Optional promotion hook, invoked after a search.
 * @param outputGuard - Optional bound on server-authored payloads.
 * @param nativeServers - Co-mounted native servers: a snapshot, or a getter the
 * tool calls each time it renders status. The getter is what keeps the conflict
 * notice honest when a patch layer changes without this plugin reloading.
 * @returns A registry-ready tool definition.
 */
export declare function createProxyTool(registry: McpGatewayRegistry, activateDirectTools?: SearchActivationHook, outputGuard?: OutputGuard, nativeServers?: NativeServersSource): ToolDefinition;
export {};
//# sourceMappingURL=proxy-tool.d.ts.map