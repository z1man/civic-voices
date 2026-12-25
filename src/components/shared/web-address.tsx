import { Fragment } from "react";

/** A web address that people read and type. In a narrow space it breaks after a slash or a dot, never inside a word. */
export function WebAddress({ children }: { children: string }) {
  return children.split(/(?<=[/.])/).map((part, index) => (
    <Fragment key={index}>
      {index > 0 && <wbr />}
      {part}
    </Fragment>
  ));
}
