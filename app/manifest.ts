import type { MetadataRoute } from "next";

/** Lets phones and computers install the CRM as an app with its own icon and window. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "VRA - Real Estate",
    short_name: "VRA CRM",
    description: "Secure real estate customer relationship and sales management.",
    id: "/",
    // The home page sends people to the Dashboard, or to sign in.
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#fafafa",
    theme_color: "#fafafa",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
