export interface SearchIndex {
  terms: Map<string, number[]>;
}

const WORDS = ['tent', 'pack', 'boot', 'stove', 'lamp', 'rope', 'map', 'jacket', 'glove', 'pole'];

/** Builds an inverted index over 1,000,000 generated product descriptions, synchronously. */
export function buildSearchIndex(): SearchIndex {
  const terms = new Map<string, number[]>();
  for (let id = 0; id < 1_000_000; id++) {
    const description = `${WORDS[id % 10]} ${WORDS[(id * 7) % 10]} model ${id.toString(36)}`;
    for (const word of description.toLowerCase().split(' ')) {
      const ids = terms.get(word) ?? [];
      ids.push(id);
      terms.set(word, ids);
    }
  }
  return { terms };
}
