/**
 * Persistent metadata cache.
 *
 * This file is what lets `mcp({ search })` and `mcp({ describe })` answer
 * **without spawning or connecting to anything** — the property the whole
 * plugin exists for. A server's tool catalog is written here whenever it is
 * fetched live, and read back on the next start.
 *
 * An entry is valid only while its `configHash` matches the current entry: change
 * the command, args, env, url, or headers and the cached catalog is stale by
 * definition. Age is a second, independent bound.
 *
 * @module dsh-mcp-lazy/metadata-cache
 */
import type { MetadataCache, ServerCacheEntry, ServerEntry, ToolMetadata } from './types.js';
/** Bump when the on-disk shape changes; older files are ignored, not migrated. */
export declare const CACHE_VERSION = 1;
/**
 * Resolve the DSH home directory.
 *
 * `$DSH_HOME` wins; otherwise `~/.dsh`, matching the harness default.
 *
 * @returns Absolute path of the DSH home directory.
 */
export declare function resolveDshHome(): string;
/**
 * Absolute path of the metadata cache file.
 *
 * @returns The cache path.
 */
export declare function metadataCachePath(): string;
/**
 * Read the cache from disk.
 *
 * Every failure path returns `null` rather than throwing: a corrupt or
 * unreadable cache must degrade to "search is empty until something connects",
 * never to a failed plugin load.
 *
 * A single unusable entry is dropped on its own instead of voiding the file:
 * one server's stale catalog is no reason to re-fetch every other server's, and
 * the registry reads this object during construction, where an exception is the
 * plugin load itself.
 *
 * @returns The parsed cache, or `null` when absent, unreadable, or malformed.
 */
export declare function loadMetadataCache(): MetadataCache | null;
/**
 * Write the cache to disk atomically.
 *
 * Writes a sibling temporary file and renames it over the target so a crash
 * mid-write cannot leave a truncated cache behind.
 *
 * @param cache - The cache to persist.
 */
export declare function saveMetadataCache(cache: MetadataCache): void;
/**
 * Hash the transport-relevant part of a server entry.
 *
 * Deliberately excludes presentation and lifecycle fields (`idleTimeout`,
 * `directTools`, `includeTools`, `excludeTools`, `searchKeywords`, `disabled`):
 * changing how tools are *presented* must not throw away a perfectly good
 * catalog, while changing how the server is *reached* must.
 *
 * This exclusion is only sound because the cached catalog holds the server's
 * **full** tool list and `includeTools`/`excludeTools` are applied when the
 * cache is read. If a filtered list were ever stored, dropping a field from
 * this hash would turn a filter into a permanent, uninvalidateable deletion.
 *
 * @param entry - The configured server entry.
 * @returns A stable hex digest.
 */
export declare function computeConfigHash(entry: ServerEntry): string;
/**
 * Whether a cached entry still describes the configured server.
 *
 * @param cached - The cached entry, when one exists.
 * @param entry - The current configuration.
 * @param maxAgeMs - Age bound; defaults to seven days.
 * @param now - Current epoch milliseconds, injectable for tests.
 * @returns Whether the cached catalog may be trusted.
 */
export declare function isCacheEntryValid(cached: ServerCacheEntry | undefined, entry: ServerEntry, maxAgeMs?: number, now?: number): cached is ServerCacheEntry;
/**
 * Build a fresh cache entry from a live fetch.
 *
 * @param entry - The server the tools came from.
 * @param tools - The server's full tool list with names applied. Must NOT be
 *   `includeTools`/`excludeTools`-filtered: read-side filtering is what keeps a
 *   filter change from becoming a permanent deletion.
 * @param instructions - The server's own instructions, when published.
 * @param now - Current epoch milliseconds.
 * @returns The entry to store.
 */
export declare function buildCacheEntry(entry: ServerEntry, tools: ToolMetadata[], instructions: string | undefined, now?: number): ServerCacheEntry;
//# sourceMappingURL=metadata-cache.d.ts.map