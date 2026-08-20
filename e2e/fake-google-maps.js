export async function installFakeGoogleMaps(page) {
  await page.addInitScript(() => {
    localStorage.setItem("geocanvas-google-maps-key", "test-key");
  });

  await page.route("https://maps.googleapis.com/maps/api/js?**", async (route) => {
    const requestUrl = new URL(route.request().url());
    const callbackName = requestUrl.searchParams.get("callback");
    await route.fulfill({
      contentType: "application/javascript",
      body: `
        class FakeEventSource {
          constructor() {
            this.listeners = new Map();
          }

          addListener(eventName, callback) {
            const listeners = this.listeners.get(eventName) ?? [];
            listeners.push(callback);
            this.listeners.set(eventName, listeners);
            return {
              remove: () => {
                this.listeners.set(
                  eventName,
                  (this.listeners.get(eventName) ?? []).filter(
                    (listener) => listener !== callback,
                  ),
                );
              },
            };
          }

          emit(eventName, event) {
            (this.listeners.get(eventName) ?? []).forEach((listener) =>
              listener(event),
            );
          }
        }

        class FakeLatLng {
          constructor(value, longitude) {
            if (typeof value === "number") {
              this.latitude = value;
              this.longitude = longitude;
            } else {
              this.latitude =
                typeof value.lat === "function" ? value.lat() : value.lat;
              this.longitude =
                typeof value.lng === "function" ? value.lng() : value.lng;
            }
          }

          lat() {
            return this.latitude;
          }

          lng() {
            return this.longitude;
          }
        }

        const toLatLng = (position) =>
          position instanceof FakeLatLng ? position : new FakeLatLng(position);

        class FakeMvcArray extends FakeEventSource {
          constructor(values = []) {
            super();
            this.values = [...values];
          }

          forEach(callback) {
            this.values.forEach(callback);
          }

          getArray() {
            return [...this.values];
          }

          getAt(index) {
            return this.values[index];
          }

          getLength() {
            return this.values.length;
          }

          setAt(index, value) {
            this.values[index] = value;
            this.emit("set_at", index);
          }

          push(value) {
            this.values.push(value);
            this.emit("insert_at", this.values.length - 1);
          }

          removeAt(index) {
            const [removed] = this.values.splice(index, 1);
            this.emit("remove_at", index, removed);
            return removed;
          }
        }

        class FakeLatLngBounds {
          constructor(southWestOrLiteral, northEast) {
            this.north = Number.NEGATIVE_INFINITY;
            this.south = Number.POSITIVE_INFINITY;
            this.east = Number.NEGATIVE_INFINITY;
            this.west = Number.POSITIVE_INFINITY;

            if (
              southWestOrLiteral &&
              "north" in southWestOrLiteral &&
              "south" in southWestOrLiteral
            ) {
              Object.assign(this, southWestOrLiteral);
            } else {
              if (southWestOrLiteral) this.extend(southWestOrLiteral);
              if (northEast) this.extend(northEast);
            }
          }

          extend(position) {
            const point = toLatLng(position);
            this.north = Math.max(this.north, point.lat());
            this.south = Math.min(this.south, point.lat());
            this.east = Math.max(this.east, point.lng());
            this.west = Math.min(this.west, point.lng());
            return this;
          }

          getNorthEast() {
            return new FakeLatLng({ lat: this.north, lng: this.east });
          }

          getSouthWest() {
            return new FakeLatLng({ lat: this.south, lng: this.west });
          }

          union(bounds) {
            this.extend(bounds.getNorthEast());
            this.extend(bounds.getSouthWest());
            return this;
          }
        }

        class FakeMap extends FakeEventSource {
          constructor(element, options) {
            super();
            this.element = element;
            this.center = options.center;
            this.zoom = options.zoom;
            this.options = options;
            window.__fakeMap = this;
          }

          setOptions(options) {
            Object.assign(this.options, options);
          }

          getCenter() {
            return this.center;
          }

          getZoom() {
            return this.zoom;
          }

          setCenter(center) {
            this.center = center;
          }

          setZoom(zoom) {
            this.zoom = zoom;
          }

          panTo(center) {
            this.center = center;
          }

          fitBounds() {}
        }

        class FakePolygon extends FakeEventSource {
          constructor(options = {}) {
            super();
            this.map = options.map;
            this.options = options;
            this.path = new FakeMvcArray(
              (options.paths ?? options.path ?? []).map(toLatLng),
            );
            window.__lastFakePolygon = this;
          }

          getPath() {
            return this.path;
          }

          setPath(path) {
            this.path = new FakeMvcArray(path.map(toLatLng));
          }

          setMap(map) {
            this.map = map;
          }

          setEditable(editable) {
            this.editable = editable;
          }

          setDraggable(draggable) {
            this.draggable = draggable;
          }

          setOptions(options) {
            Object.assign(this.options, options);
          }

          isRenderable() {
            return (
              this.map !== null &&
              this.path.getArray().every((point) => point instanceof FakeLatLng)
            );
          }
        }

        class FakeRectangle extends FakeEventSource {
          constructor(options = {}) {
            super();
            this.map = options.map;
            this.options = options;
            this.bounds =
              options.bounds instanceof FakeLatLngBounds
                ? options.bounds
                : new FakeLatLngBounds(options.bounds);
            window.__lastFakeRectangle = this;
          }

          getBounds() {
            return this.bounds;
          }

          setBounds(bounds) {
            this.bounds =
              bounds instanceof FakeLatLngBounds ? bounds : new FakeLatLngBounds(bounds);
            this.emit("bounds_changed");
          }

          setMap(map) {
            this.map = map;
          }

          setEditable(editable) {
            this.editable = editable;
          }

          setDraggable(draggable) {
            this.draggable = draggable;
          }

          setOptions(options) {
            Object.assign(this.options, options);
          }

          simulateBoundsChange(bounds) {
            this.bounds = new FakeLatLngBounds(bounds);
            this.emit("bounds_changed");
          }
        }

        class FakeCircle extends FakeEventSource {
          constructor(options = {}) {
            super();
            this.map = options.map;
            this.options = options;
            this.center = toLatLng(options.center ?? { lat: 0, lng: 0 });
            this.radius = options.radius ?? 0;
            window.__lastFakeCircle = this;
          }

          getCenter() {
            return this.center;
          }

          getRadius() {
            return this.radius;
          }

          setCenter(center) {
            this.center = toLatLng(center);
            this.emit("center_changed");
          }

          setRadius(radius) {
            this.radius = radius;
            this.emit("radius_changed");
          }

          setMap(map) {
            this.map = map;
          }

          setEditable(editable) {
            this.editable = editable;
          }

          setDraggable(draggable) {
            this.draggable = draggable;
          }

          setOptions(options) {
            Object.assign(this.options, options);
          }

          getBounds() {
            return new FakeLatLngBounds({
              north: this.center.lat(),
              south: this.center.lat(),
              east: this.center.lng(),
              west: this.center.lng(),
            });
          }
        }

        class FakeInfoWindow {
          close() {}
          open() {}
          setContent() {}
        }

        class FakeAdvancedMarkerElement extends HTMLElement {
          constructor(options = {}) {
            super();
            this.map = options.map;
            this.position = options.position;
            this.title = options.title;
            this.zIndex = options.zIndex;
            this.mapListeners = new FakeEventSource();
            window.__lastFakeMarker = this;
          }

          addListener(eventName, callback) {
            return this.mapListeners.addListener(eventName, callback);
          }
        }

        customElements.define(
          "fake-advanced-marker",
          FakeAdvancedMarkerElement,
        );

        window.google = {
          maps: {
            AdvancedMarkerElement: FakeAdvancedMarkerElement,
            CollisionBehavior: { REQUIRED: "required" },
            Circle: FakeCircle,
            InfoWindow: FakeInfoWindow,
            LatLng: FakeLatLng,
            LatLngBounds: FakeLatLngBounds,
            Map: FakeMap,
            Polygon: FakePolygon,
            Rectangle: FakeRectangle,
            importLibrary: async (library) =>
              library === "maps"
                ? { Map: FakeMap, InfoWindow: FakeInfoWindow }
                : { AdvancedMarkerElement: FakeAdvancedMarkerElement },
          },
        };
        window[${JSON.stringify(callbackName)}]();
      `,
    });
  });
}
