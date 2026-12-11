import { useEffect, useRef, useState } from "react";
import Markdown from "react-markdown";
import sanitize from "rehype-sanitize";
import { en } from "@/copy/en";
import { httpUrlSchema, type Resource } from "@/lib/schema/records";

const copy = en.panel;
const external = { target: "_blank", rel: "noopener noreferrer nofollow" };

export function Prose({ text }: { text: string }) {
  return (
    <div className="skill-prose">
      <Markdown
        skipHtml
        rehypePlugins={[sanitize]}
        components={{
          img: () => null,
          a: ({ href, children }) =>
            httpUrlSchema.safeParse(href).success ? (
              <a href={href} {...external}>
                {children} ↗
              </a>
            ) : (
              children
            ),
        }}
      >
        {text}
      </Markdown>
    </div>
  );
}

const marks = {
  article: "¶",
  video: "▶",
  course: "▤",
  book: "▥",
  paper: "§",
  docs: "≡",
  repo: "⌘",
  tool: "⚙",
  exercise: "✎",
  other: "◇",
};
function Reference({ item }: { item: Resource }) {
  const [feedback, setFeedback] = useState("");
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(item.url);
      setFeedback(copy.copied);
    } catch {
      setFeedback(copy.failure);
    }
  }
  return (
    <div className="skill-resource">
      <a {...external} href={item.url}>
        <b>
          {marks[item.type]} {item.title} ↗
        </b>
        <small>
          {new URL(item.url).hostname} · {item.type}
          {item.free && <> · {copy.free}</>}
          {item.minutes && <> · {copy.minutes(item.minutes)}</>}
        </small>
        {item.note && <span className="skill-hint">{item.note}</span>}
      </a>
      <button
        type="button"
        onClick={copyLink}
        aria-label={copy.copy}
        title={copy.copy}
      >
        ⧉
      </button>
      {feedback && <small role="status">{feedback}</small>}
    </div>
  );
}

export function References({ items }: { items: Resource[] }) {
  const primary = items.find((r) => r.primary);
  return (
    <>
      {primary && (
        <>
          <small>{copy.primary}</small>
          <Reference item={primary} />
        </>
      )}
      {items
        .filter((r) => !r.primary)
        .map((item) => (
          <Reference key={item.id} item={item} />
        ))}
    </>
  );
}

export function Notes({
  note,
  save,
}: {
  note: string;
  save: (note: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState(note);
  const [preview, setPreview] = useState(false);
  const [status, setStatus] = useState("");
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const version = useRef(0);
  const flush = useRef(() => {});
  useEffect(() => {
    if (!dirty.current) setDraft(note);
  }, [note]);
  useEffect(() => {
    const commit = () => flush.current();
    window.addEventListener("pagehide", commit);
    return () => {
      window.removeEventListener("pagehide", commit);
      commit();
    };
  }, []);
  function change(value: string) {
    setDraft(value);
    dirty.current = true;
    setStatus(copy.saving);
    const current = ++version.current;
    clearTimeout(timer.current);
    flush.current = () => {
      clearTimeout(timer.current);
      flush.current = () => {};
      save(value).then(
        () => {
          if (version.current === current) {
            dirty.current = false;
            setStatus(copy.saved);
          }
        },
        () => {
          if (version.current === current) setStatus(en.explore.failed);
        },
      );
    };
    timer.current = setTimeout(() => flush.current(), 300);
  }
  return (
    <section>
      <div className="skill-row">
        <h3>{copy.notes}</h3>
        <button type="button" onClick={() => setPreview(!preview)}>
          {preview ? copy.write : copy.preview}
        </button>
      </div>
      {preview ? (
        <Prose text={draft} />
      ) : (
        <textarea
          aria-label={copy.notes}
          placeholder={copy.placeholder}
          value={draft}
          maxLength={20000}
          onBlur={() => flush.current()}
          onChange={(e) => change(e.target.value)}
        />
      )}
      <small role="status">{status}</small>
      {status === en.explore.failed && (
        <button type="button" onClick={() => change(draft)}>
          {copy.retry}
        </button>
      )}
    </section>
  );
}
