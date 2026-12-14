/**
 * Weighted search ranking for `mcp({ search })`.
 *
 * The scoring model is ported from `pi-mcp-adapter` (`search-ranking.ts`): a
 * whole-field phrase hit is worth far more than a token hit buried in prose, a
 * match on a tool's own name outranks a match in its description, and a query
 * of more than two tokens is allowed to match on partial coverage so that a
 * slightly-over-specified query still finds the tool the model meant.
 *
 * Two details carry more weight than they look:
 *
 * - {@link normalizeSearchText} splits camelCase, so `getPixels` tokenizes to
 *   `get` + `pixels` and a search for `pixels` finds it. Without that split the
 *   name is one opaque token and only an exact-name query matches.
 * - Tokens that are too short to be meaningful (`MIN_STEM_LENGTH`) never
 *   stem-match, so the `s` produced by tokenizing a possessive cannot make every
 *   query starting with `s` match everything.
 *
 * Keywords supplied through `searchKeywords` participate in ranking only. They
 * are never written to a schema, a description, or the metadata cache.
 *
 * @module dsh-mcp-lazy/search-ranking
 */
import type { ServerEntry, ToolMetadata } from './types.js';
/**
 * Shortest field token allowed to stem-match a longer query token.
 *
 * Below this, a one- or two-letter fragment would match unrelated text.
 */
export declare const MIN_STEM_LENGTH = 4;
/** Relative weight of each searchable field. Declaration order is score order. */
export declare const FIELD_WEIGHTS: {
    readonly qualifiedName: 12;
    readonly originalName: 10;
    readonly server: 8;
    readonly description: 5;
    readonly keywords: 5;
};
/** One searchable field of a tool. */
export type SearchField = keyof typeof FIELD_WEIGHTS;
/** One candidate tool prepared for scoring. */
export interface ToolDocument {
    serverName: string;
    tool: ToolMetadata;
    /** Lower-cased qualified name, for deterministic tie-breaking. */
    needle: string;
    /** Normalized fields in {@link FIELD_WEIGHTS} order. */
    fields: ToolDocumentField[];
    /** Tokens of the qualified name, for the first-token bonus. */
    nameTokens: string[];
    /** Whole keyword phrases, for phrase-level matching. */
    keywordPhrases: string[];
    /** Tokens across every keyword phrase. */
    keywordTokens: string[];
}
/** One normalized searchable field. */
export interface ToolDocumentField {
    field: SearchField;
    /** Normalized whole field, for phrase comparison. */
    value: string;
    /** Normalized tokens of the field. */
    tokens: string[];
}
/** One scored match. */
export interface RankedToolMatch {
    serverName: string;
    tool: ToolMetadata;
    score: number;
}
/**
 * Normalize text for matching: split camelCase, lower-case, collapse runs of
 * punctuation into single spaces.
 *
 * The camelCase split runs first and before lower-casing, because the boundary
 * it looks for (`aB`) is destroyed by lower-casing. Punctuation handling stays
 * Unicode-aware rather than ASCII-only, so a tool name written in a non-Latin
 * script still tokenizes instead of vanishing.
 *
 * @param value - Raw text.
 * @returns Normalized text with single spaces between tokens.
 */
export declare function normalizeSearchText(value: string): string;
/**
 * Split text into normalized tokens.
 *
 * @param value - Raw text.
 * @returns The token list, empty when the text has no word characters.
 */
export declare function tokenize(value: string): string[];
/**
 * Build the searchable document for one tool.
 *
 * @param serverName - The owning server's name.
 * @param tool - The tool metadata.
 * @param entry - The server entry, for `searchKeywords`.
 * @returns The prepared document.
 */
export declare function buildToolDocument(serverName: string, tool: ToolMetadata, entry: Pick<ServerEntry, 'searchKeywords'>): ToolDocument;
/**
 * Score one document against a query.
 *
 * Each field contributes independently: a whole-field phrase hit scores at
 * `weight * 14`, a field that merely starts with the query at `* 9`, a
 * substring hit at `* 6`, and per query token an exact token hit at `* 4`, a
 * stem hit at `* 2`, and a raw substring hit at `* 1`.
 *
 * The document then qualifies or not — a phrase hit always qualifies, a short
 * query must match every token, and a longer query needs at least 60% coverage.
 * Requiring every token of a long query would reject tools that are plainly the
 * right answer; accepting any single token would return everything.
 *
 * @param document - The prepared document.
 * @param query - Raw query text.
 * @returns The score, or `null` when the document does not match.
 */
export declare function scoreToolMatch(document: ToolDocument, query: string): number | null;
/**
 * Rank every candidate against a query.
 *
 * Ties break on the qualified name so the same query always returns the same
 * order — a stable tool list is what keeps the proxy's own output deterministic.
 *
 * @param documents - Candidate documents.
 * @param query - Raw query text.
 * @returns Matches sorted best-first.
 */
export declare function rankToolMatches(documents: readonly ToolDocument[], query: string): RankedToolMatch[];
/** Longest regular expression accepted for `mcp({ search, regex: true })`. */
export declare const MAX_REGEX_QUERY_LENGTH = 256;
/**
 * Evaluate a regular expression against every candidate.
 *
 * The pattern comes straight from the model, so every rejection is reported as
 * a value rather than thrown, and the three ways a pattern can be refused — too
 * long, syntactically invalid, or liable to backtrack exponentially — carry
 * distinct messages the caller can show verbatim.
 *
 * @param documents - Candidate documents.
 * @param pattern - The regular expression source.
 * @returns Either the matches or the pattern error.
 */
export declare function regexToolMatches(documents: readonly ToolDocument[], pattern: string): {
    matches: RankedToolMatch[];
} | {
    error: string;
};
/**
 * Page a result list.
 *
 * @param items - The full result list.
 * @param offset - Items to skip; negative values are treated as 0.
 * @param limit - Maximum items to return.
 * @returns The page plus paging metadata for the next call.
 */
export declare function paginate<T>(items: readonly T[], offset: number, limit: number): {
    items: T[];
    total: number;
    hasMore: boolean;
    nextOffset: number | null;
};
/**
 * Suggest near-miss tool names for an unknown tool.
 *
 * Ranking reuses the normal scorer against the unmatched name, so the
 * suggestions are the tools the model most likely meant.
 *
 * @param documents - Candidate documents.
 * @param name - The name the caller asked for.
 * @param limit - Maximum suggestions.
 * @returns Suggested qualified names, best first.
 */
export declare function rankSuggestions(documents: readonly ToolDocument[], name: string, limit?: number): string[];
//# sourceMappingURL=search-ranking.d.ts.map