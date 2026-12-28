const paths = {
  play: <path d="M5 3.5v9l7.5-4.5z" fill="currentColor" />,
  pause: <path d="M5.5 3.5v9M10.5 3.5v9" />,
  back: <path d="M12.5 3.5 6 8l6.5 4.5zM3.5 3.5v9" />,
  forward: <path d="M3.5 3.5 10 8l-6.5 4.5zM12.5 3.5v9" />,
  restart: <path d="M3 8a5 5 0 1 0 1.6-3.7M3 2.5V5h2.5" />,
  ok: <path d="m3.5 8.5 3 3 6-7" />,
  bad: <path d="m4 4 8 8M12 4l-8 8" />,
  wait: <circle cx="8" cy="8" r="2.5" />,
  file: <path d="M4 2.5h5l3 3v8H4zM9 2.5v3h3" />,
  search: <path d="M7 11.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM10.5 10.5l3 3" />,
  edit: <path d="m3 13 .7-2.8L10.5 3.4l2.1 2.1-6.8 6.8z" />,
  alert: <path d="M8 2.5 14 13H2zM8 6.5v3M8 11.2v.1" />,
  claim: <path d="M2.5 3.5h11v7H7l-3 2.5v-2.5H2.5z" />,
  undo: <path d="M3 6.5h6.5a3 3 0 0 1 0 6H6M5.5 4 3 6.5 5.5 9" />,
};
export default function Icon({ name }) {
  return <svg className={`icon i-${name}`} viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}
