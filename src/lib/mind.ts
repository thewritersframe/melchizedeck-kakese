import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { parseBlocks, type AboutPhoto } from "@/components/site/AboutBlocks";

export const MIND_PAGE = "mind";

/** Admin field description; `def` is the default shown on the page and pre-filled in the admin. */
export type MindField = { name: string; label: string; type?: "text" | "textarea" | "gallery" | "color" | "pairs" | "video"; def?: unknown };
export type MindVideo = { url: string; link: string; caption: string };
export type MindPair = { title: string; description: string };

const pairs = (list: string[]): MindPair[] => list.map((s) => {
  const i = s.indexOf(": ");
  return { title: s.slice(0, i), description: s.slice(i + 2) };
});

export type RoomKind = "memories" | "world" | "people" | "ambition" | "sport" | "goals" | "faith" | "drafts";
export type MindRoomDef = { key: string; kind: RoomKind; side: "left" | "right"; color: number; code: string; name: string; place: string; text: string; meaning: string };

/** Walking order. Side, colour and room object are fixed; the words are editable. */
export const MIND_ROOMS: MindRoomDef[] = [
  { key: "room_memories", kind: "memories", side: "left", color: 0xe0a02a, code: "L1", name: "Memories", place: "The Library of First Pages",
    text: "Shelves of early poems, short stories and essays, among them Twenty Revolutions, Twenty-five Rotations and Five Moons. This is the oldest part of the building.",
    meaning: "I write so that what happened to me can also happen for someone else." },
  { key: "room_world", kind: "world", side: "right", color: 0x7fa3b5, code: "R1", name: "How I see the world", place: "The Globe Room",
    text: "Ekaterinburg and Khanty-Mansiysk at World Youth Festival 2026 showed me that young people carry the same questions in every language. I came home with a report and a wider map.",
    meaning: "I see the world as a conversation that young people are entitled to join." },
  { key: "room_people", kind: "people", side: "left", color: 0xd98b2b, code: "L2", name: "The people I love", place: "The Round Table",
    text: "Family, friends, the children I teach and the young people I mentor. Their presence keeps my work connected to people, not just ideas.",
    meaning: "Everything I build is meant to be shared at a table like this one." },
  { key: "room_ambitions", kind: "ambition", side: "right", color: 0x9fb8c4, code: "R2", name: "Ambitions", place: "The Staircase",
    text: "A BSc in Occupational Safety and Environmental Health by 2030, a growing shelf of books, and screenplays that travel from page to screen. At the Mashariki Literary Rights Gala 2026 I placed 2nd runner-up for Outstanding Literary IP for Adaptation.",
    meaning: "Safety and story look like different careers. To me they are one job: protecting people and telling the truth about them." },
  { key: "room_hobbies", kind: "sport", side: "left", color: 0xe9b84f, code: "L3", name: "Hobbies and sports", place: "The Pitch",
    text: "Coordinating sports activities is where my energy goes when words run out. I serve as Director of Arts and Sports under the UMSAMI Directorate.",
    meaning: "A team teaches faster than a classroom: show up, pass the ball, share the win." },
  { key: "room_goals", kind: "goals", side: "right", color: 0x6f93a8, code: "R3", name: "Goals", place: "The Target Room",
    text: "Shortlisted as a spokesperson for the Children and Youth Pavilion at COP31 in Antalya, and growing The Writer's Frame, my youth organisation in Tanzania.",
    meaning: "Climate is a story that children will finish. I want them in the room while it is written." },
  { key: "room_values", kind: "faith", side: "left", color: 0xc9873a, code: "L4", name: "Faith and values", place: "The Studio of Quiet Light",
    text: "As Chief Officer at HCGC Media Group I lead church media and digital communication. I also host programmes, mentor youth and coordinate the children's ministry.",
    meaning: "Faith is the reason I serve before I speak." },
  { key: "room_ideas", kind: "drafts", side: "right", color: 0xa9bfca, code: "R4", name: "Ideas still forming", place: "The Drafting Room",
    text: "Stories, screenplays and collections still taking shape, with some ideas kept under wraps until they are ready.",
    meaning: "The unfinished work is the part of me that is still moving." },
];

export type MindBinDef = { key: string; side: "left" | "right"; z: number; title: string; word: string; items: MindPair[] };
export const MIND_BINS: MindBinDef[] = [
  { key: "bin_1", side: "left", z: -12.5, title: "Half-finished lines", word: "FAILURE", items: pairs([
    "A line that never found its poem: A sentence waiting for the poem that can carry it.",
    "An opening I abandoned: A beginning that may yet become a story.",
    "A title with nothing under it: A title saved for a future page."]) },
  { key: "bin_2", side: "right", z: -19.5, title: "Hobbies I tried once", word: "FEAR", items: pairs([
    "Something I picked up for a week: Not every interest becomes a lifelong pursuit; some simply leave a useful trace.",
    "Something I still want to try: There is always something new worth learning."]) },
  { key: "bin_3", side: "left", z: -33.5, title: "Things I am putting down", word: "NEGLIGENCE", items: pairs([
    "A worry I am setting aside: Some thoughts deserve attention; others deserve to be put down.",
    "A habit I am letting go: Every new chapter asks us to reconsider what we carry forward."]) },
  { key: "bin_4", side: "right", z: -47.5, title: "Facts I keep for no reason", word: "LAZINESS", items: pairs([
    "A fact that delights me: The world is full of details that make ordinary days interesting.",
    "A word I cannot stop saying: Some words stay with us because of their sound, history or meaning.",
    "A place I remember oddly well: A place can remain vivid through one small remembered detail."]) },
  { key: "bin_5", side: "left", z: -54.5, title: "Questions without answers", word: "DOUBT", items: pairs([
    "A question I still ask: Some questions are worth carrying even before they have answers.",
    "A question for the visitor: What would you add to this corridor of memories, ideas and unfinished work?"]) },
];

const STAIR_WORDS = ["Discipline", "Patience", "Focus", "Courage", "Learning", "Service", "Purpose"];
const t = (name: string, label: string, def: string): MindField => ({ name, label, def });
const ta = (name: string, label: string, def: string): MindField => ({ name, label, def, type: "textarea" });

export const MIND_SECTIONS: { key: string; label: string; fields: MindField[] }[] = [
  { key: "ui", label: "Labels and buttons", fields: [
    t("brandFirst", "Name line (first part)", "Melchizedeck"),
    t("brandSecond", "Name line (highlighted part)", "Kakese"),
    t("brandSub", "Under the name", "Inside my mind"),
    ta("hint", "Top-left hint", "Swipe up or down to walk. Swipe sideways to turn. Pinch to zoom. Tap a dustbin to open it."),
    t("skip", "Skip button", "Skip to text version"),
    t("back", "Back from text version button", "Back to the journey"),
    t("legendUp", "Map legend (upper row)", "Up: left side, roots"),
    t("legendDown", "Map legend (lower row)", "Down: right side, reach"),
    t("leftHemi", "Left hemisphere label", "Left hemisphere"),
    t("rightHemi", "Right hemisphere label", "Right hemisphere"),
    t("roots", "Left group word", "Roots"),
    t("reach", "Right group word", "Reach"),
    t("prev", "Previous button", "Previous room"),
    t("next", "Next button", "Next room"),
    t("toEntrance", "First room's Previous button", "To the entrance"),
    t("backToEntrance", "End card's Next button", "Back to the entrance"),
    t("binEyebrow", "Dustbin eyebrow", "From the dustbin"),
    t("binSub", "Dustbin subtitle", "Things that had no room in my head"),
    t("closeBin", "Close the bin button", "Close the bin"),
  ]},
  { key: "intro", label: "Intro card", fields: [
    t("eyebrow", "Eyebrow", "About me, as a walk"),
    t("title", "Title", "Inside my mind"),
    ta("body", "Intro paragraph", "I am Melchizedeck Kakese, a Tanzanian writer, youth advocate and the founder of The Writer's Frame. Walk the corridor at your own pace, step through the doors, and open the dustbins along the way, where the things that had no room in my head ended up."),
    ta("leftBlurb", "Left hemisphere blurb", "Roots: memories, people, play and faith."),
    ta("rightBlurb", "Right hemisphere blurb", "Reach: how I see the world, ambitions, goals and drafts."),
    t("enter", "Enter button", "Enter the corridor"),
    t("read", "Text version button", "Read the text version"),
    ta("hint", "Controls hint", "Swipe up or down to walk, sideways to turn, pinch to zoom. On a computer: scroll or drag, or use the arrow keys. Move at your own pace. The rooms hold different parts of a life, and the dustbins hold the thoughts that have not found a room."),
  ]},
  { key: "corridor", label: "Corridor card", fields: [
    t("name", "Name", "The corridor"),
    t("place", "Place", "Warm doors on the left, cool doors on the right"),
    ta("text", "Text", "Walk to a door and step in, or tap a dot on the map to be guided there. The rooms alternate: left, right, left, right."),
    ...[1, 2, 3, 4].flatMap((n) => [
      { name: `v${n}_file`, label: `Corridor wall screen ${n}: upload a video (screens 1 and 4 are on the left wall, 2 and 3 on the right)`, type: "video" as const },
      t(`v${n}_link`, `Corridor wall screen ${n}: or a YouTube / Vimeo link`, ""),
      t(`v${n}_caption`, `Corridor wall screen ${n}: caption (optional)`, ""),
    ]),
  ]},
  ...MIND_ROOMS.map((r) => ({
    key: r.key, label: `Room ${r.code}: ${r.name}`, fields: [
      t("code", "Door code", r.code), t("name", "Door and map name", r.name), t("place", "Place", r.place),
      ta("text", "Text", r.text), ta("meaning", "Meaning line", r.meaning),
      ...(r.kind === "memories" ? [{ name: "photos", label: "Memories photos (floating frames)", type: "gallery" as const }] : []),
      ...(r.kind === "ambition" ? STAIR_WORDS.map((w, i) => t(`step${i + 1}`, `Stair ${i + 1}${i === 0 ? " (bottom)" : i === STAIR_WORDS.length - 1 ? " (top, under the trophy)" : ""}`, w)) : []),
      { name: "walls", label: "Wall pictures (up to 8, like museum art; the caption shows on a small plaque under each)", type: "gallery" as const },
      { name: "video_file", label: "Wall screen video: upload a file (plays quietly on a screen in this room when you walk near; tapping it opens the full player). It takes the place of one wall picture.", type: "video" as const },
      t("video_link", "Or paste a YouTube / Vimeo link (best for long speeches)", ""),
      t("video_caption", "Video caption (optional)", ""),
    ],
  })),
  { key: "end", label: "End card (The Horizon)", fields: [
    t("name", "Name", "The Horizon"), t("place", "Place", "Where the corridor opens"),
    ta("text", "Text", "That is the walk. If something here sparked an idea, a project or a conversation, I would like to hear it."),
    ta("meaning", "Meaning line", "The corridor ends here. The work continues outside."),
    t("email", "Contact email", "Melchizedeckkakese@gmail.com"),
    t("social", "Social line", "Instagram · LinkedIn · Facebook"),
    ta("contact", "Contact sentence", "For speaking, writing, youth development and creative collaborations, use the Contact & Partner page."),
    t("contactLink", "Contact link label", "Contact & Partner"),
  ]},
  ...MIND_BINS.map((b, i) => ({
    key: b.key, label: `Dustbin ${i + 1}`, fields: [
      t("title", "Bin title", b.title), t("word", "Word on the kneeling figure's shirt", b.word),
      { name: "items", label: "Items in the bin", type: "pairs" as const, def: b.items },
    ],
  })),
  { key: "figures", label: "Cartoon figures", fields: [
    { name: "skin", label: "Skin colour", type: "color", def: "#7a4a2a" },
    { name: "hair", label: "Hair colour", type: "color", def: "#1a120c" },
    { name: "shirt", label: "Kneeling figure shirt colour", type: "color", def: "#f3ead8" },
    t("oldLabel", "Old self shirt text", "OLD ME"), t("newLabel", "New self shirt text", "NEW ME"),
  ]},
  { key: "textver", label: "Text version", fields: [
    t("name", "Name", "Melchizedeck Kakese"),
    ta("bio", "Bio paragraph", "Melchizedeck Kakese is a Tanzanian writer, screenwriter and youth advocate, and the founder of The Writer's Frame. His work moves between poetry, prose and screen, and between the page and the community: mentoring young people, leading church media and speaking for children and youth on climate."),
    t("leftHeading", "Left group heading", "Left hemisphere · Roots"),
    t("rightHeading", "Right group heading", "Right hemisphere · Reach"),
    t("binsHeading", "Dustbins heading", "Dustbins along the corridor: what had no room"),
    t("contactHeading", "Contact heading", "Contact"),
    ta("contact", "Contact sentence", "For speaking, writing, youth development and creative collaborations, use the Contact & Partner page."),
  ]},
];

export type MindRoom = MindRoomDef & { photos: AboutPhoto[]; walls: AboutPhoto[]; steps: string[]; video: MindVideo | null };
export type MindBin = MindBinDef;
type Strs = Record<string, string>;
export type MindContent = {
  ui: Strs; intro: Strs; corridor: Strs; end: Strs; figures: Strs; text: Strs;
  rooms: MindRoom[]; bins: MindBin[]; corridorVideos: { slot: number; video: MindVideo }[];
};

type Row = { section_key: string; content: Record<string, unknown> };

const str = (v: unknown, d: string) => (typeof v === "string" && v.trim() ? v : d);
const readVideo = (c: Record<string, unknown>, prefix: string): MindVideo | null => {
  const url = str(c[`${prefix}_file`], "").trim();
  const link = str(c[`${prefix}_link`], "").trim();
  if (!url && !link) return null;
  return { url, link, caption: str(c[`${prefix}_caption`], "").trim() };
};

export function readPairs(v: unknown, d: MindPair[]): MindPair[] {
  let list: unknown = v;
  if (typeof v === "string") { try { list = JSON.parse(v); } catch { return d; } }
  if (!Array.isArray(list)) return d;
  const out = list.map((p) => ({ title: String((p as MindPair)?.title ?? ""), description: String((p as MindPair)?.description ?? "") }))
    .filter((p) => p.title.trim() || p.description.trim());
  return out.length ? out : d;
}

export function buildMindContent(rows: Row[]): MindContent {
  const by = new Map(rows.map((r) => [r.section_key, r.content ?? {}]));
  const sec = (key: string): Strs => {
    const spec = MIND_SECTIONS.find((s) => s.key === key)!;
    const c = by.get(key) ?? {};
    const o: Strs = {};
    for (const f of spec.fields) if (typeof f.def === "string") o[f.name] = str(c[f.name], f.def);
    return o;
  };
  return {
    ui: sec("ui"), intro: sec("intro"), corridor: sec("corridor"), end: sec("end"), figures: sec("figures"), text: sec("textver"),
    rooms: MIND_ROOMS.map((d) => {
      const c = by.get(d.key) ?? {};
      return { ...d, code: str(c.code, d.code), name: str(c.name, d.name), place: str(c.place, d.place), text: str(c.text, d.text), meaning: str(c.meaning, d.meaning),
        photos: d.kind === "memories" ? parseBlocks(c.photos).filter((b): b is AboutPhoto => b.type === "image" && Boolean(b.url)) : [],
        walls: parseBlocks(c.walls).filter((b): b is AboutPhoto => b.type === "image" && Boolean(b.url)).slice(0, 8),
        steps: d.kind === "ambition" ? STAIR_WORDS.map((w, i) => str(c[`step${i + 1}`], w)) : [],
        video: readVideo(c, "video") };
    }),
    corridorVideos: [0, 1, 2, 3].flatMap((i) => { const v = readVideo(by.get("corridor") ?? {}, `v${i + 1}`); return v ? [{ slot: i, video: v }] : []; }),
    bins: MIND_BINS.map((d) => {
      const c = by.get(d.key) ?? {};
      return { ...d, title: str(c.title, d.title), word: str(c.word, d.word), items: readPairs(c.items, d.items) };
    }),
  };
}

export const mindQueryOptions = {
  queryKey: ["mind-journey"],
  queryFn: async () => {
    const { data, error } = await supabase.from("page_sections").select("section_key, content").eq("page", MIND_PAGE);
    if (error) throw error;
    return buildMindContent((data ?? []) as unknown as Row[]);
  },
};

export function useMindContent() {
  return useQuery(mindQueryOptions);
}
