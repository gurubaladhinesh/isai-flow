import type { Festival } from "@/src/lib/festivals";

const WAVE = [14, 26, 18, 38, 52, 34, 66, 84, 56, 98, 70, 110, 78, 96, 60, 82, 48, 64, 36, 50, 24, 32, 16];

/** Sound bars, for musicians. */
function Wave() {
  return WAVE.map((height, index) => (
    <rect
      key={index}
      x={52 + index * 16}
      y={115 - height / 2}
      width="8"
      height={height}
      rx="4"
      fill={index % 3 ? "#8fb8ff" : "#ffd166"}
    />
  ));
}

/** Two jointed stalks, with leaves growing from the upper joints. */
function Sugarcane({ x, flip = false }: { x: number; flip?: boolean }) {
  return (
    <g transform={`translate(${x} 0) scale(${flip ? -1 : 1} 1)`} fill="none">
      {[
        { left: -9, tilt: -7 },
        { left: 9, tilt: 5 },
      ].map(({ left, tilt }) => (
        <g key={left} transform={`rotate(${tilt} ${left} 173) translate(${left} 0)`}>
          <path
            d="M0 74Q2 60 12 50M0 74Q-3 60 -10 52M0 92Q12 84 17 68M0 108Q-13 100 -18 84"
            stroke="#3f7d33"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path d="M0 72V173" stroke="#8a4a63" strokeWidth="9" />
          <path d="M0 88V173" stroke="#f3d9a4" strokeWidth="9" strokeDasharray="2.5 15" />
        </g>
      ))}
    </g>
  );
}

/** A pot of Pongal boiling over, before the sun and between sugarcanes. */
function PongalPot() {
  return (
    <>
      <circle cx="232" cy="98" r="44" fill="#f28c1e" />
      <Sugarcane x={132} />
      <Sugarcane x={332} flip />
      <path d="M194 114H270C288 140 272 174 232 174S176 140 194 114Z" fill="#b5532a" />
      <path
        d="M188 110Q198 90 212 100Q228 82 242 100Q260 86 276 108Q272 120 260 116V132Q254 140 249 130V117H194Q188 116 188 110Z"
        fill="#fffaf0"
      />
      <path d="M190 146H274" stroke="#ffe08a" strokeWidth="4" strokeDasharray="6 7" />
      <path d="M72 174H392" stroke="currentColor" strokeWidth="2" />
    </>
  );
}

/**
 * The festival's drawing, in place of the sky (SkyArc). It is smaller on
 * phones, to make up for the line with the share link.
 */
export function FestivalArt({
  art,
  className = "",
}: {
  art: Festival["art"];
  className?: string;
}) {
  return (
    <svg
      aria-hidden
      viewBox="-14 48 492 134"
      className={`mx-auto w-full max-w-40 shrink-0 sm:max-w-80 lg:mx-0 lg:w-80 ${className}`}
    >
      {art === "wave" ? <Wave /> : <PongalPot />}
    </svg>
  );
}
