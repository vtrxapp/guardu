type Page<T> = { data: T[] | null; error: { message: string } | null; count: number | null };

// The database hands back at most 1,000 rows per request and says nothing
// about the rest, so a long period quietly loses its oldest visits. This
// asks for the total with the first page, then gets the remaining pages
// side by side.
//
// `page` must request `count: "exact"` and a stable order. A row added
// between requests pushes the others along by one, so rows can repeat
// across pages but never go missing - hence the de-duplication.
export async function fetchAll<T extends { id: string }>(
  page: (from: number, to: number) => PromiseLike<Page<T>>,
): Promise<T[]> {
  const read = async (from: number, to: number) => {
    const { data, error, count } = await page(from, to);
    // Throwing matters: half a list presented as the whole one is worse
    // than an error.
    if (error) throw new Error(`Could not load every row: ${error.message}`);
    return { rows: data ?? [], count: count ?? 0 };
  };

  const first = await read(0, 999);
  const size = first.rows.length;
  if (size === 0 || first.count <= size) return first.rows;

  const starts = Array.from({ length: Math.ceil(first.count / size) - 1 }, (_, i) => (i + 1) * size);
  const rest = await Promise.all(starts.map((from) => read(from, from + size - 1)));

  const byId = new Map(first.rows.map((row) => [row.id, row]));
  for (const { rows } of rest) {
    for (const row of rows) if (!byId.has(row.id)) byId.set(row.id, row);
  }
  return [...byId.values()];
}
