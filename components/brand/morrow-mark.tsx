import type { SVGProps } from "react"

type MorrowMarkProps = Omit<SVGProps<SVGSVGElement>, "width" | "height" | "children"> & {
  size?: number
}

/** The approved master artwork. Keep the path and slit unchanged. */
export function MorrowMark({ size = 24, ...props }: MorrowMarkProps) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M8 56 A2 2 0 0 1 6 54 L6 28.6472 A2 2 0 0 1 6.3792 27.4755 L20.4012 8.0783 A2 2 0 0 1 22.0221 7.25 L25.8666 7.25 A2 2 0 0 1 27.6847 8.4167 L34.73948 23.80997 A2 2 0 0 1 34.63316 25.67747 L21.16734 47.96577 A2.0 2.0 0 0 0 24.59101 50.03423 L49.40315 8.96577 A2 2 0 0 1 51.11498 8.00000 L58 8 A2 2 0 0 1 60 10 V54 A2 2 0 0 1 58 56 H50 A2 2 0 0 1 48 54 V35 A2 2 0 0 0 46 33 H41.5452 A2 2 0 0 0 39.6100 34.4952 L34.3900 54.5048 A2 2 0 0 1 32.4548 56 Z" />
    </svg>
  )
}
