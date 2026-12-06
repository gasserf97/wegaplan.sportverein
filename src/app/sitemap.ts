import type { MetadataRoute } from "next";
import { MARKETING_PATHS, marketingSiteUrl } from "@/lib/marketing";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return MARKETING_PATHS.map((path) => ({
    url: marketingSiteUrl(path),
    lastModified,
    changeFrequency: path === "/" ? "weekly" : "monthly",
    priority: path === "/" ? 1 : path === "/funktionen" || path === "/preise" ? 0.8 : 0.6,
  }));
}
