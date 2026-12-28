import { scroll } from "motion";

type Offset = NonNullable<Parameters<typeof scroll>[1]>["offset"];
type Pose = { y: number; turn: number };

/**
 * Ties the cards' way into place to the scroll of the list they are in. Returns the cleanup, which leaves them in place.
 * The pose is written here and not by animate(): stopped early, as hydration does when the page lies flat, that one
 * still writes its first frame afterwards and the cards stay crooked.
 */
export function rise(list: HTMLElement, offset: Offset, from: (i: number) => Pose) {
  const cards = [...list.children] as HTMLElement[];
  const stop = scroll(
    (progress: number) => {
      const left = 1 - progress;
      cards.forEach((card, i) => {
        const { y, turn } = from(i);
        card.style.transform = left ? `translateY(${y * left}px) rotate(${turn * left}deg)` : "";
      });
    },
    { target: list, offset },
  );
  return () => {
    stop();
    cards.forEach((card) => card.style.removeProperty("transform"));
  };
}
