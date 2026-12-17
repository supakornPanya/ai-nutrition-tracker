import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MacroLens — AI Nutrition & Body Tracker",
    short_name: "MacroLens",
    description:
      "ติดตามโภชนาการจากรูปถ่ายด้วย AI และแนวโน้มสัดส่วนร่างกายรายสัปดาห์",
    start_url: "/",
    display: "standalone",
    background_color: "#09090B",
    theme_color: "#09090B",
    lang: "th",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
