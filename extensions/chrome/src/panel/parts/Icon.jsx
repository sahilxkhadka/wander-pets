const PAW = (
  <>
    <path d="M12 12.4c-2.7 0-5 2.6-5 4.8 0 1.5 1.1 2.3 2.4 2.3 1 0 1.7-.5 2.6-.5s1.6.5 2.6.5c1.3 0 2.4-.8 2.4-2.3 0-2.2-2.3-4.8-5-4.8z" />
    <ellipse cx="5" cy="11.3" rx="1.7" ry="2.2" />
    <ellipse cx="9.3" cy="6.7" rx="1.8" ry="2.5" />
    <ellipse cx="14.7" cy="6.7" rx="1.8" ry="2.5" />
    <ellipse cx="19" cy="11.3" rx="1.7" ry="2.2" />
  </>
);

const ICONS = {
  focus: (
    <>
      <circle cx="12" cy="13" r="8" />
      <path d="M12 8.6V13l3 2M9.5 2.5h5" />
    </>
  ),
  todo: <path d="m3.5 6.5 1.8 1.8 3-3.4M3.5 16.5l1.8 1.8 3-3.4M12 7h8.5M12 17h8.5" />,
  breaks: (
    <path d="M4 9.5h12.5v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16.5 11h1.6a2.4 2.4 0 0 1 0 4.8h-1.8M8 3v2.8M12.5 3v2.8" />
  ),
  dogs: PAW,
  week: <path d="M4 20h16M6.5 16.5v-5M12 16.5V5M17.5 16.5V9" />,
  settings: (
    <>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2.2" />
      <circle cx="9" cy="17" r="2.2" />
    </>
  ),
  camera: (
    <>
      <path d="M4 8h3.6l1.6-2.5h5.6L16.4 8H20v11H4z" />
      <circle cx="12" cy="13.2" r="3.4" />
    </>
  ),
  wide: <path d="M13.5 4.5h6v6M19 5l-7 7M10.5 6H5v13h13v-5.5" />,
  bone: (
    <path d="M8.3 13.3a2.5 2.5 0 1 0-1.8 4.2 2.5 2.5 0 1 0 4.2-1.8l5-5a2.5 2.5 0 1 0 1.8-4.2 2.5 2.5 0 1 0-4.2 1.8z" />
  ),
  close: <path d="m6.5 6.5 11 11M17.5 6.5l-11 11" />,
  play: <path d="M8 5.5v13l10.5-6.5z" />,
  back: <path d="M14.5 5.5 8 12l6.5 6.5" />,
};

export function Icon({ name }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}

/** A round button that only shows an icon, or a sign like + as its child. */
export function RoundButton({ icon, label, title = label, className = '', children, ...rest }) {
  return (
    <button
      type="button"
      className={`round ${className}`.trim()}
      title={icon && title}
      aria-label={label}
      {...rest}
    >
      {icon ? <Icon name={icon} /> : children}
    </button>
  );
}
