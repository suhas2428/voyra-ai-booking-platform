import type { ReactNode, SVGProps } from "react";

function Icon({ children, ...rest }: SVGProps<SVGSVGElement> & { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width="1.25em" height="1.25em" fill="none" stroke="currentColor" strokeWidth="1.9"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...rest}>
      {children}
    </svg>
  );
}

type IconProps = SVGProps<SVGSVGElement>;

export const BusIcon = (p: IconProps) => (
  <Icon {...p}><path d="M4 17V6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5V17M4 12h16M3 17h18M12 4v8" /><circle cx="7.5" cy="18.5" r="1.8" /><circle cx="16.5" cy="18.5" r="1.8" /></Icon>
);
export const FilmIcon = (p: IconProps) => (
  <Icon {...p}><path d="M3 7.5h18M3 16.5h18M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM8 4v3.5M12 4v3.5M16 4v3.5M8 16.5V20M12 16.5V20M16 16.5V20" /></Icon>
);
export const BikeIcon = (p: IconProps) => (
  <Icon {...p}><circle cx="5.5" cy="16.5" r="3" /><circle cx="18.5" cy="16.5" r="3" /><path d="M5.5 16.5 9 11h6l3.5 5.5M8.5 16.5h6.5M15 11l-1.5-4H16M7 9h4" /></Icon>
);
export const SwapIcon = (p: IconProps) => <Icon {...p}><path d="M8 4v15m0 0-4-4m4 4 4-4M16 20V5m0 0-4 4m4-4 4 4" /></Icon>;
export const StarIcon = (p: IconProps) => <Icon {...p} fill="currentColor" stroke="none"><path d="m12 2.8 2.8 5.9 6.4.9-4.6 4.5 1.1 6.4L12 17.4l-5.7 3.1 1.1-6.4L2.8 9.6l6.4-.9z" /></Icon>;
export const ClockIcon = (p: IconProps) => <Icon {...p}><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5l3.5 2" /></Icon>;
export const AlertIcon = (p: IconProps) => <Icon {...p}><path d="M12 8v5M12 16.5v.1M10.4 4 2.9 17.2A1.8 1.8 0 0 0 4.5 20h15a1.8 1.8 0 0 0 1.6-2.8L13.6 4a1.8 1.8 0 0 0-3.2 0Z" /></Icon>;
export const WheelIcon = (p: IconProps) => <Icon {...p}><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="2.2" /><path d="M3.8 10.5 9.8 12M20.2 10.5 14.2 12M12 14.2v6.2" /></Icon>;
export const ExternalIcon = (p: IconProps) => <Icon {...p}><path d="M14 5h5v5M19 5l-8 8M18 14v4a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18V7a1.5 1.5 0 0 1 1.5-1.5H10" /></Icon>;
export const TicketIcon = (p: IconProps) => <Icon {...p}><path d="M3 8V6.5A1.5 1.5 0 0 1 4.5 5h15A1.5 1.5 0 0 1 21 6.5V8a4 4 0 0 0 0 8v1.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5V16a4 4 0 0 0 0-8ZM14.5 8.5v1M14.5 11.5v1M14.5 14.5v1" /></Icon>;
export const MicIcon = (p: IconProps) => <Icon {...p}><path d="M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3ZM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" /></Icon>;
export const PauseIcon = (p: IconProps) => <Icon {...p}><path d="M8.5 5.5v13M15.5 5.5v13" strokeWidth="3" /></Icon>;
export const KeyboardIcon = (p: IconProps) => <Icon {...p}><path d="M4.5 6h15A1.5 1.5 0 0 1 21 7.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 16.5v-9A1.5 1.5 0 0 1 4.5 6ZM7 10h.1M10.3 10h.1M13.6 10h.1M17 10h.1M8 14h8" /></Icon>;
export const SendIcon = (p: IconProps) => <Icon {...p}><path d="M5 12h13M12.5 6l6 6-6 6" /></Icon>;
export const CloseIcon = (p: IconProps) => <Icon {...p}><path d="m6 6 12 12M18 6 6 18" /></Icon>;
