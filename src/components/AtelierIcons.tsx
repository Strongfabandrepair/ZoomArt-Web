import React from 'react';

export interface IconProps {
  className?: string;
  size?: number;
  color?: string;
}

const baseProps = (size: number, color: string, className?: string) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: color,
  strokeWidth: 1.75,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  className,
  'aria-hidden': true,
});

export const IconResume: React.FC<IconProps> = ({ size = 20, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 3v5h5" />
    <path d="M12 7v5l3 2" />
  </svg>
);

export const IconNew: React.FC<IconProps> = ({ size = 20, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5" />
    <path d="M12 11v6M9 14h6" />
  </svg>
);

export const IconSettings: React.FC<IconProps> = ({ size = 20, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <path d="M4 7h16M4 12h16M4 17h16" />
    <circle cx="9" cy="7" r="2" fill="#0E2D33" />
    <circle cx="15" cy="12" r="2" fill="#0E2D33" />
    <circle cx="10" cy="17" r="2" fill="#0E2D33" />
  </svg>
);

export const IconStudio: React.FC<IconProps> = ({ size = 20, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <circle cx="8.5" cy="9.5" r="1.5" />
    <path d="m21 15-5-5L5 20" />
  </svg>
);

export const IconGuide: React.FC<IconProps> = ({ size = 20, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H12v18H4.5A2.5 2.5 0 0 0 2 23V5.5Z" />
    <path d="M22 5.5A2.5 2.5 0 0 0 19.5 3H12v18h7.5A2.5 2.5 0 0 1 22 23V5.5Z" />
  </svg>
);

export const IconUndo: React.FC<IconProps> = ({ size = 20, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <path d="M9 14 4 9l5-5" />
    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </svg>
);

export const IconRedo: React.FC<IconProps> = ({ size = 20, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <path d="m15 14 5-5-5-5" />
    <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
  </svg>
);

export const IconSelect: React.FC<IconProps> = ({ size = 20, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" />
    <path d="m10 9 6 3-2.5 1-1 2.5-2.5-6.5Z" />
  </svg>
);

export const IconLayers: React.FC<IconProps> = ({ size = 20, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <path d="m12 3 9 4.5-9 4.5-9-4.5L12 3Z" />
    <path d="m3 12 9 4.5 9-4.5" />
    <path d="m3 16.5 9 4.5 9-4.5" />
  </svg>
);

export const IconImage: React.FC<IconProps> = ({ size = 20, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <circle cx="9" cy="10" r="1.5" />
    <path d="m21 16-5.5-5.5L7 19" />
  </svg>
);

export const IconExport: React.FC<IconProps> = ({ size = 20, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <path d="M12 3v12" />
    <path d="m7 10 5 5 5-5" />
    <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
  </svg>
);

export const IconMore: React.FC<IconProps> = ({ size = 20, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <circle cx="5" cy="12" r="1.5" fill={color} />
    <circle cx="12" cy="12" r="1.5" fill={color} />
    <circle cx="19" cy="12" r="1.5" fill={color} />
  </svg>
);

export const IconPencil: React.FC<IconProps> = ({ size = 20, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
    <path d="m14 6 4 4" />
  </svg>
);

export const IconMarker: React.FC<IconProps> = ({ size = 20, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <path d="m14 4 6 6-9 9-6-6 9-9Z" />
    <path d="m5 13-1 7 7-1" />
  </svg>
);

export const IconPaint: React.FC<IconProps> = ({ size = 20, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <path d="M18.4 3.6a2 2 0 0 1 2.8 2.8l-8.5 8.5a4 4 0 0 1-1.9 1l-3.8 1 1-3.8a4 4 0 0 1 1-1.9Z" />
    <path d="M6 19.5c-1.5 0-2.5-.8-2.5-2 0-1.4 1.5-2.5 3.2-2.5 1.3 0 2.3.8 2.3 2 0 1.4-1.3 2.5-3 2.5Z" />
  </svg>
);

export const IconSmudge: React.FC<IconProps> = ({ size = 20, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <path d="M12 3.5c3.5 5 6 8.2 6 11.2a6 6 0 1 1-12 0c0-3 2.5-6.2 6-11.2Z" />
  </svg>
);

export const IconSparkle: React.FC<IconProps> = ({ size = 20, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2L12 3Z" />
  </svg>
);

export const IconErase: React.FC<IconProps> = ({ size = 20, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <path d="m7 21-4.3-4.3a2 2 0 0 1 0-2.8L13.6 3a2 2 0 0 1 2.8 0l4.9 4.9a2 2 0 0 1 0 2.8L11 21H7Z" />
    <path d="M18 21H7" />
  </svg>
);

export const IconDelete: React.FC<IconProps> = ({ size = 20, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <path d="M4 7h16" />
    <path d="M9 7V4h6v3" />
    <path d="M6 7l1 13h10l1-13" />
  </svg>
);

export const IconPins: React.FC<IconProps> = ({ size = 20, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <path d="M12 21s7-5.7 7-11a7 7 0 1 0-14 0c0 5.3 7 11 7 11Z" />
    <circle cx="12" cy="10" r="2.5" />
  </svg>
);

export const IconShapes: React.FC<IconProps> = ({ size = 20, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <circle cx="8.5" cy="8.5" r="4.5" />
    <rect x="12" y="12" width="8" height="8" rx="1.2" />
  </svg>
);

export const IconRuler: React.FC<IconProps> = ({ size = 20, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <path d="m16.2 3.8 4 4-12.4 12.4-4-4L16.2 3.8Z" />
    <path d="m13 7 2 2M10 10l2 2M7 13l2 2" />
  </svg>
);

export const IconSymmetry: React.FC<IconProps> = ({ size = 20, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <path d="M12 3v18" strokeDasharray="2.5 2.5" />
    <path d="M9 7 4 12l5 5V7Z" />
    <path d="m15 7 5 5-5 5V7Z" />
  </svg>
);

export const IconEyedropper: React.FC<IconProps> = ({ size = 20, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <path d="m18.5 3.5 2 2-3.5 3.5 1 1-1.5 1.5-5-5L13 5l1 1 4.5-2.5Z" />
    <path d="m11.5 9.5-7 7L3 21l4.5-1.5 7-7" />
  </svg>
);

export const IconZoomIn: React.FC<IconProps> = ({ size = 18, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-4.2-4.2M11 8v6M8 11h6" />
  </svg>
);

export const IconZoomOut: React.FC<IconProps> = ({ size = 18, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-4.2-4.2M8 11h6" />
  </svg>
);

export const IconClose: React.FC<IconProps> = ({ size = 18, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);

export const IconEye: React.FC<IconProps> = ({ size = 16, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" />
    <circle cx="12" cy="12" r="2.5" />
  </svg>
);

export const IconEyeOff: React.FC<IconProps> = ({ size = 16, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <path d="M3 3l18 18" />
    <path d="M10.6 10.6a2.5 2.5 0 0 0 3.5 3.5" />
    <path d="M9.4 6.2A10.7 10.7 0 0 1 12 6c6.5 0 10 6 10 6a16 16 0 0 1-3.2 4" />
    <path d="M6.4 8.2C3.7 10 2 12 2 12s3.5 6 10 6c1.4 0 2.7-.3 3.8-.7" />
  </svg>
);

export const IconLock: React.FC<IconProps> = ({ size = 16, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <rect x="5" y="11" width="14" height="9" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
);

export const IconUnlock: React.FC<IconProps> = ({ size = 16, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <rect x="5" y="11" width="14" height="9" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 7.6-1.6" />
  </svg>
);

export const IconSave: React.FC<IconProps> = ({ size = 18, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <path d="M5 4h11l3 3v13H5V4Z" />
    <path d="M8 4v5h7V4" />
    <rect x="8" y="13" width="8" height="7" />
  </svg>
);

export const IconHome: React.FC<IconProps> = ({ size = 18, color = '#4EDCE6', className }) => (
  <svg {...baseProps(size, color, className)}>
    <path d="m3 10.5 9-7.5 9 7.5" />
    <path d="M5 9.5V20h14V9.5" />
  </svg>
);
