import * as coloniaModel from '../../models/coloniaModel.js';
import { normalizeQuery } from '../../models/coloniaModel.js';
import { findCandidates } from './nominatim.js';

// Search box of the app's map: registered colonias first (tolerant to typos, so "Santa
// Catalina" finds "Santa Catarina"), then real places of the city from OpenStreetMap
// (findCandidates: Nominatim with its usage policy, cache and the map's bounding box).

const MAX_RESULTS = 8;
const MIN_SIMILARITY = 0.75;
// Nominatim only from 3 letters, so each keystroke of a short word does not reach it.
const OSM_MIN_LENGTH = 3;

const words = (text) =>
  normalizeQuery(text)
    .split(/[\s,.-]+/)
    .filter(Boolean);

/** Levenshtein distance (small strings: colonia names). */
function distance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const current = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[b.length];
}

/** 0–1: how well a typed word matches a word of the name (prefix counts as a full match). */
function wordSimilarity(typed, word) {
  if (word.startsWith(typed)) return 1;
  const target = word.slice(0, Math.max(typed.length, Math.min(word.length, typed.length + 1)));
  return 1 - distance(typed, target) / Math.max(typed.length, target.length);
}

/** 0–1: every typed word against the best word of the name, averaged. */
export function similarity(query, name) {
  const typed = words(query);
  const nameWords = words(name);
  if (typed.length === 0 || nameWords.length === 0) return 0;
  if (normalizeQuery(name).includes(normalizeQuery(query))) return 1;
  const total = typed.reduce(
    (sum, word) => sum + Math.max(...nameWords.map((nameWord) => wordSimilarity(word, nameWord))),
    0,
  );
  return total / typed.length;
}

/** "Centro, Huauchinango, Puebla, 73160, México" → "Centro, Huauchinango". */
const shortLabel = (label) =>
  String(label ?? '')
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part && !/^\d+$/.test(part))
    .slice(0, 2)
    .join(', ');

/**
 * Suggestions for the map's search: [{ id, name, label, source: 'colonia' | 'place',
 * coloniaId?, center: { lng, lat } }], registered colonias first.
 */
export async function searchPlaces(query) {
  const registered = (await coloniaModel.listActive())
    .map((colonia) => ({ colonia, score: similarity(query, colonia.name) }))
    .filter(({ score }) => score >= MIN_SIMILARITY)
    .sort((a, b) => b.score - a.score)
    .map(({ colonia }) => ({
      id: `colonia/${colonia.id}`,
      name: colonia.name,
      label: colonia.name,
      source: 'colonia',
      coloniaId: colonia.id,
      center: colonia.centroid
        ? { lng: colonia.centroid.coordinates[0], lat: colonia.centroid.coordinates[1] }
        : null,
    }));

  let places = [];
  if (normalizeQuery(query).length >= OSM_MIN_LENGTH) {
    try {
      places = (await findCandidates(query))
        .filter((candidate) => candidate.type !== 'street')
        .map((candidate) => ({
          id: candidate.id,
          name: shortLabel(candidate.label).split(',')[0],
          label: shortLabel(candidate.label),
          source: 'place',
          center: { lng: candidate.center[0], lat: candidate.center[1] },
        }));
    } catch {
      // OpenStreetMap unavailable: the registered colonias are still offered.
    }
  }
  const known = new Set(registered.map((item) => normalizeQuery(item.name)));
  const extra = places.filter((place) => !known.has(normalizeQuery(place.name)));
  return [...registered, ...extra].slice(0, MAX_RESULTS);
}
