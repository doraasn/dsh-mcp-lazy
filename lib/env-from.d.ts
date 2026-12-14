/**
 * `envFrom`: a server's secrets, resolved by running a command.
 *
 * The plugin's `env` field is a static dictionary in a YAML file, so it cannot
 * ask a secret manager for anything. A `!!js` expression can, but it is
 * evaluated once when the host loads its configuration — a key rotated
 * afterwards needs a host restart, and a locked vault at boot poisons the whole
 * process. `envFrom` moves the lookup to the moment the server is spawned,
 * which is the only moment that is both late enough to see a rotated value and
 * early enough to fail loudly.
 *
 * Three properties are enforced here rather than hoped for:
 *
 * - **A failure is never an empty value.** A non-zero exit, a timeout, and an
 *   empty result all refuse to start the server, because a server that boots
 *   with a blank key fails later, somewhere less readable, or not at all.
 * - **The command's stdout never reaches a message.** Diagnostics carry the
 *   variable name, the exit code, and the command's own stderr — never the
 *   value, which is what makes it safe for these errors to be shown to a model.
 * - **A timeout leaves nothing behind.** Commands run in their own process
 *   group, and a timeout sends `SIGTERM` and then `SIGKILL` a second later —
 *   the escalation stays armed even after the group's leader exits, because a
 *   member that ignores the polite signal outlives its parent.
 *
 * @module dsh-mcp-lazy/env-from
 */
import type { ServerEntry } from './types.js';
/** How long one command gets before it is treated as hung. */
export declare const DEFAULT_ENV_FROM_TIMEOUT_MS = 10000;
/**
 * How long a command gets to die on `SIGTERM` before it is killed outright.
 *
 * Credential tools that wait on a prompt (`op`, `rbw`, `pass` with a locked
 * GPG key) can ignore a polite request — some install a handler, some block in
 * a child — and without the escalation a timeout would leave exactly the
 * half-dead process it was meant to prevent.
 */
export declare const ENV_FROM_KILL_GRACE_MS = 1000;
/** How much of a command's stderr an error message keeps. */
export declare const ENV_FROM_STDERR_LIMIT = 2000;
/** Raised when a command cannot produce a value. */
export declare class EnvFromError extends Error {
    /**
     * @param message - Human-readable explanation; never contains a value.
     */
    constructor(message: string);
}
/** Overrides for {@link resolveEnvFrom}. */
export interface EnvFromOptions {
    /** Wall-clock budget per command, in milliseconds. */
    timeoutMs?: number;
    /** Variable names whose empty result is accepted rather than refused. */
    allowEmpty?: readonly string[];
}
/**
 * Resolve every `envFrom` declaration for one server entry.
 *
 * All commands run concurrently, and the call settles only once every one of
 * them has: returning on the first failure would leave the others' process
 * groups running with nobody left to reap them.
 *
 * @param entry - The configured server entry.
 * @param options - Overrides, used by tests.
 * @returns One value per declared name; empty when nothing was declared.
 * @throws {EnvFromError} When any command fails to produce a trustworthy value.
 */
export declare function resolveEnvFrom(entry: ServerEntry, options?: EnvFromOptions): Promise<Record<string, string>>;
/**
 * Substitute declared `{{NAME}}` placeholders in a server's arguments.
 *
 * Only names that were actually resolved are replaced. An undeclared
 * placeholder is left verbatim: `{{` appears in legitimate JSON and template
 * arguments, and refusing to start over one would break configurations that
 * have nothing to do with secrets.
 *
 * @param args - The configured argument list.
 * @param resolved - Values from {@link resolveEnvFrom}.
 * @returns A new list, safe to hand to the child.
 */
export declare function interpolateArgs(args: readonly string[], resolved: Readonly<Record<string, string>>): string[];
//# sourceMappingURL=env-from.d.ts.map