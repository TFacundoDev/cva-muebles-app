/**
 * Finds which published products are newer than the edited one. The public list has no
 * creation dates, but each of its groups (featured and the rest) is sorted newest first,
 * so a binary search needs only a few date lookups.
 *
 * @param catalog - Published products in API order.
 * @param self - Identifier and creation date of the edited product.
 * @param createdAtOf - Reads the creation date of another product.
 * @returns Identifiers of the products created after the edited one.
 */
export async function findNewerIds(
  catalog: { id: string; featured: boolean }[],
  self: { id: string; createdAt: string },
  createdAtOf: (id: string) => Promise<string>,
): Promise<string[]> {
  const newer = await Promise.all(
    [true, false].map(async (featured) => {
      const group = catalog.filter((item) => item.featured === featured && item.id !== self.id);
      let low = 0;
      let high = group.length;
      while (low < high) {
        const middle = Math.floor((low + high) / 2);
        if ((await createdAtOf(group[middle].id)) > self.createdAt) low = middle + 1;
        else high = middle;
      }
      return group.slice(0, low).map((item) => item.id);
    }),
  );
  return newer.flat();
}
