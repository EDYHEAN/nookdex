/* What the studio's hub shows (app/api/studio -> components/studio/Hub): the two accounts, what's out, the comments. */

export type Network = "instagram" | "tiktok";

export interface Account {
  network: Network;
  name: string | null;
  link: string | null;
  /** what keeps it from publishing, null: all good */
  why: string | null;
}

export interface Published {
  /** Buffer's post id (Supabase social_auto.buffer_id) */
  id: string;
  network: Network;
  text: string;
  at: string;
  link: string | null;
  thumb: string | null;
  /** Buffer's names: views, reach, reactions, comments, shares, saves, follows, averageTimeWatched…; null before its first count (a day) */
  metrics: Record<string, number> | null;
  measured: string | null;
}

export interface Comment {
  id: string;
  network: Network;
  /** Buffer's id of the post it's on */
  post: string | null;
  author: string;
  avatar: string | null;
  text: string;
  at: string | null;
  status: "unreplied" | "replying" | "replied" | "dismissed";
  link: string;
}

/** A song or an original sound of Instagram, for a Reel (Buffer's names; duration in ms) */
export interface Track {
  id: string;
  title: string;
  /** the artist, or the account an original sound comes from */
  by: string | null;
  type: "music" | "originalSound";
  duration: number;
  preview: string | null;
  cover: string | null;
}

export interface Hub {
  /** false: Buffer's key isn't set */
  on: boolean;
  accounts: Account[];
  published: Published[];
  comments: Comment[];
  errors: string[];
}
