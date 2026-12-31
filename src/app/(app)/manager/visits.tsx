import type { ReactNode } from "react";
import { Phone } from "lucide-react";
import { VisitStatus } from "@/components/visit-status";
import type { VisitMoment, VisitView } from "@/lib/gate-log";
import { keepTimesTogether } from "@/lib/visitors";

// Where they are now. When they left has its own place, so it isn't repeated here.
function Status({ visit, brief }: { visit: VisitView; brief: boolean }) {
  const detail = brief && visit.tone !== "away" ? null : visit.detail;
  return (
    <>
      <VisitStatus tone={visit.tone}>{visit.left ? "Left" : visit.status}</VisitStatus>
      {detail ? <span className="mt-1 block px-1 text-sm text-navy/65">{keepTimesTogether(detail)}</span> : null}
    </>
  );
}

function LetInTag() {
  return (
    <span className="-my-0.5 inline-block rounded-full bg-accent px-2.5 text-sm leading-6 font-semibold whitespace-nowrap text-ink">
      Let in
    </span>
  );
}

// The time the visit is sorted by stands out, so the order explains itself.
function Time({ visit, moment }: { visit: VisitView; moment: VisitMoment }) {
  return <span className={moment === (visit.left ?? visit.arrived) ? "font-semibold" : ""}>{keepTimesTogether(moment.time)}</span>;
}

function TimeCell({ visit, moment }: { visit: VisitView; moment: VisitMoment | null }) {
  if (!moment) return <span className="text-navy/65">Not logged</span>;
  return (
    <>
      <span className="flex items-center gap-1.5 whitespace-nowrap">
        {/* As wide as the longest time, so whatever follows lines up. */}
        <span className="min-w-[4.6rem]">
          <Time visit={visit} moment={moment} />
        </span>
        {moment === visit.arrived && visit.letIn ? <LetInTag /> : null}
      </span>
      {moment.day ? <span className="block text-sm text-navy/65">{moment.day}</span> : null}
    </>
  );
}

// What was arranged, under when they actually came.
function Expected({ visit }: { visit: VisitView }) {
  if (!visit.expected) return null;
  return (
    <span className="block text-sm text-navy/65">
      {keepTimesTogether(`Expected ${visit.expected}`)}
      {visit.punctuality ? (
        <>
          , <span className="whitespace-nowrap">{visit.punctuality}</span>
        </>
      ) : null}
    </span>
  );
}

function PhoneNumber({ phone }: { phone: string | null }) {
  if (!phone) return null;
  return (
    <a href={`tel:${phone}`} className="-my-2.5 inline-flex min-h-11 items-center gap-1.5 text-sm font-normal text-navy/65 hover:underline">
      <Phone className="h-3.5 w-3.5" aria-hidden="true" />
      {phone}
    </a>
  );
}

function Facts({ children }: { children: ReactNode }) {
  return <dl className="grid grid-cols-[3.75rem_minmax(0,1fr)] content-start gap-x-3 gap-y-1 tabular-nums">{children}</dl>;
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="contents">
      <dt className="text-navy/65">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function byDay(visits: VisitView[]): { day: string; visits: VisitView[] }[] {
  const days: { day: string; visits: VisitView[] }[] = [];
  for (const visit of visits) {
    if (days.at(-1)?.day === visit.day) days.at(-1)!.visits.push(visit);
    else days.push({ day: visit.day, visits: [visit] });
  }
  return days;
}

const none = <span className="font-sans text-[15px] text-navy/65">None</span>;

// Visits at the gate under the day each last changed: a table where there's
// room for one, a list of the same facts where there isn't. `brief` leaves
// out what only matters when looking into a visit.
export function Visits({ visits, brief = false }: { visits: VisitView[]; brief?: boolean }) {
  const days = byDay(visits);
  const columns = brief ? 5 : 8;
  // Eight columns only fit a laptop with a little less room between them.
  const gap = brief ? "px-4" : "px-3 first:pl-4 last:pr-4";
  const th = `${gap} py-2.5 text-left text-sm font-medium text-navy/65`;
  return (
    <>
      <table className={`hidden w-full border-separate border-spacing-0 ${brief ? "@3xl:table" : "@min-[60rem]:table"}`}>
        <thead>
          <tr>
            <th scope="col" className={th}>Visitor</th>
            <th scope="col" className={th}>House</th>
            {brief ? null : (
              <>
                <th scope="col" className={th}>Vehicle</th>
                <th scope="col" className={th}>Code</th>
              </>
            )}
            <th scope="col" className={th}>Arrived</th>
            <th scope="col" className={th}>Left</th>
            {brief ? null : <th scope="col" className={th}>Guard</th>}
            <th scope="col" className={th}>Status</th>
          </tr>
        </thead>
        {days.map(({ day, visits }) => (
          <tbody key={day}>
            <tr>
              <th scope="rowgroup" colSpan={columns} className="rounded-full bg-well px-4 py-2 text-left text-sm font-semibold">
                {day}
              </th>
            </tr>
            {visits.map((visit, i) => {
              // The day's own bar already separates the first row.
              const base = `border-navy/10 align-top text-[15px] ${gap} ${i === 0 ? "" : "border-t"}`;
              const cell = `${base} py-3`;
              return (
                <tr key={visit.id} className="transition-colors duration-150 hover:bg-navy/5">
                  <td className={`${cell} font-semibold`}>
                    {visit.name}
                    {brief ? null : (
                      <span className="block">
                        <PhoneNumber phone={visit.phone} />
                      </span>
                    )}
                  </td>
                  <td className={`${cell} min-w-28`}>{visit.house}</td>
                  {brief ? null : (
                    <>
                      <td className={`${cell} whitespace-nowrap`}>{visit.plate ?? none}</td>
                      <td className={`${cell} font-mono text-sm leading-6 whitespace-nowrap`}>{visit.code ?? none}</td>
                    </>
                  )}
                  <td className={`${cell} tabular-nums`}>
                    <TimeCell visit={visit} moment={visit.arrived} />
                    {brief ? null : <Expected visit={visit} />}
                  </td>
                  <td className={`${cell} tabular-nums`}>
                    {visit.left ? <TimeCell visit={visit} moment={visit.left} /> : null}
                  </td>
                  {brief ? null : <td className={cell}>{visit.guard}</td>}
                  <td className={`${base} py-2`}>
                    <Status visit={visit} brief={brief} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        ))}
      </table>

      <div className={brief ? "@3xl:hidden" : "@min-[60rem]:hidden"}>
        {days.map(({ day, visits }) => (
          <section key={day}>
            <h3 className="rounded-full bg-well px-4 py-2 text-sm font-semibold">{day}</h3>
            <ul className="divide-y divide-navy/10">
              {visits.map((visit) => (
                <li key={visit.id} className="px-4 py-3.5 text-[15px]">
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-base font-semibold break-words">{visit.name}</p>
                      <p className="text-navy/65">{visit.house}</p>
                    </div>
                    <div className="max-w-[50%] min-w-min shrink-0 text-right">
                      <Status visit={visit} brief={brief} />
                    </div>
                  </div>
                  <div className="mt-1.5 grid gap-y-1 @xl:grid-cols-2">
                    <Facts>
                      <Fact label="Arrived">
                        <TimeCell visit={visit} moment={visit.arrived} />
                        {brief ? null : <Expected visit={visit} />}
                      </Fact>
                      {visit.left ? (
                        <Fact label="Left">
                          <TimeCell visit={visit} moment={visit.left} />
                        </Fact>
                      ) : null}
                    </Facts>
                    {brief ? null : (
                      <div>
                        <Facts>
                          {visit.plate ? <Fact label="Vehicle">{visit.plate}</Fact> : null}
                          {visit.code ? (
                            <Fact label="Code">
                              <span className="font-mono text-sm">{visit.code}</span>
                            </Fact>
                          ) : null}
                          <Fact label="Guard">{visit.guard}</Fact>
                        </Facts>
                        <PhoneNumber phone={visit.phone} />
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
