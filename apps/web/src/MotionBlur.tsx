/** Blurs up and down only, which CSS blur() cannot. style.css puts these on whatever is moving fast. The tiles are drawn about five times larger than they are shown, so theirs is larger. */
const BLURS = { 'blur-soft': 2.5, 'blur-fast': 6, 'blur-tile': 24 };

export const MotionBlur = () => (
  <svg className="blurs" width={0} height={0} aria-hidden="true">
    {Object.entries(BLURS).map(([id, amount]) => (
      <filter key={id} id={id} x="-15%" y="-50%" width="130%" height="200%" colorInterpolationFilters="sRGB">
        <feGaussianBlur stdDeviation={`0 ${amount}`} />
      </filter>
    ))}
  </svg>
);
