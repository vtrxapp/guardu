import Link from "next/link";
import { ChevronRight, LogOut } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { formatPassCode, initials, keepTimesTogether } from "@/lib/visitors";
import type { VisitorRow } from "./load-visitors";

const code = "shrink-0 font-mono text-base font-semibold";

export function VisitorRowLink({ row, showPlate = false }: { row: VisitorRow; showPlate?: boolean }) {
  return (
    <li>
      <Link
        href={`/resident/passes/${row.id}`}
        className="flex min-h-[4.5rem] items-center gap-3 rounded-[22px] bg-card px-3.5 py-3 transition-transform duration-100 active:scale-[0.98]"
      >
        <Avatar
          size={44}
          className={row.group === "inside" ? "!bg-accent text-ink" : "!bg-well"}
          fallback={
            row.kind === "exit" ? (
              <LogOut className="h-5 w-5" aria-hidden="true" />
            ) : (
              <span className="text-[15px] font-semibold" aria-hidden="true">
                {initials(row.name)}
              </span>
            )
          }
        />
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] leading-snug font-semibold break-words">{row.name}</span>
          <span className={`block text-[15px] leading-snug ${row.overdue ? "font-medium text-danger" : "text-navy/65"}`}>
            {row.kind === "exit" ? "Going out. " : ""}
            {keepTimesTogether(row.when)}
          </span>
          {showPlate && row.plate ? <span className="block text-[15px] leading-snug text-navy/65">{row.plate}</span> : null}
        </span>
        {row.group === "expected" ? (
          <span className={code}>{formatPassCode(row.code)}</span>
        ) : row.group === "inside" && row.exitCode ? (
          <span className="shrink-0 text-right">
            <span className="block text-[13px] text-navy/65">Exit code</span>
            <span className={code}>{formatPassCode(row.exitCode)}</span>
          </span>
        ) : row.group === "inside" && row.canGetExitCode ? (
          <span className="shrink-0 rounded-full bg-well px-3 py-2 text-sm font-semibold">Exit code</span>
        ) : (
          <ChevronRight className="h-5 w-5 shrink-0 text-navy/40" aria-hidden="true" />
        )}
      </Link>
    </li>
  );
}
