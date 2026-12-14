/**
 * Model-facing tool identity and the exact proxy schema.
 *
 * The whole point of this plugin is that {@link PROXY_TOOL_NAME} and its
 * parameter schema are a **constant**: they are built once from a literal and
 * never depend on which servers are configured, connected, or discovered. The
 * tool-definition prefix of every request therefore stays byte-identical, which
 * is what keeps KV-cache reuse intact — the failure mode that dynamic
 * tool registration would otherwise introduce.
 *
 * @module dsh-mcp-lazy/schema
 */
/** The one model-facing tool this plugin registers. */
export declare const PROXY_TOOL_NAME = "mcp";
/** Default number of `search` matches returned when `limit` is omitted. */
export declare const SEARCH_DEFAULT_LIMIT = 12;
/** Hard ceiling on `search` matches per call, regardless of `limit`. */
export declare const SEARCH_MAX_LIMIT = 40;
/** Default per-call timeout for one MCP `tools/call`, in milliseconds. */
export declare const DEFAULT_TOOL_CALL_TIMEOUT_MS = 60000;
/** Default idle-reap window in minutes; `0` disables idle reaping. */
export declare const DEFAULT_IDLE_TIMEOUT_MINUTES = 10;
/** Default metadata-cache age limit in milliseconds (7 days). */
export declare const DEFAULT_CACHE_MAX_AGE_MS: number;
/**
 * Declared parameters of the proxy tool.
 *
 * Kept deliberately flat and small: this schema is the *only* MCP-related thing
 * in every request, so every property here is a permanent per-request cost.
 * Target is <= 400 tokens for the whole tool definition.
 */
export declare const PROXY_TOOL_PARAMETERS: {
    readonly search: {
        readonly type: "string";
        readonly description: "Find tools by name or description. Answered from cache; starts no server.";
    };
    readonly describe: {
        readonly type: "string";
        readonly description: "Show one tool's full parameter schema.";
    };
    readonly tool: {
        readonly type: "string";
        readonly description: "Name of the MCP tool to call.";
    };
    readonly args: {
        readonly type: "object";
        readonly additionalProperties: true;
        readonly description: "Arguments for `tool`, matching the schema `describe` shows.";
    };
    readonly server: {
        readonly type: "string";
        readonly description: "MCP server name; disambiguates a tool name shared by two servers.";
    };
    readonly connect: {
        readonly type: "string";
        readonly description: "Start one server now and refresh its cached metadata, without calling a tool.";
    };
    readonly instructions: {
        readonly type: "string";
        readonly description: "Show one server's own usage instructions, when it published any.";
    };
    readonly regex: {
        readonly type: "boolean";
        readonly description: "Treat `search` as a regular expression.";
    };
    readonly includeSchemas: {
        readonly type: "boolean";
        readonly description: "Include parameter summaries in `search` results. Defaults to true.";
    };
    readonly limit: {
        readonly type: "integer";
        readonly description: "Max `search` results. Defaults to 12, capped at 40.";
    };
    readonly offset: {
        readonly type: "integer";
        readonly description: "Skip this many `search` results.";
    };
};
//# sourceMappingURL=schema.d.ts.map