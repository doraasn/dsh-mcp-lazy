/**
 * dsh-mcp-lazy — a lazy MCP gateway for DeepSeek Harness.
 *
 * Registers exactly one model-facing tool (`mcp`) for every configured MCP
 * server, discovers tool metadata into a disk cache, and starts a server only
 * when a tool call actually needs it. See `docs/design.md` for the invariants
 * this shape is built to hold.
 *
 * @module dsh-mcp-lazy
 */
import type { Context } from '@deepseek-ai/cordis';
import z from '@deepseek-ai/schemastery';
import { LazyConnections } from './connection.js';
import { OutputGuard } from './output-guard.js';
import { createProxyTool } from './proxy-tool.js';
import { McpGatewayRegistry } from './registry.js';
import { PROXY_TOOL_NAME } from './schema.js';
import type { Config as ConfigShape } from './types.js';
/** Cordis plugin name used by loader diagnostics. */
export declare const name = "mcp-lazy";
/** Services this plugin consumes: it registers tools and nothing else. */
export declare const inject: string[];
/**
 * Every field a server entry may carry, as a set.
 *
 * schemastery passes unknown keys through untouched, so this list is the only
 * thing standing between a typo and a setting that silently does nothing. It
 * has to be kept in step with `ServerSchema` below; `plugin-load.test.ts` fails
 * if the two drift apart.
 *
 * Exported because `adopt` has to answer the same question from outside — is
 * this row something this plugin can load? — and a second copy of the list would
 * be a second thing to keep in step.
 */
export declare const KNOWN_SERVER_FIELDS: ReadonlySet<string>;
/**
 * Fields that belong to `@deepseek-ai/dsh-mcp-client`, with what to do instead.
 *
 * These are the ones a ported configuration is most likely to carry, and each
 * needs a different answer, so a generic "unknown field" message would leave the
 * reader to work it out. Silence is the one response that is never right: the
 * field would sit in the resolved config looking configured.
 *
 * Exported because `adopt` reports these as skip reasons, and the explanation it
 * prints has to be the same one `apply` throws.
 */
export declare const MCP_CLIENT_ONLY_FIELDS: ReadonlyMap<string, string>;
/**
 * Resolved plugin configuration.
 *
 * `servers` is the only required field in spirit; an empty list is legal and
 * simply means the gateway has nothing to route to yet.
 */
export declare const Config: z<Partial<ConfigShape>, ConfigShape>;
/**
 * Register the gateway.
 *
 * Activation spawns nothing for a default configuration and never touches the
 * network: the model-facing tool is registered before the first turn, and
 * everything expensive happens on first use. The one thing it does read is the
 * on-disk metadata cache, synchronously, so that `search` and `describe` can
 * answer immediately. Only servers explicitly configured `eager` or `keep-alive`
 * are contacted here, and those connects are fire-and-forget.
 *
 * @param ctx - Plugin context carrying the tool registry.
 * @param config - Resolved gateway configuration.
 */
export declare function apply(ctx: Context, config: ConfigShape): void;
export { LazyConnections, McpGatewayRegistry, createProxyTool, PROXY_TOOL_NAME, OutputGuard };
//# sourceMappingURL=index.d.ts.map