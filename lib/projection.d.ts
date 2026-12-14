/**
 * The one renderer for a projected MCP tool result.
 *
 * Two callers need this text and neither may own it: the proxy tool, which
 * fronts every MCP server, and a promoted native tool, which the model calls
 * directly. Each used to carry a private copy of the same logic, and the copies
 * drifted — the native one dropped `structuredContent` entirely, so a tool that
 * answers with structured content and no text block read as "returned no
 * content" once it was promoted and as JSON while it stayed behind the proxy.
 * Which answer the model got depended on a configuration flag rather than on the
 * server.
 *
 * One implementation, one answer. A caller that needs different text has to
 * change it here, where the other path sees the change too.
 *
 * @module dsh-mcp-lazy/projection
 */
import type { ProjectedBlock } from './types.js';
/**
 * Render one projected block as a line of text.
 *
 * Anything this gateway cannot forward verbatim — image, audio — is reported as
 * metadata instead of being dropped: saying what arrived and how large it was is
 * what lets the model ask for another route, while a silent removal reads as an
 * empty answer.
 *
 * @param block - The projected block.
 * @returns One line of text.
 */
export declare function renderBlock(block: ProjectedBlock): string;
/**
 * Render one MCP tool result.
 *
 * A server-reported error is surfaced as an error, not a success: the call
 * happened, and pretending otherwise would teach the model the wrong lesson.
 * The proxy has always rendered that case from the text blocks alone, with
 * `(no detail)` when there are none; that is kept here rather than quietly
 * changed, because this function's job is to end the divergence between the two
 * paths, not to pick a third answer.
 *
 * @param toolName - The tool that ran, for the header.
 * @param result - The live result.
 * @returns Text for the model.
 */
export declare function renderToolResult(toolName: string, result: unknown): string;
//# sourceMappingURL=projection.d.ts.map