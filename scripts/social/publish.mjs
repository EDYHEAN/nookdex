// Publishes the social posts by itself (Johan, 2027-01-01: he forgot most of them in the studio). Each post of the `social`
// branch goes to Buffer, which holds the keys of Instagram and TikTok (an app of our own could only post to TikTok in
// private until TikTok audits it) and publishes it at its time, caption included.
//
//   node scripts/social/publish.mjs --social ../social [--tomorrow] [--dry]
//
// Today's posts, and tomorrow's with --tomorrow: GitHub starts scheduled runs up to 7 hours late, so a post is given to
// Buffer the evening before, once its prices are drawn (social-post.yml), and Buffer keeps the time. Supabase
// `social_auto` (docs/supabase.sql) holds what was given, one row per post and platform: a post never goes out twice. A post
// ticked « publié » in the studio, `"auto": false` in its post.json, or deleted in Buffer is left alone.
// A Reel gets the music picked for it in the studio (Supabase `social_music`); TikTok takes none from any API.
// Env: BUFFER_API_KEY (scopes: account, posts and assets, read and write), SUPABASE_SERVICE_ROLE_KEY.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";

const args = process.argv.slice(2);
const SOCIAL = resolve(args.includes("--social") ? args[args.indexOf("--social") + 1] : "../social");
const TOMORROW = args.includes("--tomorrow");
const DRY = args.includes("--dry");
const { BUFFER_API_KEY, SUPABASE_SERVICE_ROLE_KEY } = process.env;
const SUPABASE_URL = "https://xwqhucccldraieyiycvt.supabase.co";
/** only accounts with this in their name: another one connected to the same Buffer never gets a NookDex post */
const ACCOUNT = "nookdex";
const NETWORK = { instagram: "instagram", reels: "instagram", tiktok: "tiktok" };

if (!BUFFER_API_KEY) {
  console.log("::warning::BUFFER_API_KEY is not set: nothing is published, the posts wait in the studio");
  process.exit(0);
}
if (!SUPABASE_SERVICE_ROLE_KEY) throw new Error("SUPABASE_SERVICE_ROLE_KEY missing");

const problems = [];
const problem = (m) => {
  problems.push(m);
  console.log(`::error::${m}`);
};

/* ---------------- time: the posts' dates and hours are Paris's ---------------- */

const parisDay = (d) => d.toLocaleDateString("sv", { timeZone: "Europe/Paris" });
/** "2027-01-03", "18:30" in Paris -> the instant */
function paris(date, time) {
  const asUtc = new Date(`${date}T${time}:00Z`);
  const shown = new Date(asUtc.toLocaleString("sv", { timeZone: "Europe/Paris" }).replace(" ", "T") + "Z");
  return new Date(asUtc.getTime() - (shown - asUtc));
}
const now = new Date();
const today = parisDay(now);
const nextDay = new Date(`${today}T12:00:00Z`);
nextDay.setUTCDate(nextDay.getUTCDate() + 1);
const days = TOMORROW ? [today, nextDay.toISOString().slice(0, 10)] : [today];

/* ---------------- Supabase, Buffer ---------------- */

async function db(path, init = {}) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      ...init.headers,
    },
  });
  if (!r.ok) throw new Error(`Supabase ${path.split("?")[0]}: ${r.status} ${await r.text()}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}
const rowOf = (post_id, platform) => `social_auto?post_id=eq.${encodeURIComponent(post_id)}&platform=eq.${platform}`;
const setRow = (post_id, platform, patch) =>
  db(rowOf(post_id, platform), { method: "PATCH", body: JSON.stringify({ ...patch, updated_at: new Date().toISOString() }) });

/** an error Buffer answered with (`refused`: nothing was created), as opposed to no answer at all */
class BufferError extends Error {
  constructor(message, code) {
    super(message);
    this.refused = true;
    this.code = code;
  }
}
async function buffer(query, variables = {}) {
  const r = await fetch("https://api.buffer.com", {
    method: "POST",
    headers: { Authorization: `Bearer ${BUFFER_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  const body = await r.json().catch(() => null);
  if (body?.errors?.length) {
    const e = body.errors[0];
    const code = e.extensions?.code;
    // UNEXPECTED may come after the post was made: not a refusal
    if (code === "UNEXPECTED") throw new Error(`Buffer: ${e.message}`);
    throw new BufferError(`Buffer: ${e.message}`, code);
  }
  if (r.status === 429) throw new BufferError("Buffer: too many requests", "RATE_LIMIT_EXCEEDED");
  if (!r.ok || !body) throw new Error(`Buffer: HTTP ${r.status}`);
  return body.data;
}

const Q_ORGS = `query { account { organizations { id } } }`;
const Q_CHANNELS = `query($org: OrganizationId!) {
  channels(input: { organizationId: $org }) { id name displayName service type isDisconnected isLocked }
}`;
const Q_POST = `query($id: PostId!) { post(input: { id: $id }) { id status sentAt externalLink error { message } } }`;
const M_CREATE = `mutation($input: CreatePostInput!) {
  createPost(input: $input) { __typename ... on PostActionSuccess { post { id status dueAt } } ... on MutationError { message } }
}`;

/** each network's channel, in whichever organization of the account holds it */
async function channelsOf() {
  const out = {};
  const { account } = await buffer(Q_ORGS);
  for (const org of account.organizations) {
    const { channels } = await buffer(Q_CHANNELS, { org: org.id });
    for (const c of channels)
      if (`${c.name} ${c.displayName ?? ""}`.toLowerCase().includes(ACCOUNT) && !out[c.service]) out[c.service] = { ...c, org: org.id };
  }
  return out;
}
/** why a channel can't publish by itself, or null */
function blocked(network, c) {
  if (!c) return `no ${network} account named "${ACCOUNT}" is connected to Buffer`;
  if (c.isDisconnected) return `${network} is disconnected in Buffer: reconnect it there`;
  if (c.isLocked) return `${network} is locked in Buffer (plan limit)`;
  if (network === "instagram" && c.type === "profile") return "the Instagram account is a personal one: switch it to a professional account (free, in the app)";
  return null;
}

/** sends a file, whole (100 MB at most; ours are under 20), and gives its asset id */
async function upload(file, org) {
  const b64 = (s) => Buffer.from(s).toString("base64");
  const bytes = readFileSync(file);
  const r = await fetch("https://uploads.buffer.com/uploads", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${BUFFER_API_KEY}`,
      "Tus-Resumable": "1.0.0",
      "Content-Type": "application/offset+octet-stream",
      "Upload-Length": String(bytes.length),
      "Upload-Metadata": `filename ${b64(basename(file))},organizationId ${b64(org)}`,
    },
    body: bytes,
  });
  if (!r.ok) throw new Error(`upload of ${basename(file)}: ${r.status} ${(await r.text()).slice(0, 200)}`);
  const asset = await r.json();
  return file.endsWith(".mp4") ? { video: { id: asset.id } } : { image: { id: asset.id } };
}

/* ---------------- what a post becomes on each platform ---------------- */

/** 5 hashtags at most, like the studio ("#1" is a rank) */
const fewerTags = (caption) => {
  let n = 0;
  return caption
    .replace(/(^|\s)#[\p{L}_][\p{L}\p{N}_]*/gu, (tag) => (++n <= 5 ? tag : ""))
    .replace(/[ \t]+$/gm, "")
    .trimEnd();
};
function shapeOf(post, platform) {
  const short = post.captionTiktok ?? post.caption;
  if (platform === "instagram") {
    const story = post.format === "story";
    return { files: post.slides, text: story ? "" : post.caption, metadata: { instagram: { type: story ? "story" : "post", shouldShareToFeed: !story } } };
  }
  if (platform === "reels") return { files: [post.tiktok].filter(Boolean), text: short, metadata: { instagram: { type: "reel", shouldShareToFeed: true } } };
  if (post.tiktokAs === "photos") return { files: post.photos, text: short, metadata: { tiktok: { title: post.title.replace(/^TikTok\s*:\s*/i, "").slice(0, 90) } } };
  return { files: [post.tiktok].filter(Boolean), text: short, metadata: undefined };
}

/* ---------------- 1. what became of the posts given before ---------------- */

const rows = await db(`social_auto?select=*&created_at=gte.${new Date(now - 30 * 864e5).toISOString()}`);
for (const row of rows.filter((r) => r.status === "scheduled" && new Date(r.due_at) < now)) {
  const name = `${row.post_id} (${row.platform})`;
  try {
    const { post } = await buffer(Q_POST, { id: row.buffer_id });
    if (post.status === "sent") {
      console.log(`${name}: published ${post.externalLink ?? ""}`);
      if (DRY) continue;
      await db("social_done", {
        method: "POST",
        headers: { Prefer: "resolution=ignore-duplicates" },
        body: JSON.stringify({ post_id: row.post_id, platform: row.platform, done_at: post.sentAt ?? now.toISOString() }),
      });
      await setRow(row.post_id, row.platform, { status: "sent", link: post.externalLink, error: null });
    } else if (post.status === "error") {
      problem(`${name}: refused, ${post.error?.message ?? "no reason given"}`);
      if (!DRY) await setRow(row.post_id, row.platform, { status: "error", error: post.error?.message ?? "refused" });
    } else console.log(`${name}: still ${post.status}`);
  } catch (e) {
    // deleted in Buffer: Johan doesn't want it out
    if (e.code === "NOT_FOUND") {
      console.log(`${name}: deleted in Buffer, left alone`);
      if (!DRY) await setRow(row.post_id, row.platform, { status: "cancelled" });
    } else problem(`${name}: ${e.message}`);
  }
}
// a run cut short between the claim and Buffer's answer: it may be out or not, only eyes can tell
for (const row of rows.filter((r) => r.status === "claimed" && now - new Date(r.created_at) > 36e5)) {
  problem(`${row.post_id} (${row.platform}): no answer from Buffer, check there whether it was scheduled`);
  if (!DRY) await setRow(row.post_id, row.platform, { status: "error", error: "pas de réponse de Buffer : vérifie s'il y est" });
}

/* ---------------- 2. the posts of the day (and of tomorrow) ---------------- */

const { posts } = JSON.parse(readFileSync(join(SOCIAL, "renders", "index.json"), "utf8"));
const done = new Set((await db("social_done?select=post_id,platform")).map((r) => `${r.post_id}|${r.platform}`));
const music = new Map((await db("social_music?select=post_id,audio")).map((r) => [r.post_id, r.audio]));
const given = new Set(rows.map((r) => `${r.post_id}|${r.platform}`));
const due = posts.filter((p) => days.includes(p.date)).flatMap((post) => post.platforms.map((platform) => ({ post, platform })));
let channels = null;
for (const { post, platform } of due) {
  const key = `${post.id}|${platform}`;
  const name = `${post.id} (${platform})`;
  if (given.has(key)) continue;
  if (done.has(key)) {
    console.log(`${name}: already ticked in the studio`);
    continue;
  }
  const source = join(SOCIAL, "posts", post.id, "post.json");
  if (existsSync(source) && JSON.parse(readFileSync(source, "utf8")).auto === false) {
    console.log(`${name}: "auto": false, by hand`);
    continue;
  }
  let claimed = false;
  try {
    const { files, text, metadata } = shapeOf(post, platform);
    if (platform === "reels" && music.has(post.id)) metadata.instagram.audio = music.get(post.id);
    const paths = files.map((f) => join(SOCIAL, "renders", f));
    if (!paths.length || !paths.every(existsSync)) throw new Error("its pictures or video aren't drawn");
    channels ??= await channelsOf();
    const channel = channels[NETWORK[platform]];
    const why = blocked(NETWORK[platform], channel);
    if (why) throw new Error(why);
    // its time already gone by (a late run): in 5 minutes
    const at = new Date(Math.max(paris(post.date, post.time ?? "18:30").getTime(), now.getTime() + 5 * 6e4));
    if (parisDay(at) !== post.date) throw new Error("too late for its day");
    console.log(`${name}: ${files.length} file(s), ${at.toISOString()}${metadata?.instagram?.audio ? `, ♪ ${metadata.instagram.audio.title}` : ""}${DRY ? " (dry run)" : ""}`);
    if (DRY) continue;
    const assets = [];
    for (const p of paths) assets.push(await upload(p, channel.org));
    // claimed first: if the answer gets lost, the next run must not post it again
    await db("social_auto", { method: "POST", body: JSON.stringify({ post_id: post.id, platform, due_at: at.toISOString(), status: "claimed" }) });
    claimed = true;
    const create = async () => {
      const { createPost: made } = await buffer(M_CREATE, {
        input: {
          channelId: channel.id,
          text: fewerTags(text),
          assets,
          metadata,
          schedulingType: "automatic",
          mode: "customScheduled",
          dueAt: at.toISOString(),
        },
      });
      if (made.post) return made;
      const e = new BufferError(made.message ?? made.__typename);
      e.refused = made.__typename !== "UnexpectedError";
      throw e;
    };
    const made = await create().catch((e) => {
      if (!e.refused || !metadata?.instagram?.audio) throw e;
      // a song taken off Instagram since it was picked: the Reel goes out without it rather than not at all
      console.log(`::warning::${name}: refused with its music (${e.message}), sent without`);
      delete metadata.instagram.audio;
      return create();
    });
    await setRow(post.id, platform, { status: "scheduled", buffer_id: made.post.id });
  } catch (e) {
    problem(`${name}: ${e.message}`);
    // refused outright: nothing is at Buffer, the next run tries again
    if (claimed && e.refused) await db(rowOf(post.id, platform), { method: "DELETE" });
  }
}
if (!due.length) console.log(`nothing for ${days.join(", ")}`);
if (process.env.GITHUB_STEP_SUMMARY && problems.length) writeFileSync(process.env.GITHUB_STEP_SUMMARY, problems.map((p) => `- ${p}`).join("\n") + "\n");
// a red run: GitHub mails Johan
if (problems.length) process.exitCode = 1;
