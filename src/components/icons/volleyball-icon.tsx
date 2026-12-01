import type { SVGProps } from "react";

/** Lucide-kompatibles Volleyball-Icon für die mobile Tab-Leiste. */
export function VolleyballIcon({
  className,
  ...props
}: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3c2.2 2.6 3.4 5.6 3.4 9s-1.2 6.4-3.4 9c-2.2-2.6-3.4-5.6-3.4-9s1.2-6.4 3.4-9Z" />
      <path d="M3.6 8.2c2.4 1.2 5.3 1.6 8.4 1.2 3.1-.4 6-.2 8.4.6" />
      <path d="M3.6 15.8c2.4-1.2 5.3-1.6 8.4-1.2 3.1.4 6 .2 8.4-.6" />
    </svg>
  );
}
