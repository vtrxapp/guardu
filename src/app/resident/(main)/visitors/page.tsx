import { requireProfile } from "@/lib/auth";
import { loadVisitors } from "../../load-visitors";
import { VisitorList } from "./visitor-list";

export default async function VisitorsPage() {
  const { profile } = await requireProfile();
  const { rows } = await loadVisitors(profile.id);

  return <VisitorList rows={rows} />;
}
