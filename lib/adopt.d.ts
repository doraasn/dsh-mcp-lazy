/**
 * Plan the move of `@deepseek-ai/dsh-mcp-client` servers into this plugin.
 *
 * The problem this solves is a configuration split across two plugins. Every
 * writer of MCP configuration in this ecosystem emits a `dsh-mcp-client` row —
 * the config-manager panel hardcodes the package name, `@hyzyn/dsh-codegraph`
 * writes a managed row, and a hand-written config follows the same convention.
 * Such a row registers each MCP tool as a real tool, so its schemas enter every
 * request. This plugin exists to stop exactly that, and a server listed in both
 * places cancels the saving without failing anything: no name clash, no error,
 * nothing to notice.
 *
 * The plan this module produces is a list of byte edits. Nothing here writes a
 * file, and nothing here evaluates a `!!js` expression.
 *
 * @module dsh-mcp-lazy/adopt
 */
import { LAZY_PLUGIN, NATIVE_MCP_PLUGIN, type ComposedRow } from './adopt-compose.js';
import { type NativeRow } from './adopt-patch.js';
export type { NativeRow } from './adopt-patch.js';
/**
 * Why a native row was left alone.
 *
 * Every one of these is a deliberate decision, which is the point: a command
 * that silently skipped a row would leave the user believing the saving had been
 * restored. `--allow-skip` exists so a caller can accept the ones it has read.
 */
export type AdoptSkipReason = 
/** Already in this plugin's `servers`; nothing to add, but disable anyway. */
'already-lazy'
/** The row declares no `serverName`, so it cannot be addressed. */
 | 'missing-server-name'
/** Carries a field this plugin does not implement (`reconnect`, …). */
 | 'unsupported-field'
/** The same `serverName` appears on more than one row. */
 | 'duplicate-native'
/** Contains a `!!js` expression, which a text rewrite must not touch. */
 | 'js-expression'
/** Not a configuration this plugin could load (stdio without a command, …). */
 | 'cannot-work'
/** The dump reported it but no file this command may edit declares it. */
 | 'unresolved';
/** A server entry, in the shape this plugin's `servers` list accepts. */
export type ServerEntryInput = Record<string, unknown>;
/** A field-by-field description of one planned edit. */
export interface PlannedEdit {
    /** The file the edit lands in. */
    file: string;
    /** The row the edit belongs to: its loader id, or `mcp-lazy` for an append. */
    id: string;
    /** The server the row configures, when it declares one. */
    serverName?: string;
    /** `adopt` appends to this plugin's `servers`; `disable` marks the native row. */
    kind: 'adopt' | 'disable';
    /**
     * Where the replacement starts, as an index into the file's text.
     *
     * A *character* index, not a byte offset: JavaScript strings are sequences of
     * UTF-16 code units, and these are the offsets `slice` and `splice` take. For
     * a file containing non-ASCII text the two differ — which is why the ranges
     * are consumed with `String.prototype.slice` here rather than handed to a tool
     * that would read them as bytes.
     */
    start: number;
    /** One past the last character the replacement covers. */
    end: number;
    /** The replacement text. */
    replacement: string;
}
/** Everything the command intends to do, and everything it refuses to. */
export interface AdoptPlan {
    /** Servers to add to this plugin, and the rows they came from. */
    adoptions: Array<{
        source: NativeRow;
        entry: ServerEntryInput;
    }>;
    /** Native rows to mark `disabled: true`, in place. */
    disables: Array<{
        id: string;
        file: string;
        serverName?: string;
    }>;
    /**
     * Every row that was left alone, each with a reason.
     *
     * Includes rows that needed nothing (already inert, no `serverName`) as well
     * as refusals; `blocked` is the count of the second kind, which is the one
     * that decides the exit code.
     */
    skips: Array<{
        source: NativeRow;
        reason: AdoptSkipReason;
        detail?: string;
    }>;
    /**
     * How many rows should have moved and did not.
     *
     * Zero means the configuration is in its end state for every row this command
     * can see, whatever the row count — which is what makes a second `--write`
     * exit 0 instead of reporting the first run's work as a problem.
     */
    blocked: number;
    /**
     * The edit script: every byte the command would change.
     *
     * Applying these ranges (descending by `start`) to the original files produces
     * the rewritten files exactly. That makes the "every other byte is untouched"
     * claim checkable rather than asserted, and it is what the byte-level edit test
     * does.
     *
     * The claim holds *byte* for byte even though the offsets are character
     * indices, because a range is cut on the characters it names: everything
     * outside them is carried across unchanged, whatever its encoding.
     */
    edits: PlannedEdit[];
    /** The files the edit script touches, deduplicated. */
    files: string[];
}
/** The context a plan needs that is not in the composed tree itself. */
export interface AdoptionInput {
    /** Every `dsh-mcp-client` row, with the file it can be rewritten in. */
    nativeRows: readonly NativeRow[];
    /** The composed `servers` list of this plugin, if it is configured at all. */
    existingServers: readonly ServerEntryInput[];
    /** The file carrying this plugin's `id: mcp-lazy` row, when there is one. */
    gatewayFile?: string;
    /**
     * Read a file's current contents.
     *
     * Passed in rather than reached for so the planner stays pure: a test hands it
     * a string, the command hands it `readFileSync`.
     */
    read: (file: string) => string;
}
/**
 * Resolve composed rows into the file-backed rows a plan can edit.
 *
 * The composed dump says *what* is mounted; a plan needs *where each row is
 * written*. Those are different questions — a patch layer inserts a row into a
 * base file's tree, so the dump attributes a row to the layer that patched it,
 * not to the plugin it names — and this is where they are joined.
 *
 * A row that cannot be located in any file is returned as an *unresolved* row
 * rather than dropped. Dropping it is the one outcome the whole command exists
 * to prevent: the dump would say the server is mounted and running, the plan
 * would say "nothing to do", and the saving would stay cancelled while the
 * command reported success.
 *
 * @param composedRows - The rows as the dump declared them.
 * @param read - Reads a file's contents.
 * @returns The rows, each resolvable or explicitly unresolved.
 */
export declare function resolveNativeRows(composedRows: readonly ComposedRow[], read: (file: string) => string, candidateFiles?: readonly string[]): NativeRow[];
/**
 * Work out what to do with every native row.
 *
 * @param input - The composed rows, the existing config, and a file reader.
 * @returns The plan, including the byte edits that would carry it out.
 * @throws {Error} When this plugin's `servers` list cannot be located for an
 * adoption, which would mean writing a destructive config change.
 */
export declare function planAdoption(input: AdoptionInput): AdoptPlan;
/**
 * Translate one `dsh-mcp-client` row into an entry this plugin can load.
 *
 * The two plugins' server fields are synonyms, so a row moves across with
 * no translation. Two exceptions are handled rather than passed through:
 *
 * - `cwd` defaults to the empty string on the other side, and `cwd: ''` means
 *   "unset" to a subprocess while looking like a configured directory to a
 *   reader. It is dropped.
 * - `id` identifies the *loader row*, not the server. Carrying it into
 *   `servers` would put a meaningless key in the user's config.
 *
 * @param row - The row to translate.
 * @returns A server entry, with only fields this plugin implements.
 */
export declare function serverEntryFrom(row: NativeRow): ServerEntryInput;
/** A one-line summary of a plan, for a human reading a dry run. */
export declare function summarizePlan(plan: AdoptPlan): string;
/**
 * Apply a plan's edit script to one file's contents.
 *
 * Edits are applied back to front so an earlier edit cannot move a later one's
 * offsets. Overlapping edits are a programming error and throw rather than
 * producing a plausible-looking wrong file.
 *
 * @param text - The file's current contents.
 * @param edits - The edits for this file.
 * @returns The rewritten contents.
 * @throws {Error} When two edits overlap.
 */
export declare function applyEdits(text: string, edits: readonly {
    start: number;
    replacement: string;
    end?: number;
}[]): string;
export { NATIVE_MCP_PLUGIN, LAZY_PLUGIN };
//# sourceMappingURL=adopt.d.ts.map