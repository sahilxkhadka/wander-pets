const PATHS = {
  camera: (
    <>
      <path d="M4 8h3.6l1.6-2.5h5.6L16.4 8H20v11H4z" />
      <circle cx="12" cy="13.2" r="3.4" />
    </>
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  copy: (
    <>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2.5" />
      <path d="M15.5 8.5v-1a3 3 0 0 0-3-3h-5a3 3 0 0 0-3 3v5a3 3 0 0 0 3 3h1" />
    </>
  ),
  paw: (
    <>
      <path d="M12 12.4c-2.7 0-5 2.6-5 4.8 0 1.5 1.1 2.3 2.4 2.3 1 0 1.7-.5 2.6-.5s1.6.5 2.6.5c1.3 0 2.4-.8 2.4-2.3 0-2.2-2.3-4.8-5-4.8z" />
      <ellipse cx="5" cy="11.3" rx="1.7" ry="2.2" />
      <ellipse cx="9.3" cy="6.7" rx="1.8" ry="2.5" />
      <ellipse cx="14.7" cy="6.7" rx="1.8" ry="2.5" />
      <ellipse cx="19" cy="11.3" rx="1.7" ry="2.2" />
    </>
  ),
  plus: <path d="M12 5.5v13M5.5 12h13" />,
  link: (
    <>
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
    </>
  ),
};

export function Icon({ name, filled = false }) {
  return (
    <svg className={filled ? 'icon filled' : 'icon'} viewBox="0 0 24 24" aria-hidden="true">
      {PATHS[name]}
    </svg>
  );
}
