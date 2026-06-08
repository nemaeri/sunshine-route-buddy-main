import logoUrl from "@/assets/jayden-logo.jpeg";
import { cn } from "@/lib/utils";

type SchoolLogoProps = {
  className?: string;
  imageClassName?: string;
  src?: string | null;
  alt?: string;
};

export const schoolLogoUrl = logoUrl;

export function SchoolLogo({
  className,
  imageClassName,
  src,
  alt = "Jayden Educational Centre logo",
}: SchoolLogoProps) {
  return (
    <span className={cn("inline-flex items-center justify-center overflow-hidden bg-white", className)}>
      <img
        src={src || logoUrl}
        alt={alt}
        className={cn("h-full w-full object-contain", imageClassName)}
      />
    </span>
  );
}
