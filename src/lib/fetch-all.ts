type Page<T> = { data: T[] | null; error: { message: string } | null; count: number | null };

const ATTEMPTS = 3;

// The database hands back at most 1,000 rows per request and says nothing
// about the rest, so a long period quietly loses its oldest visits. This
// asks for the total with the first page, then gets the remaining pages
// side by side.
//
// `page` must request `count: "exact"` and a stable order. A row added
// between requests pushes the others along by one: one row then comes back
// twice, and the last one can fall off the end. So repeats are dropped, and
// if that leaves fewer rows than there were, everything is read again.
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

  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const first = await read(0, 999);
    const size = first.rows.length;
    if (size === 0 || first.count <= size) return first.rows;

    const starts = Array.from({ length: Math.ceil(first.count / size) - 1 }, (_, i) => (i + 1) * size);
    const rest = await Promise.all(starts.map((from) => read(from, from + size - 1)));

    const byId = new Map(first.rows.map((row) => [row.id, row]));
    for (const { rows } of rest) {
      for (const row of rows) if (!byId.has(row.id)) byId.set(row.id, row);
    }
    if (byId.size >= first.count) return [...byId.values()];
  }
  throw new Error("Could not load every row: the list kept changing while it was being read");
}
