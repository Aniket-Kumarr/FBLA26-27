import { DASHBOARD_SECTIONS, type DashboardSection } from "@/lib/communityData";
import { normalize } from "@/lib/search";

/**
 * Everything the dashboard needs to know about a listing, wherever it came from: the live
 * Supabase table or the team's written directory (lib/listingText.ts).
 */
export type Listing = {
  id: string;
  name: string;
  description: string;
  location: string;
  meetingTime: string;
  /** Missing on listings from the written directory, which has no map positions. */
  lat?: number;
  lng?: number;
  category: DashboardSection;
};

/** A row exactly as the database sends it. Column names changed over time, so all are optional. */
type ListingRow = Record<string, unknown>;

/** The first of `keys` that holds a value, as text. */
function firstText(row: ListingRow, keys: string[]): string {
  for (const key of keys) {
    const value = row[key];
    if (value) return String(value);
  }
  return "";
}

const isSection = (value: string): value is DashboardSection => (DASHBOARD_SECTIONS as readonly string[]).includes(value);

/** Words that tell us the category when the database row doesn't name one. Checked in order. */
const CATEGORY_WORDS: [RegExp, DashboardSection][] = [
  [/\b(ap |class|course|programming|calculus|computer science principles)\b/, "Classes"],
  [/\b(stem|science|math|tech|engineering)\b/, "STEM"],
  [/\b(mental health|health|wellness|thrive|uplife)\b/, "Health & Wellness"],
  [/\b(homeless|shelter|hope|helping|volunteer|foundation|community|donation|charity|run|stride|service)\b/, "Community & Service"],
];

function categoryOf(row: ListingRow): DashboardSection {
  const named = firstText(row, ["category", "type", "section"]);
  if (named) return isSection(named) ? named : "Other";

  const text = [row.title, row.name, row.club_name, row.description].filter(Boolean).join(" ").toLowerCase();
  // Echelon's description mentions a course, but it is a non-profit
  if (text.includes("echelon")) return "Other";
  return CATEGORY_WORDS.find(([words]) => words.test(text))?.[1] ?? "Other";
}

/** Turns one database row into a listing, or null when it has no name or no usable map position. */
export function fromRow(row: ListingRow): Listing | null {
  const listing = {
    id: firstText(row, ["id"]),
    name: firstText(row, ["title", "name", "club_name"]),
    description: firstText(row, ["description", "desc", "about"]),
    location: firstText(row, ["location", "address", "venue"]),
    meetingTime: firstText(row, ["meeting_time", "meetingTime", "meeting", "schedule"]),
    lat: parseFloat(firstText(row, ["latitude", "lat"]) || "35.2271"),
    lng: parseFloat(firstText(row, ["longitude", "lng", "lon"]) || "-80.8431"),
    category: categoryOf(row),
  };
  return listing.name && !Number.isNaN(listing.lat) && !Number.isNaN(listing.lng) ? listing : null;
}

/** Reads the written directory ("STEM" headings, then "- Name: description" lines). */
export function fromText(text: string): Listing[] {
  const listings: Listing[] = [];
  let category: DashboardSection = "Other";
  for (const line of text.split("\n")) {
    const heading = DASHBOARD_SECTIONS.find((section) => section.toUpperCase() === line.trim());
    if (heading) {
      category = heading;
      continue;
    }
    const match = /^- (.+?): (.+)$/.exec(line);
    if (!match) continue;
    const [, name, description] = match;
    listings.push({ id: `written-${listingKey(name)}`, name, description, location: "", meetingTime: "", category });
  }
  return listings;
}

/**
 * A stable key made from the name ("T1D United" -> "t1d-united"). Saved listings use it
 * instead of the database id, so they still match when the written directory is showing.
 */
export const listingKey = (name: string) => normalize(name).replace(/ /g, "-");

/** The text if it says something, or "" for blanks and placeholders such as "TBD". */
export function known(text: string): string {
  const value = text.trim();
  return /^((location|time) )?(tbd|n\/a|none)$/i.test(value) ? "" : value;
}

/** The listing's own website, when its description mentions one. */
export function websiteIn(description: string): { href: string; label: string } | null {
  // must follow a space or bracket, so the end of an email address isn't taken for a website
  const match = /(?:^|[\s(])(?:https?:\/\/)?((?:[a-z0-9-]+\.)+(?:org|com|net|app))\b/i.exec(description);
  if (!match) return null;
  const host = match[1].toLowerCase();
  return { href: `https://${host}`, label: host.replace(/^www\./, "") };
}

/** Listings the team puts at the top of the list, in this order. */
const FEATURED = ["essam", "homeless hearth", "uplife"];

const featuredRank = (listing: Listing) => {
  const name = normalize(listing.name);
  const i = FEATURED.findIndex((f) => name.includes(f));
  return i === -1 ? FEATURED.length : i;
};

/** Featured listings first, then A to Z. */
export function inDisplayOrder(listings: Listing[]): Listing[] {
  return [...listings].sort((a, b) => featuredRank(a) - featuredRank(b) || a.name.localeCompare(b.name));
}
