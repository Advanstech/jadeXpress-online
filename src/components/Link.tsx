import NextLink from "next/link";
import type { CSSProperties, ReactNode, MouseEvent } from "react";

type To = string | { pathname: string; search?: string; hash?: string };

export function Link({
  to,
  className,
  style,
  onClick,
  children,
}: {
  to: To;
  className?: string;
  style?: CSSProperties;
  onClick?: (e: MouseEvent<HTMLAnchorElement>) => void;
  children: ReactNode;
}) {
  return (
    <NextLink
      href={to as never}
      className={className}
      style={style}
      onClick={onClick}
    >
      {children}
    </NextLink>
  );
}
