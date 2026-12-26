import { getSkyProgress, type DayPart } from "@/src/lib/day-parts";

const CENTER_X = 232;
const HORIZON_Y = 172;
const RADIUS_X = 160;
/** Low, to leave room for the stations below. */
const RADIUS_Y = 74;
/** Keeps the sun and moon, drawn 52 wide, clear of the hour labels. */
const LIGHT_SCALE = 0.7;

const DAY_HOURS = [4, 6, 8, 10, 12, 14, 16, 18, 20];
const NIGHT_HOURS = [20, 22, 0, 2, 4];

/** A point `offset` outside the arc, `progress` (0-1) of the way along it. */
function arcPoint(progress: number, offset = 0) {
  const cos = -Math.cos(Math.PI * progress);
  const sin = Math.sin(Math.PI * progress);
  // Outwards is at a right angle to the ellipse, not straight from its centre.
  const length = Math.hypot(cos / RADIUS_X, sin / RADIUS_Y);
  // Rounded so the server and the browser draw exactly the same markup.
  const round = (value: number) => Math.round(value * 10) / 10;
  return {
    x: round(CENTER_X + RADIUS_X * cos + (offset * cos) / RADIUS_X / length),
    y: round(HORIZON_Y - RADIUS_Y * sin - (offset * sin) / RADIUS_Y / length),
  };
}

function hourLabel(hour: number) {
  return `${hour % 12 || 12} ${hour < 12 ? "am" : "pm"}`;
}

type LightProps = DayPart["light"] & { fill: string };

function Sun({ center, edge, fill }: LightProps) {
  return (
    <>
      <circle r="26" fill={center} opacity="0.25" />
      {Array.from({ length: 12 }, (_, index) => (
        <path
          key={index}
          d={index % 2 ? "M-2.6 -17.5L0 -23L2.6 -17.5Z" : "M-3.4 -17.5L0 -27L3.4 -17.5Z"}
          transform={`rotate(${index * 30})`}
          fill={edge}
        />
      ))}
      <circle r="15.5" fill={fill} />
    </>
  );
}

function Moon({ center, edge, fill }: LightProps) {
  return (
    <>
      <circle r="25" fill={center} opacity="0.14" />
      <circle r="16" fill={fill} />
      <g fill={edge} opacity="0.7">
        <circle cx="-5" cy="-5" r="3.6" />
        <circle cx="5.5" cy="2" r="2.8" />
        <circle cx="-3" cy="7" r="2.2" />
      </g>
    </>
  );
}

interface SkyProps {
  part: DayPart | null;
  minutes: number | null;
  className?: string;
}

/**
 * The sky over the home page: the sun crosses it from 4 am to 8 pm and the
 * moon from 8 pm to 4 am. `minutes` is the time of day to show, counted
 * from midnight; null (time unknown, on the server) leaves the sky empty.
 */
export function SkyArc({ part, minutes, className = "" }: SkyProps) {
  const isNight = part?.id === "night";
  const hours = isNight ? NIGHT_HOURS : DAY_HOURS;
  const position =
    part && minutes !== null
      ? arcPoint(getSkyProgress(minutes, isNight))
      : null;

  return (
    <svg
      aria-hidden
      viewBox="-14 48 492 134"
      className={`mx-auto w-full max-w-80 shrink-0 lg:mx-0 lg:w-80 ${className}`}
    >
      <path
        d={`M${CENTER_X - RADIUS_X} ${HORIZON_Y}A${RADIUS_X} ${RADIUS_Y} 0 0 1 ${CENTER_X + RADIUS_X} ${HORIZON_Y}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeDasharray="3 8"
      />
      <path
        d={`M${CENTER_X - RADIUS_X - 20} ${HORIZON_Y}H${CENTER_X + RADIUS_X + 20}`}
        stroke="currentColor"
        strokeWidth="2"
      />
      {hours.map((hour) => {
        const progress = getSkyProgress(hour * 60, isNight);
        const mark = arcPoint(progress);
        const label = arcPoint(progress, 36);
        const side = Math.abs(label.x - CENTER_X) < 5 ? 0 : label.x - CENTER_X;
        return (
          <g key={hour} fill="currentColor">
            <circle cx={mark.x} cy={mark.y} r="3.5" />
            <text
              x={label.x}
              y={label.y}
              dominantBaseline="central"
              textAnchor={side === 0 ? "middle" : side < 0 ? "end" : "start"}
              fontSize="17"
              fontWeight="500"
            >
              {hourLabel(hour)}
            </text>
          </g>
        );
      })}
      {part && position ? (
        <>
          <defs>
            <radialGradient id="sky-light" cx="0.4" cy="0.35" r="0.7">
              <stop offset="0" stopColor={part.light.center} />
              <stop offset="1" stopColor={part.light.edge} />
            </radialGradient>
            {/* Below the horizon the sun is out of sight. */}
            <clipPath id="sky-above-horizon">
              <path d={`M0 -40H464V${HORIZON_Y - 1}H0Z`} />
            </clipPath>
          </defs>
          <g clipPath="url(#sky-above-horizon)">
            <g data-sky-light transform={`translate(${position.x} ${position.y}) scale(${LIGHT_SCALE})`}>
              {isNight ? <Moon {...part.light} fill="url(#sky-light)" /> : <Sun {...part.light} fill="url(#sky-light)" />}
            </g>
          </g>
        </>
      ) : null}
    </svg>
  );
}
