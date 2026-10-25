/** Pages a list that is already in memory (fleet-sized lists): { items, page, pageSize, total }. */
export function paginate(all, { page = 1, pageSize = 25 } = {}) {
  const start = (page - 1) * pageSize;
  return { items: all.slice(start, start + pageSize), page, pageSize, total: all.length };
}
