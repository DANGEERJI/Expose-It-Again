import React from "react";
import { cn } from "@/lib/cn";
import { getAvatarColors, getAvatarInitial } from "@/lib/avatar";

export interface AvatarProps extends React.HTMLAttributes<HTMLDivElement> {
  username?: string;
  size?: 28 | 36 | 40 | 48 | 72;
}

const sizeClasses: Record<number, string> = {
  28: "w-7 h-7 text-xs",
  36: "w-9 h-9 text-sm",
  40: "w-10 h-10 text-sm font-semibold",
  48: "w-12 h-12 text-base font-semibold",
  72: "w-[72px] h-[72px] text-2xl font-semibold",
};

export function Avatar({
  username = "",
  size = 36,
  className,
  style,
  ...props
}: AvatarProps) {
  const { bg, fg } = getAvatarColors(username);
  const initial = getAvatarInitial(username);

  return (
    <div
      aria-label={`Avatar for ${username || "user"}`}
      style={{
        backgroundColor: bg,
        color: fg,
        ...style,
      }}
      className={cn(
        "rounded-full flex items-center justify-center font-medium select-none shrink-0",
        sizeClasses[size] || sizeClasses[36],
        className
      )}
      {...props}
    >
      <span>{initial}</span>
    </div>
  );
}

