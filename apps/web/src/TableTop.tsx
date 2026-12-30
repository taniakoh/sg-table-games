/** The table itself: a dark rim set with mosaic chips round a terrazzo top. CSS sizes it, and everyone sits on the rim. */
export function TableTop() {
  return (
    <div className="table-top" aria-hidden="true">
      <svg>
        <rect className="rim" />
        <rect className="chips" />
        <rect className="chips amber" />
        <rect className="chips red" />
      </svg>
    </div>
  );
}
