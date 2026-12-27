import { Phone } from "lucide-react";
import type { VisitTone, VisitView } from "@/lib/gate-log";

const TONES: Record<VisitTone, string> = {
  inside: "bg-accent/45 text-[#354800]",
  gone: "bg-bg text-navy/75",
  away: "bg-danger/12 text-[#96190f]",
};

function Status({ visit }: { visit: VisitView }) {
  return (
    <>
      <span
        className={`inline-flex min-h-[30px] items-center rounded-full px-3 text-sm font-semibold whitespace-nowrap ${TONES[visit.tone]}`}
      >
        {visit.status}
      </span>
      {visit.detail ? <span className="mt-1 block px-1 text-sm text-navy/65">{visit.detail}</span> : null}
    </>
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

const th = "border-b border-navy/10 px-4 py-3 text-left text-sm font-medium text-navy/65";
const td = "border-b border-navy/10 px-4 py-3 align-top text-[15px] group-last:border-b-0";

// Visits at the gate: a table where there's room for one, a list of the
// same facts where there isn't.
export function Visits({ visits, showCode = false }: { visits: VisitView[]; showCode?: boolean }) {
  return (
    <>
      <table className="hidden w-full border-separate border-spacing-0 @3xl:table">
        <thead>
          <tr>
            <th scope="col" className={th}>Visitor</th>
            <th scope="col" className={th}>House</th>
            <th scope="col" className={th}>Vehicle</th>
            {showCode ? <th scope="col" className={th}>Code</th> : null}
            <th scope="col" className={th}>Time</th>
            <th scope="col" className={th}>Guard</th>
            <th scope="col" className={th}>Status</th>
          </tr>
        </thead>
        <tbody>
          {visits.map((visit) => (
            <tr key={visit.id} className="group transition-colors duration-150 hover:bg-paper">
              <td className={`${td} font-semibold`}>
                {visit.name}
                <span className="block">
                  <PhoneNumber phone={visit.phone} />
                </span>
              </td>
              <td className={td}>{visit.house}</td>
              <td className={`${td} whitespace-nowrap`}>{visit.plate ?? <span className="text-navy/65">None</span>}</td>
              {showCode ? (
                <td className={`${td} font-mono text-sm leading-6 whitespace-nowrap`}>
                  {visit.code ?? <span className="font-sans text-[15px] text-navy/65">None</span>}
                </td>
              ) : null}
              <td className={`${td} tabular-nums`}>{visit.time}</td>
              <td className={td}>{visit.guard}</td>
              <td className={`${td} py-2.5`}>
                <Status visit={visit} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="@3xl:hidden">
        {visits.map((visit) => (
          <li key={visit.id} className="flex items-start gap-3 border-t border-navy/10 px-4 py-3.5 text-[15px]">
            <div className="min-w-0 flex-1">
              <p className="text-base font-semibold">{visit.name}</p>
              <p className="text-navy/65">{[visit.house, visit.plate].filter(Boolean).join(", ")}</p>
              <p className="text-navy/65">
                {visit.time}, {visit.guard}
              </p>
              {showCode && visit.code ? <p className="font-mono text-sm text-navy/65">{visit.code}</p> : null}
              <PhoneNumber phone={visit.phone} />
            </div>
            <div className="max-w-[45%] shrink-0 text-right">
              <Status visit={visit} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
