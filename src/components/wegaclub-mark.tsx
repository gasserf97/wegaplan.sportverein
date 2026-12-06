import Image from "next/image";
import { cn } from "@/lib/utils";

const WEGACLUB_URL = "https://www.wegaclub.com";

/** Passives wegaClub-Wortmarken-Link für Vereins-Footer. */
export function WegaClubMark({
  className,
  height = 20,
}: {
  className?: string;
  height?: number;
}) {
  const width = Math.round((height * 167) / 40);
  return (
    <a
      href={WEGACLUB_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex items-center opacity-80 transition-opacity hover:opacity-100",
        className,
      )}
      aria-label="wegaClub"
    >
      <Image
        src="/wegaclub-logo-footer.png"
        alt="wegaClub"
        width={width}
        height={height}
        className="h-[1.25rem] w-auto"
        unoptimized
      />
    </a>
  );
}
