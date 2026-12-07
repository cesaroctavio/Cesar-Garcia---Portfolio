/**
 * Where a hero backdrop centres itself, in CSS px inside its canvas: a centre and radius, and
 * the box of text that sits on top of it (centre and size), which the backdrop keeps quiet behind.
 * `feather` is how far that quiet zone fades out past the text; each backdrop has its own default.
 */
export type Frame = {
  x: number;
  y: number;
  r: number;
  text: { x: number; y: number; w: number; h: number };
  feather?: number;
};

/** What `LiveBackdrop` drives: a canvas renderer that knows nothing about React or timing. */
export type BackdropRenderer = {
  /** Draws one frame at `time` seconds. */
  draw(time: number): void;
  /** Matches the drawing buffer to the canvas's CSS box. */
  resize(): void;
  /** Makes the next frames cheaper; false when there is nothing left to drop. */
  lowerResolution(): boolean;
  /** Places the backdrop around the text; kept across resizes and quality drops. */
  frame(frame: Frame): void;
  dispose(): void;
};
