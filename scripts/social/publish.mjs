// Publishes the social posts by itself (Johan, 2027-01-01: he forgot most of them). Each post of the `social` branch goes to
// Buffer, which holds the keys of Instagram and TikTok (an app of our own could only post to TikTok in private until TikTok
// audits it) and publishes it at its time, caption included. Buffer is also where Johan sees the week, its numbers, the comments.
//
//   node scripts/social/publish.mjs --social ../social [--dry]
//
// The coming week's posts are given as soon as they're drawn, and brought up to date at each run until they go out (the
// prices are drawn again the day before and the day, social-post.yml). What Johan changes in Buffer stays: a caption he
// rewrote, another time, a music, a post deleted. Supabase `social_auto` (docs/supabase.sql) holds what was given, one row
// per post and platform: a post never goes out twice. `"auto": false` in its post.json: Buffer reminds Johan on his phone
// instead, and he finishes it in the app (a sticker, a countdown).
// Env: BUFFER_API_KEY (scopes: account, posts and assets, read and write), SUPABASE_SERVICE_ROLE_KEY.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";

const args = process.argv.slice(2);
const SOCIAL = resolve(args.includes("--social") ? args[args.indexOf("--social") + 1] : "../social");
const DRY = args.includes("--dry");
/** days ahead given to Buffer: a week (its free plan holds 10 coming posts per account, a week is 6 at most) */
const AHEAD = 7;
const { BUFFER_API_KEY, SUPABASE_SERVICE_ROLE_KEY } = process.env;
const SUPABASE_URL = "https://xwqhucccldraieyiycvt.supabase.co";
/** only accounts with this in their name: another one connected to the same Buffer never gets a NookDex post */
const ACCOUNT = "nookdex";
const NETWORK = { instagram: "instagram", reels: "instagram", tiktok: "tiktok" };

if (!BUFFER_API_KEY) {
  console.log("::warning::BUFFER_API_KEY is not set: nothing is published, the posts wait");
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
const dayIn = (n) => {
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const tomorrow = dayIn(1);
const lastDay = dayIn(AHEAD);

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
const Q_POST = `query($id: PostId!) {
  post(input: { id: $id }) {
    id status text dueAt sentAt externalLink error { message }
    metadata { ... on InstagramPostMetadata {
      type shouldShareToFeed audio { id title type duration displayArtist creatorUsername audioVolume videoVolume }
    } }
  }
}`;
const M_CREATE = `mutation($input: CreatePostInput!) {
  createPost(input: $input) { __typename ... on PostActionSuccess { post { id status dueAt text } } ... on MutationError { message } }
}`;
const M_EDIT = `mutation($input: EditPostInput!) {
  editPost(input: $input) { __typename ... on PostActionSuccess { post { id status text } } ... on MutationError { message } }
}`;
const M_DELETE = `mutation($input: DeletePostInput!) {
  deletePost(input: $input) { __typename ... on MutationError { message } }
}`;
/** the post a mutation answers with, or its refusal */
function made(answer) {
  if (answer.post) return answer.post;
  const e = new BufferError(answer.message ?? answer.__typename, answer.__typename);
  // this one may come after the post was made
  e.refused = answer.__typename !== "UnexpectedError";
  throw e;
}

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

/** 5 hashtags at most ("#1" is a rank) */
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

const sha = (...parts) => parts.reduce((h, p) => h.update(p), createHash("sha1")).digest("hex");
/** what a post is made of today: its files and its caption */
function contentOf(post, platform) {
  const { files, text, metadata } = shapeOf(post, platform);
  const paths = files.map((f) => join(SOCIAL, "renders", f));
  const drawn = paths.length > 0 && paths.every(existsSync);
  return { paths, drawn, text: fewerTags(text), metadata, files: drawn ? sha(...paths.map((p) => readFileSync(p))) : null };
}

/* ---------------- 1. what became of the posts given before ---------------- */

const rows = await db(`social_auto?select=*&created_at=gte.${new Date(now - 30 * 864e5).toISOString()}`);
for (const row of rows.filter((r) => r.status === "scheduled" && new Date(r.due_at) < now)) {
  const name = `${row.post_id} (${row.platform})`;
  try {
    const { post } = await buffer(Q_POST, { id: row.buffer_id });
    if (post.status === "sent") {
      console.log(`${name}: published ${post.externalLink ?? ""}`);
      if (!DRY) await setRow(row.post_id, row.platform, { status: "sent", link: post.externalLink, error: null });
    } else if (post.status === "error") {
      problem(`${name}: refused, ${post.error?.message ?? "no reason given"}`);
      if (!DRY) await setRow(row.post_id, row.platform, { status: "error", error: post.error?.message ?? "refused" });
    } else {
      // moved to another time in Buffer, or a reminder Johan hasn't followed yet
      console.log(`${name}: still ${post.status}`);
      if (!DRY && post.dueAt && new Date(post.dueAt) > now) await setRow(row.post_id, row.platform, { due_at: post.dueAt });
    }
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

/* ---------------- 2. the coming week ---------------- */

const { posts } = JSON.parse(readFileSync(join(SOCIAL, "renders", "index.json"), "utf8"));
const given = new Map(rows.map((r) => [`${r.post_id}|${r.platform}`, r]));
const due = posts
  .filter((p) => p.date >= today && p.date <= lastDay)
  .sort((a, b) => (a.date < b.date ? -1 : 1))
  .flatMap((post) => post.platforms.map((platform) => ({ post, platform })));
let channels = null;
const channelOf = async (platform) => {
  channels ??= await channelsOf();
  const channel = channels[NETWORK[platform]];
  const why = blocked(NETWORK[platform], channel);
  if (why) throw new Error(why);
  return channel;
};
const uploadAll = async (paths, org) => {
  const assets = [];
  for (const p of paths) assets.push(await upload(p, org));
  return assets;
};

/** a post Buffer holds already: drawn again since (the day's prices), its new pictures and caption replace the old ones */
async function refresh(post, platform, row, name) {
  // too close to its time: Buffer may be sending it
  if (row.status !== "scheduled" || new Date(row.due_at) - now < 10 * 6e4) return;
  const { post: held } = await buffer(Q_POST, { id: row.buffer_id });
  if (held.status !== "scheduled") return;
  if (post.doubts?.length) {
    // taken back from Buffer, and given again the day its prices are sound
    problem(`${name}: taken back, price to check: ${post.doubts.join(" ; ")}`);
    if (DRY) return;
    const { deletePost } = await buffer(M_DELETE, { input: { id: row.buffer_id } });
    if (deletePost.message) throw new Error(`still at Buffer, delete it there: ${deletePost.message}`);
    await db(rowOf(row.post_id, row.platform), { method: "DELETE" });
    return;
  }
  const c = contentOf(post, platform);
  const edit = {};
  const was = row.content;
  if (was && c.drawn && was.files !== c.files) edit.assets = true;
  // his own words in Buffer are never overwritten
  if (was && was.text !== sha(c.text) && was.held === sha(held.text)) edit.text = c.text;
  // a music added to the Reel in Buffer: our own tune must not play under it
  const song = held.metadata?.audio;
  if (song?.videoVolume) {
    const { id, ...audio } = song;
    edit.metadata = {
      instagram: { type: held.metadata.type, shouldShareToFeed: held.metadata.shouldShareToFeed, audio: { ...audio, audioId: id, videoVolume: 0 } },
    };
  }
  if (!Object.keys(edit).length) return;
  console.log(`${name}: brought up to date (${Object.keys(edit).join(", ")})${DRY ? " (dry run)" : ""}`);
  if (DRY) return;
  if (edit.assets) edit.assets = await uploadAll(c.paths, (await channelOf(platform)).org);
  const edited = made((await buffer(M_EDIT, { input: { id: row.buffer_id, ...edit } })).editPost);
  if (was)
    await setRow(row.post_id, row.platform, {
      content: { files: edit.assets ? c.files : was.files, text: edit.text ? sha(c.text) : was.text, held: edit.text ? sha(edited.text) : was.held },
    });
}

for (const { post, platform } of due) {
  const name = `${post.id} (${platform})`;
  const row = given.get(`${post.id}|${platform}`);
  // what can wait for a later run isn't a failure yet
  const soon = post.date <= tomorrow;
  let claimed = false;
  try {
    if (row) {
      await refresh(post, platform, row, name);
      continue;
    }
    if (post.doubts?.length) throw new Error(`held back, price to check: ${post.doubts.join(" ; ")}`);
    const source = join(SOCIAL, "posts", post.id, "post.json");
    const { auto, note } = existsSync(source) ? JSON.parse(readFileSync(source, "utf8")) : {};
    const byHand = auto === false;
    const c = contentOf(post, platform);
    // what's left to do, shown with Buffer's reminder
    if (byHand && note && c.metadata?.instagram) c.metadata.instagram.stickerFields = { other: note };
    if (!c.drawn) throw new BufferError("its pictures or video aren't drawn", "LATER");
    const channel = await channelOf(platform);
    // its time already gone by (a late run): in 5 minutes
    const at = new Date(Math.max(paris(post.date, post.time ?? "18:30").getTime(), now.getTime() + 5 * 6e4));
    if (parisDay(at) !== post.date) throw new Error("too late for its day");
    console.log(`${name}: ${c.paths.length} file(s), ${at.toISOString()}${byHand ? ", a reminder on the phone" : ""}${DRY ? " (dry run)" : ""}`);
    if (DRY) continue;
    const assets = await uploadAll(c.paths, channel.org);
    // claimed first: if the answer gets lost, the next run must not post it again
    await db("social_auto", { method: "POST", body: JSON.stringify({ post_id: post.id, platform, due_at: at.toISOString(), status: "claimed" }) });
    claimed = true;
    const { createPost } = await buffer(M_CREATE, {
      input: {
        channelId: channel.id,
        text: c.text,
        assets,
        metadata: c.metadata,
        schedulingType: byHand ? "notification" : "automatic",
        mode: "customScheduled",
        dueAt: at.toISOString(),
      },
    });
    const { id, text } = made(createPost);
    await setRow(post.id, platform, { status: "scheduled", buffer_id: id, content: { files: c.files, text: sha(c.text), held: sha(text) } });
  } catch (e) {
    // refused outright: nothing is at Buffer, the next run tries again
    if (claimed && e.refused) await db(rowOf(post.id, platform), { method: "DELETE" });
    if (row && ["NOT_FOUND", "NotFoundError"].includes(e.code)) {
      console.log(`${name}: deleted in Buffer, left alone`);
      if (!DRY) await setRow(row.post_id, row.platform, { status: "cancelled" });
    } else if (!soon && !row && ["LATER", "LimitReachedError"].includes(e.code)) console.log(`${name}: later, ${e.message}`);
    else problem(`${name}: ${e.message}`);
  }
}
if (!due.length) console.log(`nothing until ${lastDay}`);
if (process.env.GITHUB_STEP_SUMMARY && problems.length) writeFileSync(process.env.GITHUB_STEP_SUMMARY, problems.map((p) => `- ${p}`).join("\n") + "\n");
// a red run: GitHub mails Johan
if (problems.length) process.exitCode = 1;
