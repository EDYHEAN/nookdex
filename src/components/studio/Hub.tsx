"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/cloud";
import { sfx } from "@/lib/sound";
import type { Comment, Hub, Network, Published, Track } from "@/lib/studioHub";
import styles from "./Studio.module.css";

/*
 * The studio's hub (Johan, 2027-01-01: one place for all of Instagram and TikTok): what goes out by itself, what's out with its
 * numbers, the comments and their answers. Data: app/api/studio (Buffer) and Supabase social_auto (scripts/social/publish.mjs).
 */

export interface AutoRow {
  post_id: string;
  platform: string;
  status: "claimed" | "scheduled" | "sent" | "error" | "cancelled";
  due_at: string | null;
  buffer_id: string | null;
  link: string | null;
  error: string | null;
}

/** a Reel's music as kept (Supabase social_music) */
interface Picked {
  title: string;
  displayArtist?: string | null;
  creatorUsername?: string | null;
}

const NET: Record<Network, string> = { instagram: "Insta", tiktok: "TikTok" };
const num = (n: number) => (n >= 10000 ? `${(n / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })}k` : Math.round(n).toLocaleString("fr-FR"));
const when = (iso: string | null) => {
  if (!iso) return "";
  const min = Math.round((Date.now() - +new Date(iso)) / 6e4);
  if (min < 60) return `il y a ${Math.max(1, min)} min`;
  if (min < 1440) return `il y a ${Math.round(min / 60)} h`;
  if (min < 10080) return `il y a ${Math.round(min / 1440)} j`;
  return new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
};

export async function api(body?: object) {
  const { data } = await supabase.auth.getSession();
  const r = await fetch("/api/studio", {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${data.session?.access_token ?? ""}`, "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  });
  const json = await r.json().catch(() => null);
  if (!r.ok) throw new Error(json?.error ?? `erreur ${r.status}`);
  return json;
}

export function useHub(on: boolean) {
  const [hub, setHub] = useState<Hub | null>(null);
  const [auto, setAuto] = useState<Map<string, AutoRow>>(new Map());
  /** post id -> its Reel's music */
  const [music, setMusic] = useState<Map<string, Picked>>(new Map());
  const [failed, setFailed] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const loadAuto = useCallback(async () => {
    const [{ data }, songs] = await Promise.all([
      supabase.from("social_auto").select("post_id, platform, status, due_at, buffer_id, link, error"),
      supabase.from("social_music").select("post_id, audio"),
    ]);
    if (songs.data) setMusic(new Map((songs.data as { post_id: string; audio: Picked }[]).map((r) => [r.post_id, r.audio])));
    if (data) setAuto(new Map((data as AutoRow[]).map((r) => [`${r.post_id}|${r.platform}`, r])));
  }, []);
  const load = useCallback(async () => {
    setBusy(true);
    try {
      const [h] = await Promise.all([api() as Promise<Hub>, loadAuto()]);
      setHub(h);
      setFailed(null);
    } catch (e) {
      setFailed((e as Error).message);
    }
    setBusy(false);
  }, [loadAuto]);
  useEffect(() => {
    // not on each focus: Buffer counts the requests
    if (on) void Promise.resolve().then(load);
  }, [on, load]);

  /** keeps a post from going out (given to Buffer already: taken back), or lets it go again */
  const hold = async (id: string, platforms: string[], stop: boolean) => {
    try {
      for (const platform of platforms) {
        const row = auto.get(`${id}|${platform}`);
        if (stop && row?.status === "scheduled") await api({ action: "cancel", id, platform });
        else if (stop && !row) {
          const { error } = await supabase.from("social_auto").insert({ post_id: id, platform, status: "cancelled" });
          if (error) throw new Error(error.message);
        } else if (!stop && row?.status === "cancelled") {
          const { error } = await supabase.from("social_auto").delete().match({ post_id: id, platform });
          if (error) throw new Error(error.message);
        }
      }
      return null;
    } catch (e) {
      return (e as Error).message;
    } finally {
      await loadAuto();
    }
  };
  const pick = async (id: string, track: Track | null) => {
    try {
      await api({ action: "music", id, track });
      return null;
    } catch (e) {
      return (e as Error).message;
    } finally {
      await loadAuto();
    }
  };
  const setComment = (id: string, status: Comment["status"]) => setHub((h) => h && { ...h, comments: h.comments.map((c) => (c.id === id ? { ...c, status } : c)) });
  return { hub, auto, music, pick, failed, busy, load, hold, setComment };
}
export type HubState = ReturnType<typeof useHub>;

/** one line on top: is it running, on both accounts? */
export function HubStatus({ state }: { state: HubState }) {
  const { hub, failed, busy, load } = state;
  return (
    <div className={styles.live}>
      {!hub && !failed && <span>Connexion aux comptes…</span>}
      {failed && <span className={styles.warn}>Stats indisponibles : {failed}</span>}
      {hub && !hub.on && <span className={styles.warn}>Publication automatique pas encore branchée</span>}
      {hub?.accounts.map((a) => (
        <span key={a.network} className={a.why ? styles.warn : styles.ok}>
          {a.why ? "⚠" : "●"} {NET[a.network]} {a.why ?? "auto"}
        </span>
      ))}
      {hub?.errors.map((e) => (
        <span key={e} className={styles.warn}>
          {e}
        </span>
      ))}
      <button
        onClick={() => {
          sfx.click();
          void load();
        }}
        disabled={busy}
        aria-label="Actualiser"
      >
        {busy ? "…" : "↻"}
      </button>
    </div>
  );
}

/* ---------------- what's out ---------------- */

const LABEL: [string, string, (v: number) => string][] = [
  ["views", "vues", num],
  ["reach", "comptes touchés", num],
  ["reactions", "j'aime", num],
  ["comments", "commentaires", num],
  ["shares", "partages", num],
  ["saves", "enregistrés", num],
  ["follows", "abonnés gagnés", num],
  ["averageTimeWatched", "regardé en moyenne", (v) => `${v.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} s`],
  ["engagementRate", "engagement", (v) => `${v.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`],
];
const of = (p: Published, k: string) => p.metrics?.[k] ?? 0;

/** a post's name: the studio's title when it came from here, else its caption's first line */
const useNames = (state: HubState, titles: Map<string, string>) =>
  useMemo(() => {
    const out = new Map<string, string>();
    for (const p of state.hub?.published ?? []) out.set(p.id, p.text.split("\n")[0] || "(sans légende)");
    for (const r of state.auto.values()) if (r.buffer_id && titles.has(r.post_id)) out.set(r.buffer_id, titles.get(r.post_id)!.replace(/^TikTok\s*:\s*/i, ""));
    return out;
  }, [state.hub, state.auto, titles]);

export function PublishedTab({ state, titles }: { state: HubState; titles: Map<string, string> }) {
  const [net, setNet] = useState<Network | null>(null);
  const [top, setTop] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [now] = useState(() => Date.now());
  const names = useNames(state, titles);
  const { hub } = state;
  if (!hub?.on) return null;
  const list = hub.published.filter((p) => !net || p.network === net).sort((a, b) => (top ? of(b, "views") - of(a, "views") : b.at.localeCompare(a.at)));
  const month = list.filter((p) => now - +new Date(p.at) < 30 * 864e5);
  const sum = (k: string) => num(month.reduce((t, p) => t + of(p, k), 0));
  const pick = (fn: () => void) => () => {
    sfx.click();
    fn();
  };
  return (
    <>
      <div className={styles.chips}>
        {([null, "instagram", "tiktok"] as const).map((n) => (
          <button key={n ?? "all"} className={net === n ? styles.on : ""} onClick={pick(() => setNet(n))}>
            {n ? NET[n] : "Tout"}
          </button>
        ))}
        <button className={styles.sort} onClick={pick(() => setTop(!top))}>
          {top ? "★ Les plus vus" : "↓ Récents"}
        </button>
      </div>
      <div className={styles.tiles}>
        {[
          [String(month.length), "posts"],
          [sum("views"), "vues"],
          [sum("reactions"), "j'aime"],
          [sum("comments"), "comm."],
        ].map(([n, l]) => (
          <div key={l}>
            <b>{n}</b>
            {l}
          </div>
        ))}
      </div>
      <p className={styles.small}>Sur 30 jours. Les chiffres arrivent un jour après le post, puis chaque jour pendant un mois.</p>
      {!list.length && <p className={styles.empty}>Rien de publié pour l&apos;instant.</p>}
      {list.map((p) => (
        <article key={p.id} className={styles.post}>
          <button className={styles.row} onClick={pick(() => setOpen(open === p.id ? null : p.id))} aria-expanded={open === p.id}>
            {p.thumb ? <img className={styles.thumb} src={p.thumb} alt="" loading="lazy" /> : <span className={styles.thumb} />}
            <span className={styles.info}>
              <span className={styles.date}>
                <i className={styles[`n_${p.network}`]}>{NET[p.network]}</i>
                {when(p.at)}
              </span>
              <b>{names.get(p.id)}</b>
              <span className={styles.nums}>{p.metrics ? `▶ ${num(of(p, "views"))}  ♥ ${num(of(p, "reactions"))}  ✉ ${num(of(p, "comments"))}  ↗ ${num(of(p, "shares"))}` : "chiffres demain"}</span>
            </span>
          </button>
          {open === p.id && (
            <div className={styles.body}>
              {p.metrics && (
                <dl className={styles.metrics}>
                  {/* TikTok leaves the reach out at times: a 0 there isn't one */}
                  {LABEL.filter(([k]) => p.metrics![k] !== undefined && !(k === "reach" && !p.metrics![k])).map(([k, label, show]) => (
                    <div key={k}>
                      <dt>{label}</dt>
                      <dd>{show(p.metrics![k])}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {hub.comments
                .filter((c) => c.post === p.id)
                .map((c) => (
                  <CommentCard key={c.id} c={c} state={state} />
                ))}
              {p.link && (
                <a className={styles.out} href={p.link} target="_blank" rel="noreferrer">
                  Voir sur {p.network === "tiktok" ? "TikTok" : "Instagram"} ↗
                </a>
              )}
            </div>
          )}
        </article>
      ))}
    </>
  );
}

/* ---------------- the comments ---------------- */

export const waiting = (hub: Hub | null) => hub?.comments.filter((c) => c.status === "unreplied").length ?? 0;

export function CommentsTab({ state, titles }: { state: HubState; titles: Map<string, string> }) {
  const names = useNames(state, titles);
  const { hub } = state;
  if (!hub?.on) return null;
  const todo = hub.comments.filter((c) => c.status === "unreplied");
  const rest = hub.comments.filter((c) => c.status !== "unreplied");
  return (
    <>
      <section className={styles.week}>
        <h2>À répondre · {todo.length}</h2>
        {!todo.length && <p className={styles.empty}>Tout est lu. ✓</p>}
        {todo.map((c) => (
          <CommentCard key={c.id} c={c} state={state} on={(c.post && names.get(c.post)) || undefined} card />
        ))}
      </section>
      {rest.length > 0 && (
        <section className={styles.week}>
          <h2>Déjà vus</h2>
          {rest.map((c) => (
            <CommentCard key={c.id} c={c} state={state} on={(c.post && names.get(c.post)) || undefined} card />
          ))}
        </section>
      )}
    </>
  );
}

/** a comment and its answer, sent to the network by the button and nothing else */
function CommentCard({ c, state, on, card }: { c: Comment; state: HubState; on?: string; card?: boolean }) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const act = async (action: "reply" | "dismiss") => {
    setSending(true);
    setError(null);
    try {
      await api({ action, id: c.id, text });
      sfx[action === "reply" ? "coin" : "minus"]();
      state.setComment(c.id, action === "reply" ? "replied" : "dismissed");
    } catch (e) {
      setError((e as Error).message);
    }
    setSending(false);
  };
  const open = c.status === "unreplied";
  return (
    <div className={`${styles.comment} ${card ? styles.post : ""} ${open ? "" : styles.done}`}>
      <p className={styles.date}>
        {c.avatar && <img src={c.avatar} alt="" loading="lazy" />}
        <strong>{c.author}</strong>
        <i className={styles[`n_${c.network}`]}>{NET[c.network]}</i>
        {when(c.at)}
        {c.status === "replied" || c.status === "replying" ? " · répondu ✓" : c.status === "dismissed" ? " · ignoré" : ""}
      </p>
      <p className={styles.said}>{c.text}</p>
      {on && <p className={styles.onPost}>sous « {on} »</p>}
      {open && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim() && !sending) void act("reply");
          }}
        >
          <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Ta réponse…" rows={2} aria-label={`Répondre à ${c.author}`} />
          <div>
            <button type="submit" disabled={!text.trim() || sending}>
              {sending ? "envoi…" : "Répondre"}
            </button>
            <button type="button" disabled={sending} onClick={() => void act("dismiss")}>
              Ignorer
            </button>
            <a href={c.link} target="_blank" rel="noreferrer">
              Voir ↗
            </a>
          </div>
        </form>
      )}
      {error && <p className={styles.fail}>{error}</p>}
    </div>
  );
}
