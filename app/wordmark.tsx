import Image from "next/image";
import { sitePath } from "./site-mode";
import styles from "./wordmark.module.css";

export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className={compact ? styles.compact : styles.mark}>
      <Image
        src={sitePath + "/sphere-rise.svg"}
        width={48}
        height={48}
        loading="eager"
        alt=""
      />
      <span className={styles.name}>
        <b>SWETARK</b>Business<span>Sphere</span>
      </span>
    </span>
  );
}
