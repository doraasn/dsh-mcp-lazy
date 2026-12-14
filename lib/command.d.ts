/**
 * The `/mcp-adopt` human command.
 *
 * The `adopt` CLI moves servers that `@deepseek-ai/dsh-mcp-client` registers
 * natively into this plugin's own `servers` list, and disables the native row in
 * place. Until this module existed that was a terminal errand: stop the host, run
 * `npx dsh-mcp-lazy-adopt --write`, start it again. The status listing already
 * told the user the move was needed (see `renderStatus`'s conflict block); this
 * closes the gap between being told and being able to act.
 *
 * Three properties are load-bearing, and each one is a deliberate choice:
 *
 * - **The command is reached through an optional injection.** Declaring
 *   `commands` in the plugin's own `inject` would make the entire MCP gateway
 *   wait for a command registry that some compositions never mount, so the tool
 *   the plugin exists to provide would silently never register. `ctx.inject`
 *   opens a child fiber instead and leaves activation alone.
 * - **The default is a dry run.** A bare `/mcp-adopt` reaches the CLI without
 *   `--write`; only an explicit `apply` may write. The CLI's own contract is the
 *   same, and this command must not loosen it.
 * - **The work itself is delegated, never reimplemented.** The planner, the
 *   byte-preserving text edits, the backups, the digest re-check and the
 *   tmp+rename write all live in `scripts/adopt.mjs`, which ships with this
 *   package. A second implementation here would be a second thing to keep in
 *   step, and the write path is the one place where drift is unrecoverable.
 *
 * @module dsh-mcp-lazy/command
 */
import type { Context } from '@deepseek-ai/cordis';
/** The name this command is registered under, without the leading slash. */
export declare const ADOPT_COMMAND_NAME = "mcp-adopt";
/**
 * The slice of `@deepseek-ai/dsh-commands` this plugin uses.
 *
 * Declared structurally rather than imported: the package is only ever reached
 * through the injected service, the import would be type-only, and adding it as a
 * peer dependency would state a runtime requirement this plugin does not have.
 * The shape is verified upstream at `dsh-commands/lib/types/index.d.ts` and
 * `types.d.ts`; the registry refuses a definition that does not match it.
 */
export type CommandResult = {
    readonly kind: 'success';
    readonly text?: string;
} | {
    readonly kind: 'error';
    readonly text: string;
};
/** The invocation fields this command reads. */
export interface CommandInvocationLike {
    /** Exact text following the command name, separator whitespace included. */
    readonly rawInput: string;
    /** Cancellation signal owned by the dispatching UI request. */
    readonly signal?: AbortSignal;
}
/** One plugin-owned command registration. */
export interface CommandDefinitionLike {
    readonly name: string;
    readonly description: string;
    readonly input?: {
        readonly hint: string;
        readonly attachments?: boolean;
    };
    readonly handler: (invocation: CommandInvocationLike) => CommandResult | Promise<CommandResult>;
}
/** The command registry this plugin registers into, when one is mounted. */
export interface CommandsLike {
    register: (definition: CommandDefinitionLike) => () => void;
}
/** The settled outcome of one CLI run. */
export interface AdoptRun {
    /** Process exit code, or `null` when it died on a signal. */
    readonly status: number | null;
    readonly stdout: string;
    readonly stderr: string;
    /** Set when the process could not be started at all (ENOENT, EACCES, …). */
    readonly failure?: string;
}
/** Injectable seams. Every one has a production default. */
export interface AdoptCommandDeps {
    /** Absolute path of the shipped CLI. Defaults to `../scripts/adopt.mjs`. */
    readonly scriptPath?: string;
    /** Profile and home for the running host. Defaults to the pair derived from `ctx.baseUrl`. */
    readonly profile?: (ctx: Context) => HostProfile | undefined;
    /** Run the CLI. Defaults to an asynchronous spawn of `process.execPath`. */
    readonly run?: (args: readonly string[], signal?: AbortSignal) => Promise<AdoptRun>;
    /** How long one CLI run may take before it is killed. Defaults to two minutes. */
    readonly timeoutMs?: number;
}
/** Which profile the host is running, and which home it belongs to. */
export interface HostProfile {
    /** Absolute `$DSH_HOME`. */
    readonly home: string;
    /** Profile name — the directory under `<home>/profiles`. */
    readonly name: string;
}
/**
 * Register `/mcp-adopt` on the host's command registry, if there is one.
 *
 * The registration rides a child fiber opened by `ctx.inject`, so it appears
 * whenever the service does and disappears with the plugin's own scope. The
 * plugin's `inject` list is deliberately left at `['tools']`.
 *
 * @param ctx - The plugin context.
 * @param deps - Test seams; production passes nothing.
 */
export declare function registerAdoptCommand(ctx: Context, deps?: AdoptCommandDeps): void;
//# sourceMappingURL=command.d.ts.map