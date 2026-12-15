import React from 'react';

/**
 * Official AHK FACTORY brand mark:
 * Saturated burgundy-red circle (#9E0B0F) with centered white geometric sans-serif "aHK"
 * (circular bowl lowercase "a" with straight right stem flush to cap height of "H" and "K")
 * and wide-spaced uppercase "FACTORY" underneath.
 */
export const BrandLogo = ({
  size = 42,
  showText = false,
  subtitle = '',
  textClassName = '',
  onClick,
  style = {}
}) => {
  return (
    <div
      onClick={onClick}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '10px',
        cursor: onClick ? 'pointer' : 'default',
        userSelect: 'none',
        flexShrink: 0,
        minWidth: 0,
        ...style
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="AHK FACTORY"
        style={{
          flexShrink: 0,
          display: 'block',
          borderRadius: '50%',
          boxShadow: '0 4px 14px rgba(158, 11, 15, 0.38)'
        }}
      >
        <circle cx="50" cy="50" r="49" fill="#9E0B0F" />

        {/* Lowercase geometric "a": circular bowl + straight right stem flush with H & K */}
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M 25.5 31 A 12 12 0 1 0 25.5 55 A 12 12 0 1 0 25.5 31 Z M 25.5 35.4 A 7.6 7.6 0 1 1 25.5 50.6 A 7.6 7.6 0 1 1 25.5 35.4 Z"
          fill="#FFFFFF"
        />
        <rect x="33.1" y="31" width="4.4" height="24" fill="#FFFFFF" />

        {/* Uppercase geometric "H" */}
        <rect x="42.0" y="31" width="4.4" height="24" fill="#FFFFFF" />
        <rect x="42.0" y="40.8" width="18.5" height="4.4" fill="#FFFFFF" />
        <rect x="56.1" y="31" width="4.4" height="24" fill="#FFFFFF" />

        {/* Uppercase geometric "K" */}
        <rect x="65.0" y="31" width="4.4" height="24" fill="#FFFFFF" />
        <polygon points="69.4,41.2 79.8,31 86.0,31 72.6,44.1" fill="#FFFFFF" />
        <polygon points="71.4,43.2 75.6,41.0 86.4,55 80.6,55" fill="#FFFFFF" />

        {/* Wide-spaced uppercase "FACTORY" */}
        <text
          x="50.5"
          y="70.5"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="10.2"
          fontWeight="700"
          letterSpacing="2.8"
          fontFamily="'Plus Jakarta Sans', 'Inter', Arial, sans-serif"
        >
          FACTORY
        </text>
      </svg>

      {showText && (
        <div className={textClassName} style={{ minWidth: 0 }}>
          <div
            style={{
              fontFamily: 'var(--font-heading)',
              fontWeight: '800',
              fontSize: '18px',
              letterSpacing: '0.06em',
              color: 'var(--text-heading)',
              lineHeight: 1.1,
              whiteSpace: 'nowrap'
            }}
          >
            AHK FACTORY
          </div>
          {subtitle && (
            <div
              style={{
                fontSize: '10.5px',
                letterSpacing: '0.13em',
                textTransform: 'uppercase',
                color: 'var(--wood-light)',
                fontWeight: '600',
                whiteSpace: 'nowrap',
                marginTop: '2px'
              }}
            >
              {subtitle}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
