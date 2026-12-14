/**
 * Browser half of dsh-mcp-lazy.
 *
 * The gateway is host-only: its one tool is registered on the Host side and
 * has no sidebar entry, settings section, or per-session UI. This bundle only
 * exists so the package carries the client identity the plugin host expects;
 * it registers nothing and has no side effects.
 */
window.__ModuleLoader__.load({
  id: 'dsh-mcp-lazy',
  factory: () => {
    function apply() {}
    return { inject: [], apply }
  },
})
