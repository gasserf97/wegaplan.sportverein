import Image from "next/image";
import { MARKETING_BRAND } from "@/lib/marketing";

type MarketingLogoProps = {
  variant?: "light" | "dark" | "mark";
  className?: string;
  priority?: boolean;
};

const SOURCES = {
  light: {
    src: "/wegaclub-logo.png",
    width: 1509,
    height: 359,
  },
  dark: {
    src: "/wegaclub-logo-on-dark.png",
    width: 1509,
    height: 359,
  },
  mark: {
    src: "/wegaclub-icon.png",
    width: 584,
    height: 584,
  },
} as const;

export function MarketingLogo({
  variant = "light",
  className = "h-9 w-auto sm:h-10",
  priority = false,
}: MarketingLogoProps) {
  const asset = SOURCES[variant];
  return (
    <Image
      src={asset.src}
      alt={MARKETING_BRAND}
      width={asset.width}
      height={asset.height}
      className={className}
      priority={priority}
    />
  );
}
