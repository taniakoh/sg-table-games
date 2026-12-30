/** Real orders at a kopitiam. Keep them short: on a small phone held sideways the name shares its line with the buttons. */
export const ORDERS = [
  'Kopi O', 'Kopi C', 'Kopi Gao', 'Kopi Peng', 'Kopi Siew Dai', 'Kopi O Kosong', 'Teh O', 'Teh C Peng',
  'Teh Peng', 'Teh Tarik', 'Teh Halia', 'Yuan Yang', 'Tak Giu', 'Bandung', 'Barley Peng', 'Kaya Toast',
];

/** Picks by the table's ID, so that everyone at a table sees the same name, and still does after a reload. */
export function tableName(tableId: string): string {
  let hash = 0;
  for (const c of tableId) hash = (Math.imul(hash, 31) + c.charCodeAt(0)) >>> 0;
  return ORDERS[hash % ORDERS.length];
}
