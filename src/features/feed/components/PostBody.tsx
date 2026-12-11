import { linkify, paragraphs } from '../text'

/** Renders a plain-text post: paragraphs, line breaks and safe links. Never HTML. */
export function PostBody({ body }: { body: string }) {
  return (
    <div className="flex flex-col gap-3 text-sm leading-6">
      {paragraphs(body).map((lines, p) => (
        <p key={p} className="break-words">
          {lines.map((line, l) => (
            <span key={l}>
              {l > 0 ? <br /> : null}
              {linkify(line).map((s, i) =>
                s.kind === 'link' ? (
                  <a
                    key={i}
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="text-primary underline underline-offset-2"
                  >
                    {s.text}
                  </a>
                ) : (
                  <span key={i}>{s.text}</span>
                ),
              )}
            </span>
          ))}
        </p>
      ))}
    </div>
  )
}
