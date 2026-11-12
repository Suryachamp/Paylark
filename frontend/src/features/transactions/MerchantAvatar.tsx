import styles from "./MerchantAvatar.module.css";

// Deterministic hue per merchant so the same merchant always looks the same.
function hue(name: string): number {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360;
  return h;
}

export function MerchantAvatar({ name, size = 32 }: { name: string; size?: number }) {
  const initials = name
    .replace(/[^A-Za-z0-9 ]/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return (
    <span className={styles.avatar} style={{ "--h": hue(name), width: size, height: size } as React.CSSProperties} aria-hidden>
      {initials || "?"}
    </span>
  );
}
