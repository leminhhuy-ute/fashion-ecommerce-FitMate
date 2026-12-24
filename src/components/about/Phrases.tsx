import { Fragment } from 'react';

/** A title that breaks after its comma first, and only then between other words. */
export function Phrases({ text }: { text: string }) {
  const parts = text.split(', ');
  return parts.map((part, i) => (
    <Fragment key={part}>
      {i > 0 && ' '}
      <span className="inline-block">{i < parts.length - 1 ? `${part},` : part}</span>
    </Fragment>
  ));
}
