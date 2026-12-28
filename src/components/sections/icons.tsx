// Three hairline icons for the round part of a button. Drawn thinner than lucide's, to match the type.
const paths = {
  down: "M9 3v12M4 10l5 5 5-5",
  out: "M5 13 13 5M6 5h7v7",
  copy: "M6 8a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2zM12 3.5H5A1.5 1.5 0 0 0 3.5 5v7",
};

export const Icon = ({ name }: { name: keyof typeof paths }) => (
  <svg className="icon" viewBox="0 0 18 18" aria-hidden="true">
    <path d={paths[name]} />
  </svg>
);
