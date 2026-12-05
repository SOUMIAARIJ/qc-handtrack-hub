// MediaPipe Hands 21-keypoint topology (normalized 0..100 viewBox coords).
// Shows the actual landmarks the games read: wrist (0), thumb tip (4), index tip (8).
const POINTS = [
  [50, 88], // 0 wrist
  [31, 74], [21, 60], [14, 47], [10, 36], // 1-4 thumb
  [34, 48], [30, 32], [28, 20], [27, 10], // 5-8 index
  [48, 45], [47, 28], [47, 16], [47, 7], // 9-12 middle
  [61, 48], [63, 33], [64, 22], [65, 13], // 13-16 ring
  [73, 55], [78, 43], [81, 34], [83, 27], // 17-20 pinky
];

const BONES = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

export default function HandTrackingDiagram({ pinchLabel = "Pinch (4 ↔ 8)" }) {
  const [tx, ty] = POINTS[4];
  const [ix, iy] = POINTS[8];
  return (
    <svg
      viewBox="-8 -8 124 112"
      role="img"
      aria-label={`21 hand landmarks tracked on-device; ${pinchLabel}`}
      className="w-full max-w-[340px] h-auto"
    >
      <g stroke="#00fff2" strokeOpacity="0.45" strokeWidth="1.2" fill="none">
        {BONES.map(([a, b]) => (
          <line key={`${a}-${b}`} x1={POINTS[a][0]} y1={POINTS[a][1]} x2={POINTS[b][0]} y2={POINTS[b][1]} />
        ))}
      </g>
      {/* Pinch distance between thumb tip (4) and index tip (8) */}
      <line x1={tx} y1={ty} x2={ix} y2={iy} stroke="#ff4d94" strokeWidth="1.5" strokeDasharray="3 2" />
      {POINTS.map(([x, y], i) => {
        const hot = i === 4 || i === 8;
        return (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={hot ? 3.2 : 1.9}
            fill={hot ? "#ff4d94" : "#050505"}
            stroke={hot ? "#ff4d94" : "#00fff2"}
            strokeWidth="1.2"
          />
        );
      })}
      <g fontFamily="ui-monospace, monospace" fontSize="5.5" fill="#ffffff" fontWeight="700">
        <text x={tx - 6} y={ty + 2} textAnchor="end">4</text>
        <text x={ix - 4} y={iy - 2} textAnchor="end">8</text>
        <text x={POINTS[0][0]} y={POINTS[0][1] + 8} textAnchor="middle" fill="#9ca3af">0</text>
      </g>
    </svg>
  );
}
