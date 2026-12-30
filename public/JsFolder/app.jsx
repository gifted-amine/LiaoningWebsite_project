// app.jsx: React. A "component" is a function that returns HTML-like code (JSX).
const { useState, useEffect } = React;

// Component 1: the events list. It asks the Express server for the data.
function Events() {
  const [events, setEvents] = useState([]);
  useEffect(() => {
    fetch("/api/events").then((r) => r.json()).then(setEvents);
  }, []);
  return events.map((e) => (
    <article className="ev" key={e.id}>
      <time>{e.date}</time>
      <div><h3>{e.title}</h3><p>{e.text}</p></div>
    </article>
  ));
}

// Component 2: the three picture buttons, built from a plain list
const PATHS = [
  { href: "#applicants",    title: "New applicants",   text: "Apply and get started",     pos: "72% 28%", zoom: "300%" },
  { href: "#student-login", title: "Current students", text: "Campus life and resources", pos: "15% 95%", zoom: "200%" },
  { href: "#teacher-login", title: "Teachers",         text: "Teaching and research",     pos: "40% 55%", zoom: "260%" },
];
function PathCards() {
  return PATHS.map((p) => (
    <a className="path" href={p.href} key={p.href} style={{ "--pos": p.pos, "--zoom": p.zoom }}>
      <span><h3>{p.title}</h3><em>{p.text}</em></span>
    </a>
  ));
}

// Put each component into its empty box in index.html
ReactDOM.createRoot(document.getElementById("events-root")).render(<Events />);
ReactDOM.createRoot(document.getElementById("paths-root")).render(<PathCards />);
