/** The VIP gem: a flat gold gem with facets, the same one that sits by a VIP player's name in the bar. */
export function Gem({ size = 18, title = 'VIP' }: { size?: number; title?: string }) {
  return (
    <svg className="inline-block align-[-0.15em]" viewBox="0 0 32 32" width={size} height={size} role="img" aria-label={title}>
      <title>{title}</title>
      <polygon points="8,5 24,5 30,13 16,29 2,13" fill="#f2b630" />
      <polygon points="8,5 16,5 12,13 2,13" fill="#ffe28a" /><polygon points="16,5 24,5 30,13 20,13" fill="#ffd05a" /><polygon points="12,13 20,13 16,29" fill="#c98a12" />
      <polygon points="8,5 24,5 30,13 16,29 2,13" fill="none" stroke="#7a4d08" strokeWidth="1.4" strokeLinejoin="bevel" />
    </svg>
  );
}
