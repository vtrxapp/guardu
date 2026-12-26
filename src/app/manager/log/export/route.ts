import { NextRequest, NextResponse } from "next/server";
import { requireProfile } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { describeVisitRow } from "@/lib/gate-log";
import { formatHarareDateTime, harareToday } from "@/lib/time";
import { readLogFilter } from "../filter";
import { searchLog } from "../query";

// The whole of whatever the log is showing, as a spreadsheet.
export async function GET(request: NextRequest) {
  const { profile } = await requireProfile();
  if (profile.role !== "manager") {
    return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  }

  const filter = readLogFilter((name) => request.nextUrl.searchParams.get(name));
  const { rows } = await searchLog(profile.estate_id, filter);
  const today = harareToday();

  const csv = toCsv(
    ["Date and time (Harare)", "Result", "Reason", "Visitor", "Visitor phone", "House", "Plate", "Code", "Guard", "Exit"],
    rows.map((row) => {
      const visit = describeVisitRow(row, today);
      return [
        formatHarareDateTime(row.time_in),
        row.result === "allowed" ? "Let in" : "Turned away",
        visit.tone === "away" ? visit.detail : "",
        row.pass?.visitor_name ?? row.visitor_name ?? "",
        visit.phone,
        row.pass?.house?.label ?? row.house?.label ?? "",
        visit.plate,
        row.pass?.code,
        row.guard?.full_name,
        row.exit_confirmed_at
          ? `Left ${formatHarareDateTime(row.exit_confirmed_at)}`
          : row.result === "allowed" && row.pass
            ? visit.tone === "inside"
              ? "Still inside"
              : "No exit logged"
            : "",
      ];
    }),
  );

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="vaultex-log-${filter.from}-to-${filter.to}.csv"`,
    },
  });
}
