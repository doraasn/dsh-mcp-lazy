/**
 * Character-level surgery on a patch file.
 *
 * Everything here exists for one reason: the write path must not re-serialise
 * the file. A patch layer carries hand-written comments, deliberate blank lines,
 * block scalars and `!!js` expressions, and a parse-then-dump round trip loses
 * all four — `dsh-config-manager` rewrites the file that way, which is why the
 * guidance is not to keep anything in it that you mind losing. This command
 * edits a character range and leaves every other byte alone.
 *
 * @module dsh-mcp-lazy/adopt-patch
 */
/** A line of a text file, with its offsets, so slices need no arithmetic. */
export interface SourceLine {
    /** Zero-based index of the line. */
    number: number;
    /** Byte offset of the first character of the line. */
    start: number;
    /** The line's text, without its terminator. */
    text: string;
    /** Leading whitespace, tabs expanded to their own run of spaces. */
    indent: number;
}
/**
 * Split text into lines with offsets.
 *
 * Line endings are kept out of the text and reproduced by the caller, so a file
 * with CRLF endings is not silently normalised by an edit that only meant to
 * touch one line.
 *
 * @param text - The file's contents.
 * @returns One record per line, plus a trailing empty line when the file ends
 * with a newline (so an append lands on its own line).
 */
export declare function splitSource(text: string): SourceLine[];
/** A half-open range of characters in a file. */
export interface Span {
    start: number;
    end: number;
}
/** One row of a patch file that mounts `@deepseek-ai/dsh-mcp-client`. */
export interface NativeRow {
    /** The row's loader id. */
    id: string;
    /** The `config.serverName` it declares, when it declares one. */
    serverName?: string;
    /** The row's original YAML text, verbatim. */
    raw: string;
    /**
     * The server-facing view of the row: its `config` fields, plus the row's own
     * `id` and `disabled`. See {@link serverFieldsOf}.
     */
    fields: Record<string, unknown>;
    /** Which layer the file belongs to. */
    layer: 'home' | 'profile';
    /** The absolute path of the file the row is written in. */
    file: string;
    /** The character range the row occupies, excluding its leading indentation. */
    span: Span;
    /** The indentation of the row's own keys, in characters. */
    keyIndent: number;
    /** The package the row mounts, when it says so itself. */
    name?: string;
    /** Whether the row is already disabled in the file. */
    disabled: boolean;
    /** Whether the row's text contains a `!!js` expression. */
    jsExpression: boolean;
    /**
     * Set when the row could not be tied to a file, so there is nothing to edit.
     *
     * Its `file` then names where the dump said the row came from rather than a
     * path that can be rewritten, which is why the planner refuses it outright.
     */
    origin?: string;
}
/** Thrown when a file cannot be read as the dialect the loader reads. */
export declare class PatchFormatError extends Error {
    /** The file the problem is in. */
    readonly file: string;
    /** What is wrong with it. */
    readonly detail: string;
    /**
     * @param file - The file the problem is in.
     * @param detail - What is wrong with it.
     */
    constructor(file: string, detail: string);
}
/**
 * Find the character range of one row inside an `insert` list.
 *
 * The scan is line-based and indentation-aware rather than node-based, because
 * js-yaml does not record node positions. The shape being matched is narrow and
 * fixed — a mapping item of a sequence, possibly nested under `- insert:` — so
 * the rules are:
 *
 * - the row's text starts at an item header whose own `id:` is the wanted one,
 *   which may be an item of a sequence nested under `insert:` (the usual shape)
 *   or a top-level id-targeted patch;
 * - the item is re-parsed from its **outermost** header, so the text handed to
 *   YAML is a complete document fragment and not a fragment of one;
 * - it ends at the next line with the same or lower indentation than its own
 *   header.
 *
 * A row whose text cannot be delimited this way raises rather than being guessed
 * at: a wrong guess here writes the user's config file incorrectly.
 *
 * @param text - The file's contents.
 * @param id - The loader id of the row to find.
 * @param file - The file's path, for errors.
 * @param layer - Which layer the file belongs to.
 * @returns The row, or undefined when the file has no such row.
 * @throws {PatchFormatError} When the row exists but cannot be delimited safely.
 */
export declare function findNativeRow(text: string, id: string, file: string, layer: 'home' | 'profile'): NativeRow | undefined;
/**
 * Parse one row's YAML text into the mapping that describes the server.
 *
 * A row has two spellings in the wild, and both mean the same thing:
 *
 * ```yaml
 * - id: mcp-codegraph-managed          # an insert: the id lives on the item,
 *   name: '@deepseek-ai/dsh-mcp-client'  # the server fields under config
 *   config: { serverName: codegraph, … }
 * - insert:
 *     - id: x
 *       name: '@deepseek-ai/dsh-mcp-client'
 *       config: { … }
 * ```
 *
 * The returned mapping is the server-facing view — the row's own `id`, `name`
 * and `disabled` alongside the server's fields — because everything downstream
 * asks "which server is this and can it be loaded", never "how was the row
 * written".
 *
 * @param raw - The row's text, starting at its outermost item header.
 * @param file - The file it came from, for the error message.
 * @returns The row's mapping, without the `insert:` wrapper.
 * @throws {PatchFormatError} When the text is not a single-entry operation list.
 */
export declare function parseRow(raw: string, file: string): Record<string, unknown>;
/**
 * Flatten a row's mapping into the server's own fields.
 *
 * The row's `config` is where the server fields live; `id`, `name` and
 * `disabled` sit beside it and describe the loader row. Adopting a row means
 * taking the first and leaving the second, so the two are separated here rather
 * than at every call site.
 *
 * @param fields - A row's mapping, as {@link parseRow} returns it.
 * @returns The server's fields, plus the row's `id` and `disabled`.
 */
export declare function serverFieldsOf(fields: Record<string, unknown>): Record<string, unknown>;
/**
 * Locate the `servers` sequence of a plugin row, so an entry can be appended.
 *
 * Appending a second `- id: mcp-lazy` row instead would *replace* the whole
 * config rather than merge into it: a patch's `config` is a straight assignment,
 * so the existing `idleTimeout`, `outputGuard` and every other server would
 * disappear. That is the single most destructive mistake this command could
 * make, which is why the list is found by hand and the caller refuses to write
 * when it cannot be.
 *
 * The line ending is reported rather than assumed: a file written on Windows is
 * not this command's business to normalise, and an edit that changed every line
 * ending would show up as a whole-file diff for a one-line change.
 *
 * @param text - The file's contents.
 * @param id - The loader id of the row to modify.
 * @param file - The file's path, for errors.
 * @returns The sequence's span, its item indentation, whether it is empty, the
 * offset a new item can be appended at, and the file's line ending. When `empty`
 * is true the span covers **only the key**, either with its empty flow sequence
 * (`servers: []`) or alone (`servers:` on its own line) — i.e. `servers:` plus
 * whatever follows it on that line — because that is the text a caller replaces.
 * @throws {PatchFormatError} When the row has no usable `servers` list.
 */
export declare function findServersList(text: string, id: string, file: string): {
    span: Span;
    itemIndent: number;
    empty: boolean;
    appendAt: number;
    lineEnding: string;
};
/**
 * Render a server entry as the YAML block an `mcp-lazy.servers` item uses.
 *
 * The whole entry is re-indented from the block `yaml.dump` produces rather than
 * relying on js-yaml's own indent handling, because the first line carries the
 * dash: the dash sits at one column and the entry's keys at the next one in, and
 * a dump indented for the keys alone would put the dash one column too deep —
 * turning the new server into a nested child of the previous one. That is a
 * corrupt file, not a cosmetic difference, so the arithmetic is done here once.
 *
 * Values are re-serialised here, which is safe in a way the file as a whole is
 * not: the entry came from a row that was fully parsed, `!!js`-free, and made
 * only of fields this plugin implements. Its original formatting carries no
 * meaning the way the surrounding file's comments do.
 *
 * @param entry - The server configuration to write.
 * @param dashIndent - The column the item's `-` sits at.
 * @param lineEnding - The line ending the file uses. Taken from the file rather
 * than assumed, so a file written on Windows is not left with mixed endings by an
 * edit that only meant to add one entry.
 * @returns YAML text, with no trailing newline.
 */
export declare function renderServerEntry(entry: Record<string, unknown>, dashIndent: number, lineEnding?: string): string;
/**
 * Insert `disabled: true` into a row.
 *
 * Two placements, because a row has two spellings and both are live:
 *
 * - a row that *mounts* the plugin has a `name:` line, and the flag goes right
 *   after it — one line long, next to the identity it disables, and preserved
 *   when the plugin that owns the row rewrites its block (`@hyzyn/dsh-codegraph`
 *   round-trips its managed block through js-yaml);
 * - a row that only *patches* one declared elsewhere has no `name:`, and the
 *   flag goes immediately before the first key that is not the row's own — i.e.
 *   before `config:`. Appending it at the end would put it inside a nested
 *   block, which is how a block scalar's contents get corrupted.
 *
 * The `name:` line is matched by its indentation, not by being the first line
 * that looks like a `name:` key. A row's content can contain anything — a block
 * scalar, an `env:` map — and one of those can hold a `name:` of its own.
 *
 * @param text - The row's text.
 * @param keyIndent - The indentation of the row's keys.
 * @param lineEnding - The line ending the file uses.
 * @returns The row's text with the line added.
 * @throws {PatchFormatError} When the row has no key column to attach to.
 */
export declare function insertDisabled(text: string, keyIndent: number, lineEnding?: string): string;
/**
 * Replace a span of a file with new text.
 *
 * @param text - The file's contents.
 * @param span - The character range to replace.
 * @param replacement - The replacement text.
 * @returns The new contents.
 */
export declare function splice(text: string, span: Span, replacement: string): string;
//# sourceMappingURL=adopt-patch.d.ts.map