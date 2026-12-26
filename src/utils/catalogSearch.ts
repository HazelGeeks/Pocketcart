const RECENT_SEARCH_LIMIT = 10;

export function cleanSearch(value: string) {
  return value.trim().replace(/\s+/g, " ").slice(0, 80);
}

export function normalizeRecentSearches(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.filter((entry): entry is string => typeof entry === "string")
    .map(cleanSearch).filter((entry) => {
      const key = entry.toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    }).slice(0, RECENT_SEARCH_LIMIT);
}

export function reversedSearch(value: string): string | null {
  const words = cleanSearch(value).split(" ");
  // Don't reinterpret product codes, quantities or a selected full product name.
  if (words.length < 2 || !words.every((word) => /^\p{L}+$/u.test(word))) return null;
  const reversed = words.reverse().join(" ");
  return reversed.toLowerCase() === value.toLowerCase() ? null : reversed;
}

function completePhrase(value: string) {
  if (value.length > 80 || /[,/-]$/.test(value)) return false;
  let depth = 0;
  for (const char of value) {
    if (char === "(") depth++;
    if (char === ")" && --depth < 0) return false;
  }
  return depth === 0;
}

export function searchSuggestions(names: string[], query: string): string[] {
  const term = cleanSearch(query).toLowerCase();
  if (!term) return [];
  const alternate = reversedSearch(term);
  const match = names.some((name) => name.toLowerCase().includes(term)) ? term : alternate;
  if (!match) return [];
  const phrases: string[] = [];
  const fullNames: string[] = [];
  for (const raw of names) {
    const name = raw.trim().replace(/\s+/g, " ");
    if (!name.toLowerCase().includes(match)) continue;
    const words = name.split(" ");
    for (let i = 0; i < words.length; i++) {
      const phrase = words.slice(i, i + Math.max(2, match.split(" ").length)).join(" ");
      if (phrase.toLowerCase().startsWith(match)) {
        if (words[i].toLowerCase().startsWith(match)) phrases.push(words[i]);
        // Never offer a partial quantity such as "Milk (400" or "Milk 400".
        if (!/\s\d+(?:\.\d+)?$/.test(phrase)) phrases.push(phrase);
      }
    }
    fullNames.push(name);
  }
  const exact = phrases.filter((phrase) => phrase.toLowerCase() === match);
  return normalizeRecentSearches([...exact, ...fullNames, ...phrases].filter(completePhrase)).slice(0, 8);
}

const GROCERY_CATEGORIES = ["produce", "dairy", "eggs", "meat", "seafood", "bakery", "rice & grains"];
const HOUSEHOLD = /^(?:accessories|appliance|beauty|electronics|fitness|furniture|hair care|home|household|houseware|office|personal care)$/i;

export function categoryPriority(category: string) {
  const priority = GROCERY_CATEGORIES.indexOf(category.toLowerCase());
  if (priority >= 0) return priority;
  return HOUSEHOLD.test(category) ? 20 : 10;
}

type SearchRow = {
  english_name: string | null;
  korean_name: string;
  category: string;
  preferred_store_id: string | null;
  current_price: number | null;
};

function nameRank(value: string, query: string) {
  const name = value.trim().toLowerCase();
  if (name === query) return 0;
  if (name.startsWith(query + " (")) return 1;
  if (name.startsWith(query + " ") || name.endsWith(" " + query)) return 2;
  if ((" " + name + " ").includes(" " + query + " ")) return 3;
  if (name.includes(query)) return 4;
  return 5;
}

export function prioritizeCatalog<T extends SearchRow>(rows: T[], search: string): T[] {
  const query = search.toLowerCase();
  const score = (row: T) => {
    const category = categoryPriority(row.category);
    if (!query) return row.current_price != null ? -1 : category;
    const match = Math.min(nameRank(row.english_name ?? "", query), nameRank(row.korean_name, query));
    return match * 30 + category;
  };
  // Preserve the server's price order for equal relevance and keep favorite stores first.
  return rows.slice().sort((a, b) =>
    Number(Boolean(b.preferred_store_id)) - Number(Boolean(a.preferred_store_id)) || score(a) - score(b));
}
