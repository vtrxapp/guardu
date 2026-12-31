import { NextRequest, NextResponse } from "next/server";
import { requireProfile } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { describeVisitRow } from "@/lib/gate-log";
import { formatHarareDateTime, harareNowTime, harareToday } from "@/lib/time";
import { isAboutNow, readLogFilter } from "@/lib/log-filter";
import { searchLog } from "@/lib/log-query";

const when = (at: string | null) => (at ? formatHarareDateTime(at) : "");

// The whole of whatever the log is showing, as a spreadsheet.
export async function GET(request: NextRequest) {
  const { profile } = await requireProfile();
  if (profile.role !== "manager") {
    return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  }

  const filter = readLogFilter((name) => request.nextUrl.searchParams.get(name));
  const { rows } = await searchLog(profile.estate_id, filter);
  const now = { today: harareToday(), time: harareNowTime() };

  const csv = toCsv(
    [
      "Date and time (Harare)",
      "Result",
      "Reason",
      "Visitor",
      "Visitor phone",
      "House",
      "Plate",
      "Code",
      "Guard",
      "Exit",
      "Expected in",
      "Expected out",
      "Extended to",
      "Early or late",
      "Left without a code",
    ],
    rows.map((row) => {
      const visit = describeVisitRow(row, now);
      return [
        formatHarareDateTime(row.time_in),
        row.result === "allowed" ? "Let in" : "Turned away",
        visit.tone === "away" ? visit.detail : "",
        row.visitor_name ?? row.pass?.visitor_name ?? "",
        visit.phone,
        row.house?.label ?? row.pass?.house?.label ?? "",
        visit.plate,
        row.pass?.code,
        row.guard?.full_name,
        row.exit_confirmed_at
          ? `Left ${formatHarareDateTime(row.exit_confirmed_at)}`
          : row.result === "allowed"
            ? visit.tone === "overdue"
              ? `Still inside, ${visit.status}`
              : visit.tone === "inside"
              ? "Still inside"
              : "No exit logged"
            : "",
        when(row.expected_in_at),
        when(row.expected_out_at),
        when(row.extended_until),
        visit.punctuality,
        row.exit_without_code ? "Yes" : "",
      ];
    }),
  );

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="vaultex-${isAboutNow(filter.status) ? `${filter.status}-${now.today}` : `log-${filter.from}-to-${filter.to}`}.csv"`,
    },
  });
}
