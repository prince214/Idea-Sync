import Image from "next/image";
import { cn } from "@/lib/utils";

type AppIconProps = {
  size?: number;
  className?: string;
  priority?: boolean;
};

/** Brand mark from PWA icons (same asset as manifest / install). */
export function AppIcon({ size = 40, className, priority }: AppIconProps) {
  return (
    <Image
      src="/icon-192.png"
      alt=""
      width={size}
      height={size}
      className={cn("rounded-lg object-cover", className)}
      priority={priority}
      unoptimized
    />
  );
}