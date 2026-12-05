import { act, cleanup, render } from "@testing-library/react";
import { MotionConfig } from "motion/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Reveal } from "../components/reveal";

class FakeIntersectionObserver {
  static instances: FakeIntersectionObserver[] = [];
  targets: Element[] = [];
  constructor(private callback: IntersectionObserverCallback) {
    FakeIntersectionObserver.instances.push(this);
  }
  observe(el: Element) {
    this.targets.push(el);
  }
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
  enter() {
    const entries = this.targets.map((target) => ({ target, isIntersecting: true, intersectionRatio: 1 }) as unknown as IntersectionObserverEntry);
    this.callback(entries, this as unknown as IntersectionObserver);
  }
}

function placeAt(top: number) {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ top, bottom: top + 100 } as DOMRect);
}

beforeEach(() => {
  FakeIntersectionObserver.instances = [];
  vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("Reveal", () => {
  it("leaves content that is already on screen alone", () => {
    placeAt(100);
    const { getByText } = render(<Reveal>Mission</Reveal>);
    expect(getByText("Mission").dataset.reveal).toBeUndefined();
  });

  it("hides content below the fold until it scrolls into view", () => {
    placeAt(5000);
    const { getByText } = render(<Reveal>Pillars</Reveal>);
    expect(getByText("Pillars").dataset.reveal).toBe("hidden");
    act(() => FakeIntersectionObserver.instances[0].enter());
    expect(getByText("Pillars").dataset.reveal).toBe("shown");
  });

  it("never hides anything when motion is reduced", () => {
    placeAt(5000);
    const { getByText } = render(
      <MotionConfig reducedMotion="always">
        <Reveal>Safety</Reveal>
      </MotionConfig>,
    );
    expect(getByText("Safety").dataset.reveal).toBeUndefined();
    expect(FakeIntersectionObserver.instances).toHaveLength(0);
  });
});
