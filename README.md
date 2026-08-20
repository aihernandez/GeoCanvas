<div align="center">

# GeoCanvas

### Draw, inspect and exchange geofences on Google Maps, entirely in the browser

[![CI](https://github.com/aihernandez/GeoCanvas/actions/workflows/ci.yml/badge.svg)](https://github.com/aihernandez/GeoCanvas/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-20.19%2B-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![Vite](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white)](https://vitejs.dev)
[![Vitest](https://img.shields.io/badge/Vitest-4-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev)
[![Playwright](https://img.shields.io/badge/Playwright-E2E-2EAD33?logo=playwright&logoColor=white)](https://playwright.dev)
[![Google Maps](https://img.shields.io/badge/Google%20Maps-JavaScript%20API-4285F4?logo=googlemaps&logoColor=white)](https://developers.google.com/maps/documentation/javascript)

<p><em>Draw a polygon or a circle, drop a few points, and see instantly which ones are inside, on the edge, or outside.</em></p>

</div>

<img alt="The GeoCanvas map editor: a polygon, a circle, a selected rectangle with its native resize handles, three points colored by status, and the inspector panel showing the rectangle's RECTANGLE WKT" src="docs/assets/screenshot-lab.png">

---

## Table of contents

- [Why this exists](#why-this-exists)
- [See it in action](#see-it-in-action)
- [Features](#features)
- [Point states](#point-states)
- [Performance with many points](#performance-with-many-points)
- [Quick start](#quick-start)
- [Available scripts](#available-scripts)
- [Architecture](#architecture)
- [Technologies](#technologies)
- [Data formats](#data-formats)
- [Google Maps setup](#google-maps-setup)
- [Privacy and security](#privacy-and-security)
- [Documentation](#documentation)
- [Project structure](#project-structure)
- [Limitations](#limitations)
- [License](#license)

## Why this exists

Preparing a geofence configuration usually means guessing coordinates, deploying them, and
only then finding out whether a device landed inside, outside, or right on the edge.
GeoCanvas lets you check that before anything ships:

- **Draw the zone you need.** Polygons, circles and rectangles, drawn by hand or edited as
  raw WKT.
- **Place points precisely.** Drop a marker, or generate one at an exact distance and
  bearing from a zone's edge, inside or outside.
- **See the result immediately.** Every point is classified as inside, on the edge, or
  outside as soon as a zone or a point changes, without an export-and-check round trip.
- **Runs entirely in the browser.** It's a static page with no backend. Zones and points
  stay in the tab until you download them.

## See it in action

Importing zones and points as KML, inspecting a selected rectangle's native handles and
RECTANGLE WKT, then opening a point's popup to read its coordinates.

![Walking through GeoCanvas: importing a KML document with a polygon, circle and rectangle, inspecting the rectangle, and opening a point popup](docs/assets/geocanvas-walkthrough.gif)

## Features

|                                      |                                                                                                                                                |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| **Polygons, circles and rectangles** | Draw by clicking, finish with double-click or `Enter`, then drag, resize or edit vertices. Rectangles resize from their native corner handles. |
| **Resize handles**                   | Selecting a polygon shows a bounding box with handles: drag a handle to scale, drag the body to move, click once to switch to vertex editing.  |
| **Points at an exact offset**        | Generate a point at a given distance and bearing from a zone's edge, inside or outside, without dragging.                                      |
| **Draggable markers with popups**    | Each marker's popup shows coordinates, distance to the nearest edge, rename and delete actions.                                                |
| **WKT, GeoJSON and KML**             | Import or export any zone or point set as WKT, GeoJSON, KML, or a plain coordinate list.                                                       |
| **Full configuration files**         | Save the whole session (zones, points, view and settings) as a versioned, schema-validated JSON file.                                          |
| **Optional trajectory export**       | Add timestamps and accuracy to the exported points to simulate a device moving along a path.                                                   |
| **Background classification**        | Point-in-zone checks run on a Web Worker once a session grows past 500 comparisons, off the main thread.                                       |
| **Optional point clustering**        | Off by default. Groups nearby points into clusters colored by their worst status, remembered in the configuration file.                        |

## Point states

The proximity threshold is configurable in the sidebar. The default is **20 meters**, and
the interface accepts values from **1 to 10,000 meters**.

| State             | Meaning                                                                                  |
| ----------------- | ---------------------------------------------------------------------------------------- |
| 🔵 **Inside**     | The point is inside at least one zone, farther from its edge than the threshold.         |
| 🟡 **On edge**    | The point's distance to the nearest perimeter is within the threshold, from either side. |
| 🔴 **Outside**    | The point is outside every zone and outside every edge threshold.                        |
| ⚪ **Unassigned** | No zones exist yet to evaluate the point against.                                        |

If zones overlap, the priority is `Inside > On edge > Outside`. For circles the distance
compares the point to the center against the radius; for polygons and rectangles it's the
minimum distance to any of the perimeter's segments.

## Performance with many points

Every point is a real `AdvancedMarkerElement`, a DOM element rather than a canvas sprite,
so each one carries a real rendering and event-listener cost. Google doesn't publish a hard
number, but expect visible slowdown starting somewhere in the low thousands of points, worse
on mobile. Point-in-zone classification itself isn't the bottleneck; it already moves to a
Web Worker past 500 comparisons ([Point states](#point-states)).

The **Agrupar puntos en clusters** toggle (off by default) groups nearby points using
[`@googlemaps/markerclusterer`](https://github.com/googlemaps/js-markerclusterer). A cluster
is colored by the worst status among its members (outside > edge > inside), so the alert
signal survives zooming out. The toggle lives in the sidebar and in the Data modal, and its
state is remembered in `settings.clusterPoints` in the configuration file. Clustering
addresses marker rendering only; the points list in the sidebar still renders one row per
point.

## Quick start

### Prerequisites

| Tool                          | Version              | Needed for                        |
| ----------------------------- | -------------------- | --------------------------------- |
| [Node.js](https://nodejs.org) | `20.19+`             | Dev server, build, tests          |
| npm                           | bundled with Node.js | Dependency management and scripts |
| Google Cloud API key          | n/a                  | Loading the Maps JavaScript API   |

### Run it

```powershell
npm install
npm run dev
```

Open the URL Vite prints and select **Configure API** to enter a Google Maps API key.

## Available scripts

```powershell
# Development server
npm run dev

# Production build
npm run build

# Preview the Vite build
npm run preview

# Lint and format
npm run lint
npm run format:check

# Unit tests and coverage
npm run test
npm run test:coverage

# End-to-end tests in Chromium
npm run test:e2e

# Fast check: lint, format, unit tests, build
npm run check
```

Vitest covers geometry rules, WKT/GeoJSON/KML conversion, JSON Schema validation,
migrations, and the sync/Worker classification split. Playwright confirms the app boots, and that the
API, data and help flows open and produce a valid configuration. Both run in
`.github/workflows/ci.yml` on every push and pull request wherever the repository is hosted
on or mirrored to GitHub. Commands, thresholds and manual Google Maps checks are detailed in
[`docs/TESTING.md`](docs/TESTING.md).

## Architecture

`app.js` orchestrates the map and the session state; everything reusable lives in
`src/`, none of it dependent on the DOM or the Google Maps SDK except where noted.

```mermaid
flowchart LR
    UI["index.html + styles.css
    map canvas, sidebar, modals"]

    subgraph app["app.js"]
        direction TB
        STATE["session state
        shapes + points"]
        RENDER["overlays, lists, popups"]
        STATE --> RENDER
    end

    subgraph modules["src/"]
        direction TB
        GEO["geometry.js
        distances, area, point-in-polygon"]
        FMT["formats/
        one strategy module per format (WKT, GeoJSON, KML)"]
        CFG["configuration.js
        migrate + validate JSON Schema"]
        UIH["ui.js + keyed-list.js
        DOM helpers, list reconciliation"]
        PSC["point-status-client.js"]
        WRK["point-status.worker.js"]
        PSC -->|sync fallback| GEO
        PSC -->|large sessions| WRK
        WRK --> GEO
    end

    UI --> app
    app --> GEO
    app --> FMT
    app --> CFG
    app --> UIH
    app --> PSC
```

Each import/export format is a self-contained module in `src/formats/` exporting
`parseZonesText`/`parsePointsText`, registered in `src/formats/index.js`. `app.js` resolves
the active format through `getFormat(state.dataFormat)` instead of branching on the format
name, so adding a format is additive: a new file plus one line in the registry.

Classification runs synchronously by default and moves to a lazily loaded Web Worker past
500 point-zone comparisons, with the same implementation on both paths. Ajv and the JSON
Schema load dynamically, only when a full configuration file is imported. Continuous edit
and resize events are coalesced with `requestAnimationFrame` so at most one refresh happens
per frame, and zone/point lists are reconciled by id instead of being rebuilt from scratch.
The full data flow, update cycle and module boundaries are documented in
[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Technologies

| Technology                    | Used for                                                              |
| ----------------------------- | --------------------------------------------------------------------- |
| HTML5                         | Semantic structure of the application and modals                      |
| CSS3                          | Responsive layout, visual states and components                       |
| JavaScript ES Modules         | Separate modules for the map, UI, geometry, formats and configuration |
| Web Workers                   | Point classification off the main thread on large sessions            |
| Ajv 8                         | Configuration file validation via JSON Schema                         |
| Google Maps JavaScript API    | Map, polygons, circles, bounds and InfoWindow                         |
| Advanced Markers              | Draggable, clickable markers                                          |
| @googlemaps/markerclusterer 2 | Optional point clustering, off by default                             |
| Vite 7                        | Development server and build                                          |
| Vitest                        | Unit tests for geometry, formats and migrations                       |
| Playwright                    | End-to-end tests for the main flows in Chromium                       |
| ESLint and Prettier           | Static analysis and reproducible formatting                           |
| GitHub Actions                | Lint, coverage, build and E2E tests on every commit/PR                |
| Node.js                       | Publishing artifact preparation script                                |
| Lucide 0.468.0                | Iconography loaded from a CDN                                         |
| Google Fonts                  | Manrope and DM Mono typefaces                                         |
| KML                           | Zone and point import/export, parsed and generated without a library  |

No frontend framework, database or backend is used. `@googlemaps/markerclusterer`, Google's
own official library, is the only runtime dependency beyond Ajv; no external geospatial
library is used for geometry math.

## Data formats

WKT, GeoJSON and KML coordinates follow the `longitude latitude` order, and every
coordinate shown or exported is rounded to six decimals. Neither WKT, GeoJSON nor KML
define a native circle (center and radius) or the axis-aligned rectangle GeoCanvas draws,
so both are GeoCanvas extensions, consistent across all three formats: a circle carries its
center and radius, a rectangle carries its `north`/`south`/`east`/`west` bounds, and both
are also exchanged as an approximated polygon so the geometry still renders in tools that
don't know the extension.

<details>
<summary><strong>Named WKT zones and points</strong></summary>

Zones are a JSON array (or a single object). The name is optional; the geometry is kept as
WKT text under `zona`:

```json
[
  {
    "name": "North Zone",
    "zona": "POLYGON ((-99.170379 19.519713, -99.244537 19.478288, -99.195442 19.464369, -99.154243 19.497383, -99.170379 19.519713))"
  },
  { "name": "Coverage 01", "zona": "CIRCLE (-99.133209 19.432608, 250)" },
  { "name": "Warehouse", "zona": "RECTANGLE (-99.14 19.43, -99.13 19.44)" }
]
```

Points use the `punto` property:

```json
[{ "name": "Unit 01", "punto": "POINT (-99.133209 19.432608)" }]
```

The importer accepts a JSON array or a single object, unquoted `name`/`zona`/`punto` keys,
plain WKT with no name, several WKT geometries one per line, and the legacy
`@name="Name"; WKT` format.

`CIRCLE (longitude latitude, radius_meters)` and `RECTANGLE (west south, east north)` are
GeoCanvas extensions, since WKT has neither a circle defined by center and radius nor a
rectangle defined by its bounds.

</details>

<details>
<summary><strong>GeoJSON</strong></summary>

A `Feature`, a `FeatureCollection`, or an array of `Feature` objects are all accepted; names
are read from `properties.name`. Circles are exchanged as an approximated 72-segment
`Polygon`, plus these properties so the original circle can be reconstructed:

```json
{
  "name": "Coverage 01",
  "shape": "Circle",
  "center": [-99.133209, 19.432608],
  "radiusMeters": 250
}
```

Rectangles are exchanged the same way, as a 4-vertex `Polygon` plus a `bounds` array in
`[west, south, east, north]` order:

```json
{
  "name": "Warehouse",
  "shape": "Rectangle",
  "bounds": [-99.14, 19.43, -99.13, 19.44]
}
```

</details>

<details>
<summary><strong>KML</strong></summary>

Zones and points are both `Placemark` elements: a polygon or rectangle uses `Polygon`, a
point uses `Point`, and a circle or rectangle also carries an `ExtendedData` block so the
exact geometry survives the round trip:

```xml
<Placemark>
  <name>Coverage 01</name>
  <ExtendedData>
    <Data name="shape"><value>Circle</value></Data>
    <Data name="centerLng"><value>-99.133209</value></Data>
    <Data name="centerLat"><value>19.432608</value></Data>
    <Data name="radiusMeters"><value>250</value></Data>
  </ExtendedData>
  <Polygon>
    <outerBoundaryIs>
      <LinearRing>
        <coordinates>-99.133209,19.434854,0 ...</coordinates>
      </LinearRing>
    </outerBoundaryIs>
  </Polygon>
</Placemark>
```

KML is parsed and generated with a small regex-based reader built for this shape of
document, not a general XML parser, so it stays dependency-free like the WKT reader.

</details>

<details>
<summary><strong>Full configuration file</strong></summary>

**Download configuration** writes a JSON file under the `geocanvas-map-config` schema,
currently at version 2:

```json
{
  "schema": "geocanvas-map-config",
  "version": 2,
  "exportedAt": "2026-07-29T00:00:00.000Z",
  "settings": { "edgeThresholdMeters": 20 },
  "view": { "center": [-99.133209, 19.432608], "zoom": 12 },
  "zones": [
    {
      "name": "North Zone",
      "zona": "POLYGON ((-99.14 19.43, -99.13 19.44, -99.12 19.43, -99.14 19.43))"
    }
  ],
  "points": [{ "name": "Unit 01", "punto": "POINT (-99.133209 19.432608)" }]
}
```

Version 1 files still load: a config is migrated to the current version, then validated
against the JSON Schema in `schemas/geocanvas-map-config.schema.json`. Future versions,
unknown fields or out-of-range values are rejected with a descriptive message. Restoring a
file replaces the current map content.

Checking **Include trajectory** before downloading adds a `trajectory` object with the
points in list order, each carrying a timestamp (`t`) and an `accuracy_m`, meant to
represent a device moving along a path rather than static positions. `trajectory` is
additive: `points` is still written for flat consumers, and `trajectory` is ignored on
import.

The full schema reference, its constraints and how to add a future version live in
[`docs/CONFIGURATION.md`](docs/CONFIGURATION.md).

</details>

## Google Maps setup

1. Create or select a project in Google Cloud.
2. Enable the **Maps JavaScript API**.
3. Create an API key and restrict it by HTTP referrer to your allowed domains.
4. Open **Configure API** in GeoCanvas and enter the key.
5. Turn on **Remember in this browser** only on a trusted machine, to keep the key between
   sessions.

The API loads on the `weekly` channel, and libraries are requested with
`google.maps.importLibrary()`.

## Privacy and security

- Zones and points are never sent to a backend of GeoCanvas's own; the app has none.
- Map data stays in the tab's memory until you download it.
- The API key is only persisted if you turn on **Remember in this browser**, in which case
  it's stored in `localStorage`, never in WKT, GeoJSON, or the configuration file.
- Since the key runs in the browser, protect it with HTTP referrer and API restrictions in
  Google Cloud.
- Location is only requested when you use **My location**, and it's never added to an
  export automatically.

## Documentation

| Document                                            | What it covers                                           |
| --------------------------------------------------- | -------------------------------------------------------- |
| [`ARCHITECTURE.md`](docs/ARCHITECTURE.md)           | Module boundaries, data flow and the update cycle        |
| [`CONFIGURATION.md`](docs/CONFIGURATION.md)         | The configuration schema, its constraints and migrations |
| [`TESTING.md`](docs/TESTING.md)                     | Test commands, coverage thresholds and manual checks     |
| [`DEPENDENCY_POLICY.md`](docs/DEPENDENCY_POLICY.md) | Browser support and the dependency update policy         |

## Project structure

```text
maps/
├── .github/                  # CI and automated updates
├── docs/                     # Architecture, configuration, testing and support
├── e2e/                      # Playwright tests and the fake Google Maps SDK
├── schemas/                  # Configuration JSON Schema
├── scripts/                  # Packaging
├── src/
│   ├── formats/               # One module per import/export format, plus the registry
│   │   ├── index.js           # FORMATS list and getFormat(id)
│   │   ├── shared.js          # Helpers shared across formats
│   │   ├── wkt.js
│   │   ├── geojson.js
│   │   └── kml.js
│   ├── formats.js             # Barrel re-exporting src/formats/index.js
│   ├── geometry.js            # Distances, area, point-in-shape, proximity
│   ├── configuration.js       # Migrate + validate the full config file
│   ├── ui.js, keyed-list.js   # DOM helpers and list reconciliation
│   └── point-status-client.js, point-status.worker.js
├── tests/
│   ├── formats/                # One test file per format, mirroring src/formats/
│   ├── geometry.test.js
│   ├── configuration.test.js
│   └── point-status-client.test.js
├── app.js                    # Map orchestration and session state
├── index.html                # Interface and modals
├── styles.css                # Visual design and responsive layout
├── package.json               # Scripts, browser support and dependencies
└── README.md                 # This file
```

## Limitations

- Only simple polygons, circles, rectangles and points are imported. `MultiPolygon`, holes,
  lines and routes are not supported.
- Polygon, circle and rectangle area and edge distance are local approximations meant for
  visual inspection, not cadastral-grade calculations.
- Circles and rectangles have no standard WKT, GeoJSON or KML representation, hence the
  `CIRCLE`/`RECTANGLE` WKT extensions and the extra GeoJSON/KML properties.
- Nothing autosaves: download the configuration to keep and later restore your work.

## License

Released under the [MIT License](LICENSE).
