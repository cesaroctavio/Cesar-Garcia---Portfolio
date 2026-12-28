/** What `LiveBackdrop` drives: a canvas renderer that knows nothing about React or timing. */
export type BackdropRenderer = {
  /** Draws one frame at `time` seconds. `still` means it will be held: draw the finished state. */
  draw(time: number, still: boolean): void;
  /** True while the backdrop is only ambience behind the content: half the frames will do. */
  calm?(): boolean;
  /** Matches the drawing buffer to the canvas's CSS box. */
  resize(): void;
  /** Makes the next frames cheaper; false when there is nothing left to drop. */
  lowerResolution(): boolean;
  dispose(): void;
};
