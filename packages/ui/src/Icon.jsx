const PATHS = {
  // the panel
  focus: (
    <>
      <circle cx="12" cy="13" r="7.8" />
      <path d="M12 9v4l2.8 1.8M9.6 2.8h4.8" />
    </>
  ),
  todo: <path d="m3.5 6.6 1.9 1.9 3-3.5M3.5 16.6l1.9 1.9 3-3.5M12 7.2h8.5M12 17.2h8.5" />,
  breaks: (
    <path d="M4 9.5h12.5v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16.5 11h1.6a2.4 2.4 0 0 1 0 4.8h-1.8M8 3v2.8M12.5 3v2.8" />
  ),
  dogs: (
    <>
      <path d="M7 8.2C7 5.7 9.2 4.4 12 4.4s5 1.3 5 3.8v5.4c0 3.4-2.3 6-5 6s-5-2.6-5-6z" />
      <path d="M7 7.4 4.4 5.6C2.9 8.6 3 11.8 4.6 14L7 12.4M17 7.4l2.6-1.8c1.5 3 1.4 6.2-.2 8.4L17 12.4M10.7 14.2h2.6L12 15.6zM9.9 10.2v.1M14.1 10.2v.1" />
    </>
  ),
  week: <path d="M4 20h16M6.5 16.4v-4.6M12 16.4V5.2M17.5 16.4V9.2" />,
  settings: (
    <>
      <path d="M4 7h8.4M17.4 7H20M4 17h2.6M11.6 17H20" />
      <circle cx="14.9" cy="7" r="2.4" />
      <circle cx="9.1" cy="17" r="2.4" />
    </>
  ),
  camera: (
    <>
      <path d="M4 8h3.6l1.6-2.5h5.6L16.4 8H20v11H4z" />
      <circle cx="12" cy="13.2" r="3.3" />
    </>
  ),
  wide: <path d="M13.5 4.5h6v6M19 5l-7 7M10.5 6H5v13h13v-5.5" />,
  bone: (
    <path d="M8.3 13.3a2.5 2.5 0 1 0-1.8 4.2 2.5 2.5 0 1 0 4.2-1.8l5-5a2.5 2.5 0 1 0 1.8-4.2 2.5 2.5 0 1 0-4.2 1.8z" />
  ),
  drop: <path d="M12 3.6c3.4 4 5.6 6.9 5.6 10a5.6 5.6 0 0 1-11.2 0c0-3.1 2.2-6 5.6-10z" />,
  close: <path d="m6.5 6.5 11 11M17.5 6.5l-11 11" />,
  play: <path d="M8.2 5.6v12.8L18.4 12z" fill="currentColor" />,
  pause: <path d="M8.5 6v12M15.5 6v12" />,
  back: <path d="M14.5 5.5 8 12l6.5 6.5" />,
  // the page
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  copy: (
    <>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2.5" />
      <path d="M15.5 8.5v-1a3 3 0 0 0-3-3h-5a3 3 0 0 0-3 3v5a3 3 0 0 0 3 3h1" />
    </>
  ),
  down: <path d="M12 5v14M5.8 12.8 12 19l6.2-6.2" />,
  plus: <path d="M12 5.5v13M5.5 12h13" />,
  brush: (
    <path d="M13.6 12.6 20 4.4M9.4 12.2c2.3-.5 4.6 1.2 4.4 3.6-.3 3-3.8 4.6-8.8 3.7 1.4-.7 1.7-1.6 1.8-3.2.1-2 .9-3.7 2.6-4.1z" />
  ),
};

export function Icon({ name }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      {PATHS[name]}
    </svg>
  );
}
