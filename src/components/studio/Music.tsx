"use client";

import { useEffect, useRef, useState } from "react";
import { sfx } from "@/lib/sound";
import type { Track } from "@/lib/studioHub";
import { api, type HubState } from "./Hub";
import styles from "./Studio.module.css";

const length = (ms: number) => `${Math.floor(ms / 6e4)}:${String(Math.round(ms / 1000) % 60).padStart(2, "0")}`;

/** The music of a post's Reel: Instagram's trending songs, a search, a listen, one tap to pick (app/api/studio `tracks`). */
export function Music({ postId, state }: { postId: string; state: HubState }) {
  const picked = state.music.get(postId);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [tracks, setTracks] = useState<Track[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [playing, setPlaying] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  /** the last search asked: a slower answer to an older one is dropped */
  const asked = useRef(0);
  useEffect(() => () => audio.current?.pause(), []);

  const find = async (text: string) => {
    const n = ++asked.current;
    setTracks(null);
    setError(null);
    try {
      const found = (await api({ action: "tracks", text })) as Track[];
      if (n === asked.current) setTracks(found);
    } catch (e) {
      if (n === asked.current) setError((e as Error).message);
    }
  };
  const stop = () => {
    audio.current?.pause();
    setPlaying(null);
  };
  const listen = async (t: Track) => {
    if (playing === t.id) return stop();
    // one element, started within the tap: Safari lets it play again after the wait below
    const a = (audio.current ??= new Audio());
    a.onended = () => setPlaying(null);
    setPlaying(t.id);
    try {
      if (!t.preview) throw new Error();
      a.src = t.preview;
      await a.play();
    } catch (e) {
      // another one was tapped meanwhile
      if ((e as Error).name === "AbortError") return;
      try {
        a.src = ((await api({ action: "preview", id: t.id, text: t.preview ?? "" })) as { url: string }).url;
        await a.play();
      } catch {
        setPlaying((p) => (p === t.id ? null : p));
      }
    }
  };
  const choose = async (t: Track | null) => {
    sfx[t ? "plus" : "minus"]();
    stop();
    setSaving(true);
    const why = await state.pick(postId, t);
    setSaving(false);
    setError(why);
    if (!why) setOpen(false);
  };

  return (
    <div className={styles.music}>
      <button
        className={styles.musicHead}
        aria-expanded={open}
        onClick={() => {
          sfx.click();
          if (open) stop();
          else if (!tracks) void find(q.trim());
          setOpen(!open);
        }}
      >
        🎵 {picked ? <b>{[picked.title, picked.displayArtist ?? picked.creatorUsername].filter(Boolean).join(" · ")}</b> : "Musique du Reel"}
        <i>{open ? "▾" : picked ? "changer" : "choisir"}</i>
      </button>
      {open && (
        <div className={styles.musicBody}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              stop();
              void find(q.trim());
            }}
          >
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher, ou les tendances" enterKeyHint="search" aria-label="Chercher une musique" />
            <button>🔍</button>
          </form>
          {error && <p className={styles.warn}>{error}</p>}
          {!tracks && !error && <p>Chargement…</p>}
          {tracks && !tracks.length && <p>Rien trouvé.</p>}
          {tracks && (
            <ul>
              {tracks.map((t) => (
                <li key={t.id}>
                  <button className={styles.listen} onClick={() => void listen(t)} aria-label={playing === t.id ? "Arrêter" : `Écouter ${t.title}`}>
                    {t.cover && <img src={t.cover} alt="" loading="lazy" />}
                    <span>{playing === t.id ? "■" : "▶"}</span>
                  </button>
                  <span className={styles.track}>
                    <b>{t.title}</b>
                    <small>{[t.by, length(t.duration), t.type === "originalSound" && "son original"].filter(Boolean).join(" · ")}</small>
                  </span>
                  <button className={styles.pick} disabled={saving} onClick={() => void choose(t)}>
                    Choisir
                  </button>
                </li>
              ))}
            </ul>
          )}
          {picked && (
            <button className={styles.more} disabled={saving} onClick={() => void choose(null)}>
              ✕ Sans musique
            </button>
          )}
        </div>
      )}
    </div>
  );
}
