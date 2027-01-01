import type { Metadata } from "next";
import Link from "next/link";
import s from "@/components/shop/Shop.module.css";
import styles from "@/components/NotFound.module.css";
import { sceneImg } from "@/lib/scene";
import { serverLang } from "@/lib/serverLang";
import { SITE_NAME } from "@/lib/site";

/**
 * The 404 (2026-11-28), for an unknown address and every notFound(). One quiet screen since 2027-01-01 (Johan: « trop
 * d'infos, des boutons partout »): the desk at night, Warwick asleep on the lost card, one sentence, two ways out. No
 * bar, no tabs, no footer. Next adds the noindex. The pages that check their address before streaming (lib/pageGuards)
 * send it with a real 404 status.
 */
export async function generateMetadata(): Promise<Metadata> {
  const en = (await serverLang()) === "en";
  return { title: en ? `Page not found · ${SITE_NAME}` : `Page introuvable · ${SITE_NAME}` };
}

export default async function NotFound() {
  const en = (await serverLang()) === "en";
  const t = (fr: string, english: string) => (en ? english : fr);
  return (
    <main className={`${s.shop} ${styles.page}`}>
      {/* an unknown address takes generateMetadata's title, a notFound() thrown by a page its root layout's: this one wins there */}
      <title>{t(`Page introuvable · ${SITE_NAME}`, `Page not found · ${SITE_NAME}`)}</title>
      <div className={styles.scene} aria-hidden>
        <span className={styles.glow} />
        <span className={styles.card}>
          <span className={styles.stamp}>404</span>
        </span>
        <img className={styles.cat} src={sceneImg("cat-sleep.webp")} alt="" width={387} height={205} />
        <span className={styles.zzz}>
          <i>z</i>
          <i>z</i>
          <i>z</i>
        </span>
      </div>
      <h1 className={styles.title}>{t("Carte égarée", "Lost card")}</h1>
      <p className={styles.text}>{t("Cette page n'existe pas. Ou alors, Warwick dort dessus.", "This page doesn't exist. Or Warwick is sleeping on it.")}</p>
      <div className={styles.btns}>
        <Link prefetch={false} href={t("/", "/en")} className={`${s.btn} ${s.green}`}>
          {t("Retour au bureau", "Back to the desk")}
        </Link>
        <Link prefetch={false} href={t("/extensions", "/en/sets")} className={`${s.btn} ${styles.quiet}`}>
          {t("Voir les cartes", "See the cards")}
        </Link>
      </div>
    </main>
  );
}
