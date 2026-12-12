import { CLASS_KINDS, WEEKDAYS } from "@/lib/class-options";
import { addDays, formatMonthDay } from "@/lib/dates";
import type { WeekBlock } from "@/lib/timetable";

const HOUR_HEIGHT = 48; // 1시간 높이(px)
const DEFAULT_START_HOUR = 8; // 격자 기본 범위 08:00~22:00 (D10)
const DEFAULT_END_HOUR = 22;

const toMinutes = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};
const kindLabel = (kind: WeekBlock["kind"]) =>
  CLASS_KINDS.find((k) => k.value === kind)?.label ?? "";

// 겹친 블록은 나란히 놓아 각각 보이고 누를 수 있게 한다 (F3)
function layoutDay(blocks: WeekBlock[]) {
  const sorted = [...blocks].sort(
    (a, b) => toMinutes(a.start) - toMinutes(b.start) || toMinutes(b.end) - toMinutes(a.end),
  );
  const placed: { block: WeekBlock; lane: number; lanes: number }[] = [];
  let cluster: typeof placed = [];
  let clusterEnd = -1;
  const laneEnds: number[] = [];

  const closeCluster = () => {
    const lanes = Math.max(1, ...cluster.map((p) => p.lane + 1));
    for (const p of cluster) p.lanes = lanes;
    cluster = [];
    laneEnds.length = 0;
  };

  for (const block of sorted) {
    const start = toMinutes(block.start);
    if (start >= clusterEnd) closeCluster();
    let lane = laneEnds.findIndex((end) => end <= start);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = toMinutes(block.end);
    clusterEnd = Math.max(clusterEnd, toMinutes(block.end));
    const p = { block, lane, lanes: 1 };
    placed.push(p);
    cluster.push(p);
  }
  closeCluster();
  return placed;
}

// 반영 완료는 표시하지 않고, 반영 중·실패만 작게 붙인다 (S8)
function syncText(sync: WeekBlock["sync"]) {
  if (sync === "pending" || sync === "syncing") return "반영 중";
  if (sync === "failed") return "실패";
  return null;
}

export function WeekGrid({
  weekMonday,
  blocks,
  today,
  showSync,
}: {
  weekMonday: string;
  blocks: WeekBlock[];
  today: string;
  showSync: boolean; // 캘린더가 연결된 경우에만 반영 상태를 보여준다
}) {
  // 범위 밖 회차가 있으면 격자를 넓힌다 (D10)
  const startHour = Math.min(
    DEFAULT_START_HOUR,
    ...blocks.map((b) => Math.floor(toMinutes(b.start) / 60)),
  );
  const endHour = Math.max(
    DEFAULT_END_HOUR,
    ...blocks.map((b) => Math.ceil(toMinutes(b.end) / 60)),
  );
  const hours = Array.from(
    { length: endHour - startHour },
    (_, i) => startHour + i,
  );
  const height = (endHour - startHour) * HOUR_HEIGHT;
  const topOf = (time: string) =>
    ((toMinutes(time) - startHour * 60) / 60) * HOUR_HEIGHT;

  return (
    // 휴대폰 폭에서는 좌우로 스크롤한다
    <div data-testid="week-grid-scroll" className="mt-4 overflow-x-auto">
      <div className="grid min-w-[640px] grid-cols-[3rem_repeat(7,minmax(0,1fr))] text-xs">
        <div />
        {WEEKDAYS.map((w, i) => {
          const date = addDays(weekMonday, i);
          return (
            <div
              key={w.value}
              className={`border-b border-zinc-300 py-1 text-center font-medium ${
                date === today ? "text-blue-700" : ""
              }`}
            >
              {w.label} {formatMonthDay(date)}
            </div>
          );
        })}

        <div className="relative" style={{ height }}>
          {hours.map((h) => (
            <div
              key={h}
              className="absolute right-1 -translate-y-1/2 text-zinc-500"
              style={{ top: (h - startHour) * HOUR_HEIGHT }}
            >
              {String(h).padStart(2, "0")}:00
            </div>
          ))}
        </div>

        {WEEKDAYS.map((w) => (
          <div
            key={w.value}
            data-testid="day-column"
            data-weekday={w.value}
            className="relative border-l border-zinc-200"
            style={{
              height,
              backgroundImage: `repeating-linear-gradient(to bottom, rgb(228 228 231) 0 1px, transparent 1px ${HOUR_HEIGHT}px)`,
            }}
          >
            {layoutDay(blocks.filter((b) => b.weekday === w.value)).map(
              ({ block, lane, lanes }) => (
                <div
                  key={block.id}
                  data-testid="session-block"
                  data-weekday={block.weekday}
                  data-start={block.start}
                  data-end={block.end}
                  className={`absolute overflow-hidden rounded border border-zinc-500 bg-white p-1 leading-tight dark:bg-zinc-900 ${
                    block.status === "cancelled" ? "opacity-60" : ""
                  }`}
                  style={{
                    top: topOf(block.start),
                    height: Math.max(topOf(block.end) - topOf(block.start), 18),
                    left: `calc(${(lane / lanes) * 100}% + 2px)`,
                    width: `calc(${100 / lanes}% - 4px)`,
                  }}
                >
                  <div className="font-medium">
                    {block.name} · {kindLabel(block.kind)}
                    {block.status === "cancelled" && " · 휴강"}
                  </div>
                  <div className="text-zinc-600">
                    {block.start}~{block.end}
                  </div>
                  {showSync && syncText(block.sync) && (
                    <div
                      data-testid="block-sync"
                      className={`text-[10px] ${
                        block.sync === "failed" ? "text-red-700" : "text-zinc-500"
                      }`}
                    >
                      {syncText(block.sync)}
                    </div>
                  )}
                </div>
              ),
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
