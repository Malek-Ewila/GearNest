/**
 * Curated product photography for the collection.
 *
 * Files live in `public/equipment/` and are pre-cropped to the card ratio (1.36:1)
 * so every card frames its tool the same way and nothing shifts at load time.
 *
 * Source: Pexels (free to use, no attribution required)
 *   Compact Orbital Sander    — https://www.pexels.com/photo/30902517/
 *   Cordless Drill Set        — https://www.pexels.com/photo/6790821/
 *   Digital Measuring Kit     — https://www.pexels.com/photo/32633664/
 *   Mirrorless Camera Kit     — https://www.pexels.com/photo/35100002/
 *   Portable LED Panel        — https://www.pexels.com/photo/37945796/
 *   Portable Projector        — https://www.pexels.com/photo/31726737/
 *   Precision Screwdriver Set — https://www.pexels.com/photo/4556501/
 *   Weekend Camping Kit       — https://www.pexels.com/photo/13516792/
 *   Wireless Microphone Pair  — https://www.pexels.com/photo/33456958/
 */
const photoByItem: Record<string, string> = {
  "Compact Orbital Sander": "/equipment/orbital-sander.jpg",
  "Cordless Drill Set": "/equipment/cordless-drill.jpg",
  "Digital Measuring Kit": "/equipment/digital-measuring-kit.jpg",
  "Mirrorless Camera Kit": "/equipment/mirrorless-camera-kit.jpg",
  "Portable LED Panel": "/equipment/portable-led-panel.jpg",
  "Portable Projector": "/equipment/portable-projector.jpg",
  "Precision Screwdriver Set": "/equipment/precision-screwdriver-set.jpg",
  "Weekend Camping Kit": "/equipment/weekend-camping-kit.jpg",
  "Wireless Microphone Pair": "/equipment/wireless-microphone-pair.jpg",
};

export function photoForItem(name?: string | null): string | null {
  return (name && photoByItem[name]) || null;
}
