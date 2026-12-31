import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/addresses";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/demo", "/request-a-demo", "/contact", "/privacy", "/terms"].map((path) => ({ url: `${SITE_URL}${path || "/"}` }));
}
