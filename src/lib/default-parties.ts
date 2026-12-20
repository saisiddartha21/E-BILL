// Default supplier/customer names that must always appear in dropdowns,
// even before they exist in the database (requested by the client).
export const DEFAULT_PARTY_NAMES = [
  'Prince Pipes and Fittings Limited',
  'Balaji Sales Agency',
  'Surya Sales Corporation',
] as const;

export const normalizePartyName = (name: string) =>
  name.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Merge DB parties with the defaults (defaults get a `default:` id until saved). */
export function withDefaultParties<T extends { id: string; name: string }>(parties: T[]): T[] {
  const seen = new Set(parties.map((p) => normalizePartyName(p.name)));
  const missing = DEFAULT_PARTY_NAMES.filter((n) => !seen.has(normalizePartyName(n))).map(
    (name) => ({ id: `default:${name}`, name } as T)
  );
  return [...missing, ...parties];
}

export const isDefaultPartyId = (id: string) => id.startsWith('default:');
export const defaultPartyName = (id: string) => id.replace(/^default:/, '');
