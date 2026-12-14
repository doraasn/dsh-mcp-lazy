/**
 * Bounded, spill-to-disk output for server-authored text.
 *
 * The gateway's token saving is a few hundred tokens of tool definitions per
 * request. A single unbounded tool result can cost tens of thousands, so the
 * saving is only real if results are bounded too — and nothing upstream does it:
 * the harness has no framework-level truncation of tool output, and the tools
 * that do spill (bash, fs-search, pwsh) implement it themselves.
 *
 * The policy is pi-mcp-adapter's: keep the **head** of the output, write the
 * whole thing to a temp file, and tell the model where it went. Keeping the head
 * rather than the tail is deliberate — an MCP result usually leads with its
 * summary, and the model can reach the rest with `read`/`grep`.
 *
 * @module dsh-mcp-lazy/output-guard
 */
import type { OutputGuardConfig } from './types.js';
/** Inline byte ceiling before the text is truncated and spilled. */
export declare const DEFAULT_MAX_OUTPUT_BYTES: number;
/** Inline line ceiling before the text is truncated and spilled. */
export declare const DEFAULT_MAX_OUTPUT_LINES = 2000;
/**
 * Ceiling on what is written to the spill file.
 *
 * The point of the spill is to make the full output *reachable*, not to
 * guarantee it fits on disk; a runaway server should not be able to fill the
 * volume. Past this the file holds the head and says so.
 */
export declare const MAX_SPILL_BYTES: number;
/** What the guard did to one payload. */
export interface GuardedOutput {
    /** The text to hand to the model, notice included when truncated. */
    text: string;
    truncated: boolean;
    originalBytes: number;
    returnedBytes: number;
    originalLines: number;
    returnedLines: number;
    /** Where the full text was written, when a spill happened. */
    fullOutputPath?: string;
    /** Why the spill failed, when it did. */
    writeError?: string;
}
/**
 * Render a byte count for a human.
 *
 * @param bytes - Size in bytes.
 * @returns A short human-readable size.
 */
export declare function formatSize(bytes: number): string;
/**
 * Bound server-authored text before it reaches the model.
 *
 * One instance per plugin activation. It keeps the temp directories it creates
 * so {@link OutputGuard.dispose} can clean them up; files left behind by a crash
 * are the operating system's to reap, which is why they live under `tmpdir()`.
 */
export declare class OutputGuard {
    #private;
    /**
     * @param config - Guard configuration; omitted means "enabled with defaults".
     */
    constructor(config?: OutputGuardConfig);
    /** Whether truncation is active at all. */
    get enabled(): boolean;
    /** The inline ceilings, for status output. */
    get limits(): {
        maxBytes: number;
        maxLines: number;
    };
    /**
     * Truncate one payload if it exceeds the ceilings, spilling the full text.
     *
     * @param text - The text about to be returned as a tool result.
     * @returns The text to return, plus what was done to it.
     */
    guard(text: string): Promise<GuardedOutput>;
    /**
     * Remove every temp directory this guard created.
     *
     * Best-effort by design: a spill file that outlives the session is a minor
     * disk leak, while a teardown that throws would fail the plugin unload.
     */
    dispose(): Promise<void>;
}
//# sourceMappingURL=output-guard.d.ts.map