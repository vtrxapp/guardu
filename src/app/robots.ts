import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/addresses";

// Search engines get the website. The app is behind sign-in anyway.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/resident", "/guard", "/manager", "/settings", "/home", "/auth/"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
