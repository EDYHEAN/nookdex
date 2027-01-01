import { createHash } from "node:crypto";
import { userOf } from "@/lib/shopServer";
import { STUDIO_EMAIL_HASHES, SUPABASE_URL } from "@/lib/site";
import type { Account, Comment, Hub, Network, Published, Track } from "@/lib/studioHub";

/*
 * The studio's server side (nookdex.com/studio, Johan's accounts only): what's out on Instagram and TikTok, its numbers, its
 * comments, and answering them. All of it goes through Buffer, which holds the two networks' authorizations; the posts are given
 * to it by scripts/social/publish.mjs. BUFFER_API_KEY, or BUFFER, in the Vercel env (the same key as the GitHub secret), never in the
 * browser. Buffer's free plan: 600 requests a day, 5 or so for each opening of the studio.
 */

const KEY = process.env.BUFFER_API_KEY || process.env.BUFFER;
/** same rule as publish.mjs: another account connected to the same Buffer stays out of the studio */
const ACCOUNT = "nookdex";
const NETWORKS: Network[] = ["instagram", "tiktok"];
const DAYS = 90;

async function buffer<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  const r = await fetch("https://api.buffer.com", {
    method: "POST",
    headers: { Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
    cache: "no-store",
  });
  const body = (await r.json().catch(() => null)) as { data?: T; errors?: { message: string }[] } | null;
  if (body?.errors?.length) throw new Error(body.errors[0].message);
  if (!r.ok || !body?.data) throw new Error(`Buffer: HTTP ${r.status}`);
  return body.data;
}

const Q_ORGS = `query { account { organizations { id } } }`;
const Q_CHANNELS = `query($org: OrganizationId!) {
  channels(input: { organizationId: $org }) { id name displayName service type externalLink isDisconnected isLocked }
}`;
const Q_POSTS = `query($org: OrganizationId!, $channels: [ChannelId!], $since: DateTime) {
  posts(first: 100, input: {
    organizationId: $org
    filter: { channelIds: $channels, status: [sent], dueAt: { start: $since } }
    sort: [{ field: dueAt, direction: desc }]
  }) {
    edges { node {
      id text channelService sentAt dueAt externalLink metricsUpdatedAt
      metrics { type value }
      assets { type thumbnail }
    } }
  }
}`;
const Q_COMMENTS = `query($org: OrganizationId!, $channels: [ChannelId!]) {
  engagementInboxByChannelIds(first: 50, input: { organizationId: $org, channelIds: $channels, engagementType: comment }) {
    edges { node {
      __typename id text serviceType status publicUrl publishedAt isOwnEngagement author { name username avatar }
      ... on Comment { postId isDeleted isHidden }
    } }
  }
}`;
const M_REPLY = `mutation($input: ReplyToEngagementInput!) {
  replyToEngagement(input: $input) { __typename ... on LimitReachedError { message } ... on VoidMutationError { message } }
}`;
const M_DISMISS = `mutation($input: DismissEngagementInput!) {
  dismissEngagement(input: $input) { __typename ... on VoidMutationError { message } }
}`;
const M_DELETE = `mutation($input: DeletePostInput!) { deletePost(input: $input) { __typename ... on VoidMutationError { message } } }`;

/* A Reel's music: Instagram gives its catalog only to an account connected to Buffer through Facebook (ChannelRefreshRequired
 * otherwise). TikTok gives none to anyone: no API can name a track there. */
const TRACKS = `{ __typename ... on SearchInstagramAudioSuccess { audio { id title displayArtist creatorUsername type duration previewUrl coverArtworkUrl } } }`;
const Q_TRENDING = `query($channel: ChannelId!) {
  music: trendingInstagramAudio(input: { channelId: $channel, audioType: music }) ${TRACKS}
  sounds: trendingInstagramAudio(input: { channelId: $channel, audioType: originalSound }) ${TRACKS}
}`;
const Q_SEARCH = `query($channel: ChannelId!, $q: String!) {
  music: searchInstagramAudio(input: { channelId: $channel, audioType: music, query: $q }) ${TRACKS}
  sounds: searchInstagramAudio(input: { channelId: $channel, audioType: originalSound, query: $q }) ${TRACKS}
}`;
const Q_PREVIEW = `query($channel: ChannelId!, $id: String!, $url: String) {
  instagramAudioPreview(input: { channelId: $channel, audioId: $id, previewUrl: $url }) { __typename ... on InstagramAudioPreviewSuccess { dataUrl } }
}`;
const M_EDIT = `mutation($input: EditPostInput!) { editPost(input: $input) { __typename ... on MutationError { message } } }`;
const RECONNECT = "Instagram doit être reconnecté dans Buffer en passant par Facebook";

interface Channel {
  id: string;
  org: string;
  name: string;
  displayName: string | null;
  service: string;
  type: string;
  externalLink: string | null;
  isDisconnected: boolean;
  isLocked: boolean;
}

async function channelsOf(): Promise<Channel[]> {
  const { account } = await buffer<{ account: { organizations: { id: string }[] } }>(Q_ORGS);
  const all = await Promise.all(
    account.organizations.map(async ({ id }) => (await buffer<{ channels: Omit<Channel, "org">[] }>(Q_CHANNELS, { org: id })).channels.map((c) => ({ ...c, org: id }))),
  );
  const ours = all.flat().filter((c) => `${c.name} ${c.displayName ?? ""}`.toLowerCase().includes(ACCOUNT));
  return NETWORKS.flatMap((n) => ours.find((c) => c.service === n) ?? []);
}

/** each organization asked for its own channels (there's only one, but the free plan lets a person have several) */
const byOrg = (channels: Channel[]) => [...new Set(channels.map((c) => c.org))].map((org) => ({ org, channels: channels.filter((c) => c.org === org).map((c) => c.id) }));

async function publishedOf(channels: Channel[]): Promise<Published[]> {
  interface Node {
    id: string;
    text: string;
    channelService: Network;
    sentAt: string | null;
    dueAt: string | null;
    externalLink: string | null;
    metricsUpdatedAt: string | null;
    metrics: { type: string; value: number }[] | null;
    assets: { type: string; thumbnail: string }[];
  }
  const since = new Date(Date.now() - DAYS * 864e5).toISOString();
  const lists = await Promise.all(
    byOrg(channels).map((v) => buffer<{ posts: { edges: { node: Node }[] | null } }>(Q_POSTS, { ...v, since }).then((d) => (d.posts.edges ?? []).map((e) => e.node))),
  );
  return lists.flat().map((p) => ({
    id: p.id,
    network: p.channelService,
    text: p.text,
    at: p.sentAt ?? p.dueAt ?? "",
    link: p.externalLink,
    thumb: p.assets[0]?.thumbnail ?? null,
    metrics: p.metrics ? Object.fromEntries(p.metrics.map((m) => [m.type, m.value])) : null,
    measured: p.metricsUpdatedAt,
  }));
}

async function commentsOf(channels: Channel[]): Promise<Comment[]> {
  interface Node {
    id: string;
    text: string | null;
    serviceType: Network;
    status: Comment["status"];
    publicUrl: string;
    publishedAt: string | null;
    isOwnEngagement: boolean;
    author: { name: string | null; username: string; avatar: string };
    postId?: string;
    isDeleted?: boolean;
    isHidden?: boolean;
  }
  const lists = await Promise.all(
    byOrg(channels).map((v) => buffer<{ engagementInboxByChannelIds: { edges: { node: Node }[] } }>(Q_COMMENTS, v).then((d) => d.engagementInboxByChannelIds.edges.map((e) => e.node))),
  );
  return lists
    .flat()
    .filter((c) => !c.isOwnEngagement && !c.isDeleted && !c.isHidden)
    .map((c) => ({
      id: c.id,
      network: c.serviceType,
      post: c.postId ?? null,
      author: c.author.username || c.author.name || "?",
      avatar: c.author.avatar || null,
      text: c.text ?? "",
      at: c.publishedAt,
      status: c.status,
      link: c.publicUrl,
    }));
}

async function instagramChannel() {
  const c = (await channelsOf()).find((x) => x.service === "instagram");
  if (!c) throw new Error("Instagram n'est pas connecté à Buffer");
  return c.id;
}

/** what's trending on Instagram, or what a search finds: songs first, then original sounds */
async function tracksOf(q: string): Promise<Track[]> {
  interface Found {
    __typename: string;
    audio?: (Omit<Track, "by" | "preview" | "cover"> & { displayArtist: string | null; creatorUsername: string | null; previewUrl: string | null; coverArtworkUrl: string | null })[];
  }
  const channel = await instagramChannel();
  const d = await buffer<{ music: Found; sounds: Found }>(q ? Q_SEARCH : Q_TRENDING, q ? { channel, q } : { channel });
  if (!d.music.audio && !d.sounds.audio) throw new Error(RECONNECT);
  return [...(d.music.audio ?? []), ...(d.sounds.audio ?? [])].map((a) => ({
    id: a.id,
    title: a.title,
    by: a.displayArtist ?? a.creatorUsername,
    type: a.type,
    duration: a.duration,
    preview: a.previewUrl,
    cover: a.coverArtworkUrl,
  }));
}

/** the music of a post's Reel (null: none): kept for publish.mjs, and changed at Buffer when the Reel is there already */
async function setMusic(postId: string, track: Track | null) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY missing");
  const rest = async (path: string, init: RequestInit = {}) => {
    const headers = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...init.headers };
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { ...init, headers, cache: "no-store" });
    if (!r.ok) throw new Error(`${path.split("?")[0]}: ${r.status}`);
    return r;
  };
  const of = `post_id=eq.${encodeURIComponent(postId)}`;
  // Buffer's own input, kept as is
  const audio = track && {
    audioId: track.id,
    title: track.title,
    duration: Math.round(track.duration),
    type: track.type,
    ...(track.type === "music" ? { displayArtist: track.by } : { creatorUsername: track.by }),
  };
  const [row] = (await (await rest(`social_auto?${of}&platform=eq.reels&select=status,buffer_id`)).json()) as { status: string; buffer_id: string | null }[];
  if (row?.status === "sent" || row?.status === "claimed") throw new Error("le Reel est déjà parti");
  if (row?.status === "scheduled") {
    const metadata = { instagram: { type: "reel", shouldShareToFeed: true, audio } };
    const d = await buffer<{ editPost: { message?: string } }>(M_EDIT, { input: { id: row.buffer_id, metadata } });
    if (d.editPost.message) throw new Error(d.editPost.message);
  }
  if (audio)
    await rest("social_music", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates" },
      body: JSON.stringify({ post_id: postId, audio, updated_at: new Date().toISOString() }),
    });
  else await rest(`social_music?${of}`, { method: "DELETE" });
}

async function allowed(req: Request) {
  const email = (await userOf(req))?.email;
  return !!email && STUDIO_EMAIL_HASHES.includes(createHash("sha256").update(email.trim().toLowerCase()).digest("hex"));
}
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export async function GET(req: Request) {
  if (!(await allowed(req))) return Response.json({ error: "studio" }, { status: 403 });
  const hub: Hub = { on: !!KEY, accounts: [], published: [], comments: [], errors: [] };
  if (!hub.on) return Response.json(hub);
  try {
    const channels = await channelsOf();
    hub.accounts = NETWORKS.map((network): Account => {
      const c = channels.find((x) => x.service === network);
      const why = !c
        ? "pas connecté à Buffer"
        : c.isDisconnected
          ? "à reconnecter dans Buffer"
          : c.isLocked
            ? "bloqué par le plan de Buffer"
            : network === "instagram" && c.type === "profile"
              ? "compte perso : passe-le en compte professionnel dans l'appli"
              : null;
      return { network, name: c?.name ?? null, link: c?.externalLink ?? null, why };
    });
    // one of the two failing (a right the key lacks) leaves the other on screen
    const [published, comments] = channels.length ? await Promise.allSettled([publishedOf(channels), commentsOf(channels)]) : [];
    if (published?.status === "fulfilled") hub.published = published.value;
    else if (published) hub.errors.push(`Publications : ${message(published.reason)}`);
    if (comments?.status === "fulfilled") hub.comments = comments.value;
    else if (comments) hub.errors.push(`Commentaires : ${message(comments.reason)}`);
  } catch (e) {
    hub.errors.push(message(e));
  }
  return Response.json(hub);
}

/**
 * `reply` to a comment, `dismiss` it (nothing to answer), `cancel` a post given to Buffer and not out yet; `tracks` (trending, or
 * `text` searched), `preview` of a track, `music` of a post's Reel
 */
export async function POST(req: Request) {
  if (!(await allowed(req))) return Response.json({ error: "studio" }, { status: 403 });
  if (!KEY) return Response.json({ error: "Buffer n'est pas branché" }, { status: 503 });
  const body = (await req.json().catch(() => null)) as {
    action?: string;
    id?: string;
    text?: string;
    platform?: string;
    track?: Track | null;
  } | null;
  if (body?.action === "tracks")
    try {
      return Response.json(await tracksOf(body.text?.trim() ?? ""));
    } catch (e) {
      return Response.json({ error: message(e) }, { status: 502 });
    }
  const id = body?.id;
  if (!id) return Response.json({ error: "id" }, { status: 400 });
  try {
    if (body.action === "reply") {
      const text = body.text?.trim();
      if (!text) return Response.json({ error: "réponse vide" }, { status: 400 });
      const d = await buffer<{ replyToEngagement: { message?: string } }>(M_REPLY, { input: { engagementId: id, engagementType: "comment", text } });
      if (d.replyToEngagement.message) throw new Error(d.replyToEngagement.message);
    } else if (body.action === "dismiss") {
      const d = await buffer<{ dismissEngagement: { message?: string } }>(M_DISMISS, { input: { engagementId: id, engagementType: "comment" } });
      if (d.dismissEngagement.message) throw new Error(d.dismissEngagement.message);
    } else if (body.action === "preview") {
      const d = await buffer<{ instagramAudioPreview: { dataUrl?: string } }>(Q_PREVIEW, { channel: await instagramChannel(), id, url: body.text || null });
      if (!d.instagramAudioPreview.dataUrl) throw new Error(RECONNECT);
      return Response.json({ url: d.instagramAudioPreview.dataUrl });
    } else if (body.action === "music") {
      await setMusic(id, body.track ?? null);
    } else if (body.action === "cancel" && body.platform) {
      const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
      if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY missing");
      const row = `${SUPABASE_URL}/rest/v1/social_auto?post_id=eq.${encodeURIComponent(id)}&platform=eq.${encodeURIComponent(body.platform)}&status=eq.scheduled`;
      const headers = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
      const [found] = (await (await fetch(`${row}&select=buffer_id`, { headers, cache: "no-store" })).json()) as { buffer_id: string }[];
      if (!found) return Response.json({ error: "déjà parti, ou pas programmé" }, { status: 409 });
      const d = await buffer<{ deletePost: { message?: string } }>(M_DELETE, { input: { id: found.buffer_id } });
      if (d.deletePost.message) throw new Error(d.deletePost.message);
      // its row stays: publish.mjs won't give it again
      const w = await fetch(row, { method: "PATCH", headers, body: JSON.stringify({ status: "cancelled", updated_at: new Date().toISOString() }) });
      if (!w.ok) throw new Error(`social_auto: ${w.status}`);
    } else return Response.json({ error: "action" }, { status: 400 });
    return Response.json({ ok: true });
  } catch (e) {
    console.error("[studio]", e);
    return Response.json({ error: message(e) }, { status: 502 });
  }
}
