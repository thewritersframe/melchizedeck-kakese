import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { parseBlocks, type AboutPhoto } from "@/components/site/AboutBlocks";

export const MIND_PAGE = "mind";

export type MindRoomDef = { key: string; side: "left" | "right"; defaultTitle: string; defaultBody: string };

export const MIND_ROOMS: MindRoomDef[] = [
  { key: "room_memories", side: "left", defaultTitle: "Past & Memories", defaultBody: "Placeholder: write about a memory that shaped you and why it still matters." },
  { key: "room_world", side: "right", defaultTitle: "How I See the World", defaultBody: "Placeholder: describe the lens you look at the world through and where it came from." },
  { key: "room_people", side: "left", defaultTitle: "People I Love", defaultBody: "Placeholder: write about the people who hold you up and what they taught you." },
  { key: "room_ambitions", side: "right", defaultTitle: "Ambitions", defaultBody: "Placeholder: name the big things you are reaching for and why they pull at you." },
  { key: "room_hobbies", side: "left", defaultTitle: "Hobbies & Sports", defaultBody: "Placeholder: share the games, sports and pastimes that refill you, and what they give you." },
  { key: "room_goals", side: "right", defaultTitle: "Goals", defaultBody: "Placeholder: list the concrete goals you are working toward right now." },
  { key: "room_values", side: "left", defaultTitle: "Values & Faith", defaultBody: "Placeholder: write about the beliefs and values that steer your choices." },
  { key: "room_ideas", side: "right", defaultTitle: "Ideas Still Forming", defaultBody: "Placeholder: sketch the half-formed ideas you keep coming back to." },
];

export const MIND_DEFAULT_INTRO = {
  title: "Journey Through My Mind",
  body: "Placeholder: a short welcome inviting visitors to walk through the rooms of your mind.",
  button: "Start the journey",
};
export const MIND_DEFAULT_CLOSING = {
  title: "Thank you for walking with me",
  body: "Placeholder: a closing thought for visitors who reached the end of the journey.",
};

export type MindRoom = { key: string; side: "left" | "right"; title: string; body: string; photos: AboutPhoto[] };
export type MindContent = { intro: typeof MIND_DEFAULT_INTRO; closing: typeof MIND_DEFAULT_CLOSING; rooms: MindRoom[] };

type Row = { section_key: string; content: Record<string, unknown> };

export function buildMindContent(rows: Row[]): MindContent {
  const by = new Map(rows.map((r) => [r.section_key, r.content ?? {}]));
  const str = (v: unknown, d: string) => (typeof v === "string" && v.trim() ? v : d);
  const i = by.get("intro") ?? {};
  const c = by.get("closing") ?? {};
  return {
    intro: { title: str(i.title, MIND_DEFAULT_INTRO.title), body: str(i.body, MIND_DEFAULT_INTRO.body), button: str(i.button, MIND_DEFAULT_INTRO.button) },
    closing: { title: str(c.title, MIND_DEFAULT_CLOSING.title), body: str(c.body, MIND_DEFAULT_CLOSING.body) },
    rooms: MIND_ROOMS.map((d) => {
      const r = by.get(d.key) ?? {};
      return {
        key: d.key,
        side: d.side,
        title: str(r.title, d.defaultTitle),
        body: str(r.body, d.defaultBody),
        photos: parseBlocks(r.photos).filter((b): b is AboutPhoto => b.type === "image" && Boolean(b.url)),
      };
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
