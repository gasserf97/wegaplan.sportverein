import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

type ClubLogoProps = {
  variant?: "icon" | "wordmark" | "mark";
  href?: string | null;
  className?: string;
  priority?: boolean;
  alt?: string;
  src?: string | null;
};

const SIZE = {
  icon: { width: 40, height: 40, className: "size-9 sm:size-10" },
  wordmark: { width: 180, height: 48, className: "h-8 w-auto sm:h-9" },
  mark: { width: 120, height: 130, className: "h-14 w-auto" },
} as const;

export function ClubLogo({
  variant = "wordmark",
  href = "/",
  className,
  priority = false,
  alt = "",
  src: srcOverride = null,
}: ClubLogoProps) {
  const src = srcOverride?.trim() || "";
  if (!src) return null;

  const size = SIZE[variant];
  const image = (
    <Image
      src={src}
      alt={alt}
      width={size.width}
      height={size.height}
      priority={priority}
      unoptimized
      className={cn("object-contain", size.className, className)}
    />
  );

  if (href === null) return image;
  return (
    <Link href={href} className="inline-flex items-center" aria-label={alt || undefined}>
      {image}
    </Link>
  );
}
