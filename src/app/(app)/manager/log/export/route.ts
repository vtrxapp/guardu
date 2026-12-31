import { NextRequest, NextResponse } from "next/server";
import { requireProfile } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { describeVisitRow } from "@/lib/gate-log";
import { formatHarareDateTime, harareToday } from "@/lib/time";
import { isAboutNow, readLogFilter } from "@/lib/log-filter";
import { searchLog } from "@/lib/log-query";

const when = (at: string | null) => (at ? formatHarareDateTime(at) : "");

const EXIT_HOW = { code: "Exit code", guard: "Signed out without a code", resident: "Resident said so" };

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
      "Expected from",
      "Expected until",
      "Early or late",
      "How they left",
    ],
    rows.map((row) => {
      const visit = describeVisitRow(row, today);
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
            ? visit.tone === "inside"
              ? "Still inside"
              : "No exit logged"
            : "",
        when(row.expected_from),
        when(row.expected_until),
        visit.punctuality,
        row.exit_how ? EXIT_HOW[row.exit_how] : "",
      ];
    }),
  );

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="vaultex-${isAboutNow(filter.status) ? `${filter.status}-${today}` : `log-${filter.from}-to-${filter.to}`}.csv"`,
    },
  });
}
