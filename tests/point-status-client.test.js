import { afterEach, describe, expect, it, vi } from "vitest";
import { createPointStatusEngine } from "../src/point-status-client.js";

const originalWorker = globalThis.Worker;

afterEach(() => {
  if (originalWorker === undefined) {
    delete globalThis.Worker;
  } else {
    globalThis.Worker = originalWorker;
  }
});

describe("point status engine", () => {
  it("usa la ruta síncrona cuando Worker no está disponible", () => {
    delete globalThis.Worker;
    const engine = createPointStatusEngine();
    const result = engine.evaluate(
      [{ id: "device-1", position: { lat: 0, lng: 0 } }],
      [],
      20,
    );
    expect(result).toEqual([
      {
        id: "device-1",
        status: "unassigned",
        distance: null,
        edgeSide: null,
      },
    ]);
    expect(engine.usesWorker()).toBe(false);
  });

  it("crea el Worker de forma diferida solamente para cargas grandes", () => {
    const postMessage = vi.fn();
    const terminate = vi.fn();
    globalThis.Worker = class {
      constructor() {
        this.postMessage = postMessage;
        this.terminate = terminate;
      }
      addEventListener() {}
    };

    const engine = createPointStatusEngine({
      workerComplexityThreshold: 2,
    });
    expect(engine.usesWorker()).toBe(false);

    const result = engine.evaluate(
      [
        { id: "device-1", position: { lat: 0, lng: 0 } },
        { id: "device-2", position: { lat: 1, lng: 1 } },
      ],
      [{ type: "circle", center: { lat: 0, lng: 0 }, radiusMeters: 10 }],
      20,
    );

    expect(result).toBeNull();
    expect(engine.usesWorker()).toBe(true);
    expect(postMessage).toHaveBeenCalledOnce();
    engine.dispose();
    expect(terminate).toHaveBeenCalledOnce();
  });
});
