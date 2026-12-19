import Image from "next/image";

/**
 * Theme-aware Outpost mascot mark: dark ink silhouette in light mode, white silhouette in dark mode.
 */
export function BrandMascot({
  size = 20,
  alt = "",
  className = "",
}: {
  size?: number;
  alt?: string;
  className?: string;
}) {
  return (
    <>
      <Image
        src="/brand/mascot.png"
        alt={alt}
        width={size}
        height={size}
        className={`dark:hidden ${className}`}
      />
      <Image
        src="/brand/mascot-dark.png"
        alt={alt}
        width={size}
        height={size}
        className={`hidden dark:block ${className}`}
      />
    </>
  );
}
