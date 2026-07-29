const state = {
  map: null,
  AdvancedMarkerElement: null,
  InfoWindow: null,
  mode: "select",
  shapes: [],
  points: [],
  selectedShapeId: null,
  openPointId: null,
  pointInfoWindow: null,
  renameTarget: null,
  shapeFormat: "wkt",
  pointsFormat: "coordinates",
  dataFormat: "wkt",
  edgeThresholdMeters: 20,
  polygonDraft: null,
  polygonVertices: [],
  circleDraft: null,
  circleCenter: null,
  resizeBox: null,
  refreshFrame: null,
  pendingRefresh: {
    shapeExport: false,
    shapesList: false,
    pointStatuses: false,
    pointPopup: false,
  },
  listeners: [],
  toastTimer: null,
  idCounter: 1,
  nameCounters: {
    polygon: 0,
    circle: 0,
    point: 0,
  },
};

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const ROUND_DIGITS = 6;
const CIRCLE_SEGMENTS = 72;

function refreshIcons() {
  if (window.lucide) {
    window.lucide.createIcons({
      attrs: { "aria-hidden": "true" },
    });
  }
}

function resetPendingRefresh() {
  state.pendingRefresh = {
    shapeExport: false,
    shapesList: false,
    pointStatuses: false,
    pointPopup: false,
  };
}

function cancelScheduledRefresh() {
  if (state.refreshFrame !== null) {
    cancelAnimationFrame(state.refreshFrame);
    state.refreshFrame = null;
  }
  resetPendingRefresh();
}

function scheduleMapRefresh({
  shapeExport = true,
  shapesList = true,
  pointStatuses = true,
  pointPopup = true,
} = {}) {
  state.pendingRefresh.shapeExport ||= shapeExport;
  state.pendingRefresh.shapesList ||= shapesList;
  state.pendingRefresh.pointStatuses ||= pointStatuses;
  state.pendingRefresh.pointPopup ||= pointStatuses && pointPopup;
  if (state.refreshFrame !== null) return;

  state.refreshFrame = requestAnimationFrame(() => {
    state.refreshFrame = null;
    const pending = state.pendingRefresh;
    resetPendingRefresh();
    if (pending.pointStatuses) {
      refreshPointStatuses({ reopenPopup: pending.pointPopup });
    }
    if (pending.shapesList) renderShapesList();
    if (pending.shapeExport) updateShapeExport();
  });
}

function showToast(message, icon = "check") {
  const toast = $("#toast");
  $("#toastText").textContent = message;
  toast.querySelector("i, svg")?.remove();
  const iconNode = document.createElement("i");
  iconNode.setAttribute("data-lucide", icon);
  toast.prepend(iconNode);
  refreshIcons();
  toast.classList.add("show");
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => toast.classList.remove("show"), 2400);
}

function openModal(modal) {
  modal.hidden = false;
  document.body.style.overflow = "hidden";
  requestAnimationFrame(() => modal.querySelector("input, button")?.focus());
}

function closeModal(modal) {
  modal.hidden = true;
  document.body.style.overflow = "";
}

function roundCoordinate(value) {
  return Number(Number(value).toFixed(ROUND_DIGITS));
}

function formatCoordinate(value) {
  return Number(value).toFixed(ROUND_DIGITS);
}

function latLngLiteral(position) {
  if (!position) return { lat: 0, lng: 0 };
  const lat = typeof position.lat === "function" ? position.lat() : position.lat;
  const lng = typeof position.lng === "function" ? position.lng() : position.lng;
  return { lat: Number(lat), lng: Number(lng) };
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function copyText(text, successMessage = "Copiado al portapapeles") {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    textarea.remove();
  }
  showToast(successMessage);
}

function setApiStatus(connected, text) {
  $("#apiStatusDot").classList.toggle("connected", connected);
  $("#apiStatusText").textContent = text;
  $("#apiButton span").textContent = connected ? "Cambiar API" : "Configurar API";
}

function setMode(mode) {
  if (!state.map && mode !== "select") {
    openModal($("#apiModal"));
    return;
  }
  hideResizeBox();

  cancelDraft();
  state.mode = mode;
  $$(".tool-button").forEach((button) => {
    button.classList.toggle("active", button.dataset.mode === mode);
  });

  const instructions = {
    select: ["Selecciona una geometría para editarla", "Esc"],
    polygon: ["Haz clic para agregar vértices · doble clic o Enter para terminar", "Esc"],
    circle: ["Haz clic en el centro y después en el borde", "Esc"],
    point: ["Haz clic en el mapa para agregar puntos", "Esc"],
  };
  const [text, key] = instructions[mode];
  $("#drawInstructionText").textContent = text;
  $("#instructionKey").textContent = key;

  if (state.map) {
    state.map.setOptions({
      draggableCursor: mode === "select" ? null : "crosshair",
      disableDoubleClickZoom: mode === "polygon",
    });
  }

  if (mode !== "select") {
    selectShape(null);
  }
}

function cancelDraft() {
  if (state.polygonDraft) {
    state.polygonDraft.setMap(null);
  }
  if (state.circleDraft) {
    state.circleDraft.setMap(null);
  }
  state.polygonDraft = null;
  state.polygonVertices = [];
  state.circleDraft = null;
  state.circleCenter = null;
}

function attachMapInteractions() {
  state.listeners.push(
    state.map.addListener("click", (event) => {
      if (!event.latLng) return;
      if (state.mode === "polygon") {
        handlePolygonClick(event.latLng);
      } else if (state.mode === "circle") {
        handleCircleClick(event.latLng);
      } else if (state.mode === "point") {
        addPoint(latLngLiteral(event.latLng));
      } else {
        selectShape(null);
      }
    }),
    state.map.addListener("mousemove", (event) => {
      if (!event.latLng) return;
      if (state.mode === "polygon" && state.polygonDraft) {
        state.polygonDraft.setPath([...state.polygonVertices, event.latLng]);
      }
      if (state.mode === "circle" && state.circleDraft && state.circleCenter) {
        state.circleDraft.setRadius(
          distanceMeters(state.circleCenter, latLngLiteral(event.latLng)),
        );
      }
    }),
    state.map.addListener("dblclick", () => {
      if (state.mode === "polygon") {
        window.setTimeout(finishPolygon, 0);
      }
    }),
  );
}

function handlePolygonClick(latLng) {
  const point = latLngLiteral(latLng);
  state.polygonVertices.push(point);

  if (!state.polygonDraft) {
    state.polygonDraft = new google.maps.Polygon({
      map: state.map,
      path: state.polygonVertices,
      clickable: false,
      strokeColor: "#157a5b",
      strokeOpacity: 1,
      strokeWeight: 2,
      fillColor: "#68d7ad",
      fillOpacity: 0.2,
      zIndex: 50,
    });
  } else {
    state.polygonDraft.setPath(state.polygonVertices);
  }
}

function collapseConsecutiveVertices(vertices) {
  return vertices.filter((vertex, index) => {
    if (index === 0) return true;
    const previous = vertices[index - 1];
    return (
      Math.abs(vertex.lat - previous.lat) > 1e-8 ||
      Math.abs(vertex.lng - previous.lng) > 1e-8
    );
  });
}

function finishPolygon() {
  const vertices = collapseConsecutiveVertices(state.polygonVertices);
  if (vertices.length < 3) {
    showToast("Agrega al menos 3 vértices", "triangle-alert");
    return;
  }

  state.polygonDraft?.setMap(null);
  const overlay = new google.maps.Polygon({
    map: state.map,
    paths: vertices,
    strokeColor: "#157a5b",
    strokeOpacity: 1,
    strokeWeight: 2,
    fillColor: "#68d7ad",
    fillOpacity: 0.28,
    editable: false,
    draggable: false,
    zIndex: 20,
  });

  state.polygonDraft = null;
  state.polygonVertices = [];
  addShape("polygon", overlay);
  setMode("select");
}

function handleCircleClick(latLng) {
  const point = latLngLiteral(latLng);
  if (!state.circleCenter) {
    state.circleCenter = point;
    state.circleDraft = new google.maps.Circle({
      map: state.map,
      center: point,
      radius: 1,
      clickable: false,
      strokeColor: "#4a72ff",
      strokeOpacity: 1,
      strokeWeight: 2,
      fillColor: "#8099ff",
      fillOpacity: 0.2,
      zIndex: 50,
    });
    $("#drawInstructionText").textContent = "Mueve el cursor y haz clic para definir el radio";
    return;
  }

  const radius = Math.max(1, distanceMeters(state.circleCenter, point));
  state.circleDraft?.setMap(null);
  const overlay = new google.maps.Circle({
    map: state.map,
    center: state.circleCenter,
    radius,
    strokeColor: "#4a72ff",
    strokeOpacity: 1,
    strokeWeight: 2,
    fillColor: "#8099ff",
    fillOpacity: 0.25,
    editable: false,
    draggable: false,
    zIndex: 20,
  });

  state.circleDraft = null;
  state.circleCenter = null;
  addShape("circle", overlay);
  setMode("select");
}

function addShape(type, overlay) {
  state.nameCounters[type] += 1;
  const count = state.nameCounters[type];
  const shape = {
    id: `shape-${state.idCounter++}`,
    type,
    name: type === "polygon" ? `Polígono ${count}` : `Círculo ${count}`,
    overlay,
    eventHandles: [],
  };
  state.shapes.push(shape);

  shape.eventHandles.push(
    overlay.addListener("click", (event) => {
      if (state.mode === "point" && event.latLng) {
        addPoint(latLngLiteral(event.latLng));
      } else if (state.mode === "select") {
        // Clic en el polígono ya seleccionado y sin recuadro (modo vértices) →
        // re-habilita el recuadro. En cualquier otro caso, selecciona normal
        // (que ya lo muestra para un polígono recién seleccionado).
        if (state.selectedShapeId === shape.id && shape.type === "polygon" && !state.resizeBox) {
          showResizeBox(shape);
        } else {
          selectShape(shape.id);
        }
      }
    }),
  );

  if (type === "polygon") {
    const path = overlay.getPath();
    ["set_at", "insert_at", "remove_at"].forEach((eventName) => {
      shape.eventHandles.push(
        path.addListener(eventName, () => scheduleMapRefresh()),
      );
    });
    shape.eventHandles.push(
      overlay.addListener("dragend", () => scheduleMapRefresh()),
    );
  } else {
    ["center_changed", "radius_changed"].forEach((eventName) => {
      shape.eventHandles.push(
        overlay.addListener(eventName, () => scheduleMapRefresh()),
      );
    });
  }

  selectShape(shape.id);
  renderAll();
}

function selectShape(id) {
  hideResizeBox();
  state.selectedShapeId = id;
  state.shapes.forEach((shape) => {
    const selected = shape.id === id;
    shape.overlay.setEditable(selected);
    shape.overlay.setDraggable(selected);
    if (shape.type === "polygon") {
      shape.overlay.setOptions({
        strokeWeight: selected ? 3 : 2,
        fillOpacity: selected ? 0.34 : 0.28,
        zIndex: selected ? 30 : 20,
      });
    } else {
      shape.overlay.setOptions({
        strokeWeight: selected ? 3 : 2,
        fillOpacity: selected ? 0.31 : 0.25,
        zIndex: selected ? 30 : 20,
      });
    }
  });
  const selectedShape = state.shapes.find((item) => item.id === id);
  if (selectedShape && selectedShape.type === "polygon") {
    showResizeBox(selectedShape); // el recuadro aparece solo al seleccionar/dibujar
  }
  renderShapesList();
  updateShapeExport();
}

function deleteShape(id) {
  const index = state.shapes.findIndex((shape) => shape.id === id);
  if (index < 0) return;
  const [shape] = state.shapes.splice(index, 1);
  shape.eventHandles.forEach((listener) => listener.remove());
  shape.overlay.setMap(null);
  if (state.selectedShapeId === id) {
    state.selectedShapeId = state.shapes.at(-1)?.id ?? null;
  }
  selectShape(state.selectedShapeId);
  renderAll();
  showToast("Geometría eliminada", "trash-2");
}

// --- Redimensionar zona con un bounding box (Rectangle editable nativo) --------

function polygonBounds(overlay) {
  const bounds = new google.maps.LatLngBounds();
  overlay.getPath().getArray().forEach((latLng) => bounds.extend(latLng));
  return bounds;
}

function scalePolygonToBounds(overlay, fromBounds, toBounds) {
  const fromSW = fromBounds.getSouthWest();
  const fromNE = fromBounds.getNorthEast();
  const toSW = toBounds.getSouthWest();
  const toNE = toBounds.getNorthEast();
  const spanLatFrom = fromNE.lat() - fromSW.lat();
  const spanLngFrom = fromNE.lng() - fromSW.lng();
  if (spanLatFrom === 0 || spanLngFrom === 0) return; // caja degenerada
  const spanLatTo = toNE.lat() - toSW.lat();
  const spanLngTo = toNE.lng() - toSW.lng();
  const scaled = overlay.getPath().getArray().map((latLng) => ({
    lat: toSW.lat() + ((latLng.lat() - fromSW.lat()) / spanLatFrom) * spanLatTo,
    lng: toSW.lng() + ((latLng.lng() - fromSW.lng()) / spanLngFrom) * spanLngTo,
  }));
  replacePolygonPath(overlay, scaled);
}

function replacePolygonPath(overlay, coordinates) {
  const path = overlay.getPath();
  while (path.getLength() > coordinates.length) {
    path.removeAt(path.getLength() - 1);
  }
  coordinates.forEach((coordinate, index) => {
    if (index < path.getLength()) {
      path.setAt(index, coordinate);
    } else {
      path.push(coordinate);
    }
  });
}

const _RESIZE_HANDLE_KEYS = ["ne", "nw", "se", "sw", "n", "s", "e", "w"];

function boundsEdges(bounds) {
  const sw = bounds.getSouthWest();
  const ne = bounds.getNorthEast();
  return { north: ne.lat(), south: sw.lat(), east: ne.lng(), west: sw.lng() };
}

function resizeHandlePosition(edges, key) {
  const midLat = (edges.north + edges.south) / 2;
  const midLng = (edges.east + edges.west) / 2;
  const lat = key.includes("n") ? edges.north : key.includes("s") ? edges.south : midLat;
  const lng = key.includes("e") ? edges.east : key.includes("w") ? edges.west : midLng;
  return { lat, lng };
}

function createResizeHandleElement() {
  const handle = document.createElement("div");
  handle.className = "resize-handle";
  return handle;
}

function showResizeBox(shape) {
  hideResizeBox();
  if (shape.type !== "polygon") return;
  // El recuadro es el único control mientras está: reemplaza la edición de vértices
  // y el arrastre propio del polígono. Arrastrar el recuadro MUEVE la zona;
  // arrastrar una manija la ESCALA (ambos casos los cubre scalePolygonToBounds:
  // mover = misma escala con el SW desplazado).
  shape.overlay.setEditable(false);
  shape.overlay.setDraggable(false);
  const bounds = polygonBounds(shape.overlay);
  const rectangle = new google.maps.Rectangle({
    map: state.map,
    bounds,
    editable: true,
    draggable: true,
    strokeColor: "#f97316",
    strokeWeight: 2,
    fillOpacity: 0,
    zIndex: 40,
  });
  const box = { rectangle, shapeId: shape.id, previousBounds: bounds, listeners: [], handles: [] };
  // Manijas grandes decorativas (pointer-events: none) sobre las nativas: solo
  // dan visibilidad; el arrastre/redimensionado lo hace la manija nativa debajo.
  const edges = boundsEdges(bounds);
  box.handles = _RESIZE_HANDLE_KEYS.map((key) => ({
    key,
    marker: new state.AdvancedMarkerElement({
      map: state.map,
      position: resizeHandlePosition(edges, key),
      content: createResizeHandleElement(),
      zIndex: 50,
    }),
  }));
  box.listeners.push(rectangle.addListener("bounds_changed", () => {
    const newBounds = rectangle.getBounds();
    if (!newBounds) return;
    scalePolygonToBounds(shape.overlay, box.previousBounds, newBounds);
    box.previousBounds = newBounds;
    const currentEdges = boundsEdges(newBounds);
    box.handles.forEach(({ key, marker }) => {
      marker.position = resizeHandlePosition(currentEdges, key);
    });
    scheduleMapRefresh();
  }));
  // Un clic (no arrastre) sobre el recuadro lo quita → vuelve a la edición de
  // vértices del polígono. Volver a clickear la zona lo re-habilita.
  box.listeners.push(rectangle.addListener("click", hideResizeBox));
  state.resizeBox = box;
}

function hideResizeBox() {
  if (!state.resizeBox) return;
  state.resizeBox.listeners.forEach((listener) => listener.remove());
  state.resizeBox.handles.forEach(({ marker }) => {
    marker.map = null;
  });
  state.resizeBox.rectangle.setMap(null);
  const shape = state.shapes.find((item) => item.id === state.resizeBox.shapeId);
  if (shape && state.selectedShapeId === shape.id) {
    shape.overlay.setEditable(true);
    shape.overlay.setDraggable(true);
  }
  state.resizeBox = null;
}

function shapeSummary(shape) {
  if (shape.type === "polygon") {
    const path = getPolygonCoordinates(shape.overlay);
    return `${path.length} vértices`;
  }
  return `Radio ${formatDistance(shape.overlay.getRadius())}`;
}

function renderShapesList() {
  const list = $("#shapesList");
  $("#shapesEmpty").hidden = state.shapes.length > 0;
  list.innerHTML = state.shapes
    .map(
      (shape) => `
        <article class="list-item ${shape.id === state.selectedShapeId ? "selected" : ""}" data-shape-id="${shape.id}">
          <span class="item-symbol ${shape.type}">
            <i data-lucide="${shape.type === "polygon" ? "pentagon" : "circle"}"></i>
          </span>
          <span class="item-copy">
            <strong>${escapeHtml(shape.name)}</strong>
            <small>${escapeHtml(shapeSummary(shape))}</small>
          </span>
          <span class="item-actions">
            <button class="item-action" type="button" data-rename-shape="${shape.id}" aria-label="Cambiar nombre de ${escapeHtml(shape.name)}" title="Cambiar nombre">
              <i data-lucide="pencil"></i>
            </button>
            <button class="item-action" type="button" data-center-shape="${shape.id}" aria-label="Centrar ${escapeHtml(shape.name)}" title="Centrar">
              <i data-lucide="focus"></i>
            </button>
            <button class="item-action delete" type="button" data-delete-shape="${shape.id}" aria-label="Eliminar ${escapeHtml(shape.name)}" title="Eliminar">
              <i data-lucide="trash-2"></i>
            </button>
          </span>
        </article>
      `,
    )
    .join("");

  list.querySelectorAll("[data-shape-id]").forEach((item) => {
    item.addEventListener("click", () => selectShape(item.dataset.shapeId));
  });
  list.querySelectorAll("[data-center-shape]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      focusShape(button.dataset.centerShape);
    });
  });
  list.querySelectorAll("[data-rename-shape]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      openRenameModal("shape", button.dataset.renameShape);
    });
  });
  list.querySelectorAll("[data-delete-shape]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      deleteShape(button.dataset.deleteShape);
    });
  });
  refreshIcons();
}

function focusShape(id) {
  const shape = state.shapes.find((item) => item.id === id);
  if (!shape || !state.map) return;
  selectShape(id);
  if (shape.type === "circle") {
    state.map.fitBounds(shape.overlay.getBounds(), 80);
    return;
  }
  const bounds = new google.maps.LatLngBounds();
  shape.overlay.getPath().forEach((vertex) => bounds.extend(vertex));
  state.map.fitBounds(bounds, 80);
}

function getPolygonCoordinates(overlay) {
  return overlay
    .getPath()
    .getArray()
    .map((position) => latLngLiteral(position));
}

function circleCoordinates(center, radius, segments = CIRCLE_SEGMENTS) {
  const earthRadius = 6378137;
  const angularDistance = radius / earthRadius;
  const lat1 = (center.lat * Math.PI) / 180;
  const lng1 = (center.lng * Math.PI) / 180;
  const points = [];

  for (let index = 0; index < segments; index += 1) {
    const bearing = (index / segments) * Math.PI * 2;
    const lat2 = Math.asin(
      Math.sin(lat1) * Math.cos(angularDistance) +
        Math.cos(lat1) * Math.sin(angularDistance) * Math.cos(bearing),
    );
    const lng2 =
      lng1 +
      Math.atan2(
        Math.sin(bearing) * Math.sin(angularDistance) * Math.cos(lat1),
        Math.cos(angularDistance) - Math.sin(lat1) * Math.sin(lat2),
      );
    points.push({ lat: (lat2 * 180) / Math.PI, lng: (lng2 * 180) / Math.PI });
  }
  return points;
}

function closedCoordinates(points) {
  if (!points.length) return [];
  return [...points, points[0]];
}

function coordinatesToWktPolygon(points) {
  const coordinates = closedCoordinates(points)
    .map(({ lat, lng }) => `${formatCoordinate(lng)} ${formatCoordinate(lat)}`)
    .join(", ");
  return `POLYGON ((${coordinates}))`;
}

function shapeToWkt(shape) {
  const points =
    shape.type === "polygon"
      ? getPolygonCoordinates(shape.overlay)
      : circleCoordinates(latLngLiteral(shape.overlay.getCenter()), shape.overlay.getRadius());
  return coordinatesToWktPolygon(points);
}

function shapeToGeoJson(shape) {
  const points =
    shape.type === "polygon"
      ? getPolygonCoordinates(shape.overlay)
      : circleCoordinates(latLngLiteral(shape.overlay.getCenter()), shape.overlay.getRadius());
  const properties = {
    name: shape.name,
    shape: shape.type === "polygon" ? "Polygon" : "Circle",
  };

  if (shape.type === "circle") {
    const center = latLngLiteral(shape.overlay.getCenter());
    properties.center = [roundCoordinate(center.lng), roundCoordinate(center.lat)];
    properties.radiusMeters = roundCoordinate(shape.overlay.getRadius());
    properties.note = `Círculo aproximado con ${CIRCLE_SEGMENTS} segmentos`;
  }

  return JSON.stringify(
    {
      type: "Feature",
      properties,
      geometry: {
        type: "Polygon",
        coordinates: [
          closedCoordinates(points).map(({ lat, lng }) => [
            roundCoordinate(lng),
            roundCoordinate(lat),
          ]),
        ],
      },
    },
    null,
    2,
  );
}

function updateShapeExport() {
  const shape = state.shapes.find((item) => item.id === state.selectedShapeId);
  const card = $("#shapeExportCard");
  const output = $("#shapeOutput");
  const canEdit = Boolean(shape) && state.shapeFormat === "wkt";
  card.classList.toggle("is-disabled", !shape);
  output.readOnly = !canEdit;
  $("#applyShapeButton").disabled = !canEdit;

  if (!shape) {
    $("#selectedShapeTitle").textContent = "Selecciona una geometría";
    $("#selectedShapeType").textContent = "—";
    $("#shapeOutput").value = "";
    $("#shapeVertexCount").textContent = "—";
    $("#shapeMetricLabel").textContent = "Área aprox.";
    $("#shapeMetricValue").textContent = "—";
    return;
  }

  $("#selectedShapeTitle").textContent = shape.name;
  $("#selectedShapeType").textContent = shape.type === "polygon" ? "Polígono" : "Círculo";
  output.value =
    state.shapeFormat === "wkt" ? shapeToEditableWkt(shape) : shapeToGeoJson(shape);

  if (shape.type === "polygon") {
    const coordinates = getPolygonCoordinates(shape.overlay);
    $("#shapeVertexCount").textContent = coordinates.length;
    $("#shapeMetricLabel").textContent = "Área aprox.";
    $("#shapeMetricValue").textContent = formatArea(polygonAreaSquareMeters(coordinates));
  } else {
    $("#shapeVertexCount").textContent = "—";
    $("#shapeMetricLabel").textContent = "Radio";
    $("#shapeMetricValue").textContent = formatDistance(shape.overlay.getRadius());
  }
}

function applyShapeEdit() {
  const shape = state.shapes.find((item) => item.id === state.selectedShapeId);
  if (!shape) {
    showToast("Selecciona una geometría primero", "alert-triangle");
    return;
  }
  if (state.shapeFormat !== "wkt") {
    showToast("Cambia al formato WKT para aplicar", "alert-triangle");
    return;
  }
  let parsed;
  try {
    [parsed] = parseZonesWkt($("#shapeOutput").value);
  } catch (error) {
    showToast(error.message || "WKT inválido", "alert-triangle");
    return;
  }
  if (!parsed) {
    showToast("WKT vacío o inválido", "alert-triangle");
    return;
  }
  if (parsed.type !== shape.type) {
    showToast(`El WKT es un ${parsed.type}, no un ${shape.type}`, "alert-triangle");
    return;
  }
  hideResizeBox();
  if (shape.type === "polygon") {
    replacePolygonPath(shape.overlay, parsed.coordinates);
  } else {
    shape.overlay.setCenter(parsed.center);
    shape.overlay.setRadius(parsed.radiusMeters);
  }
  scheduleMapRefresh();
  if (shape.type === "polygon" && state.selectedShapeId === shape.id) showResizeBox(shape);
  showToast("Geometría actualizada", "check");
}

function createPinElement(index) {
  const pin = document.createElement("div");
  pin.className = "custom-pin";
  const label = document.createElement("span");
  label.textContent = index;
  pin.appendChild(label);
  return pin;
}

function addPoint(position) {
  const index = state.points.length + 1; // posición en la lista, no un contador global
  const marker = new state.AdvancedMarkerElement({
    map: state.map,
    position,
    title: `Punto ${index}`,
    collisionBehavior: google.maps.CollisionBehavior?.REQUIRED,
    gmpClickable: true,
    gmpDraggable: true,
    zIndex: 1000 + state.points.length,
  });
  marker.append(createPinElement(index));

  const point = {
    id: `point-${state.idCounter++}`,
    name: `Punto ${index}`,
    autoNamed: true, // nombre por defecto: se renumera al borrar; false si el usuario lo renombra
    marker,
    status: "unassigned",
    distanceToEdge: null,
    edgeSide: null,
    dragHandler: null,
    clickHandler: null,
  };
  point.dragHandler = marker.addListener("dragend", () => {
    renderAll();
    if (state.openPointId === point.id) openPointPopup(point.id);
  });
  point.clickHandler = () => openPointPopup(point.id);
  marker.addEventListener("gmp-click", point.clickHandler);
  state.points.push(point);
  renderAll();
}

function shapeCenter(shape) {
  if (shape.type === "circle") {
    return latLngLiteral(shape.overlay.getCenter());
  }
  const coordinates = getPolygonCoordinates(shape.overlay);
  const average = coordinates.reduce(
    (accumulator, point) => ({
      lat: accumulator.lat + point.lat,
      lng: accumulator.lng + point.lng,
    }),
    { lat: 0, lng: 0 },
  );
  average.lat /= coordinates.length;
  average.lng /= coordinates.length;
  if (pointInPolygon(average, coordinates)) return average;

  // El promedio puede quedar fuera de un polígono cóncavo. Una línea horizontal
  // entre cada par de latitudes de vértices produce intervalos interiores; se
  // elige el punto medio del intervalo más ancho.
  const latitudes = [...new Set(coordinates.map(({ lat }) => lat))].sort((a, b) => a - b);
  let best = null;
  for (let index = 0; index < latitudes.length - 1; index += 1) {
    const lat = (latitudes[index] + latitudes[index + 1]) / 2;
    const intersections = [];
    for (let edgeIndex = 0; edgeIndex < coordinates.length; edgeIndex += 1) {
      const start = coordinates[edgeIndex];
      const end = coordinates[(edgeIndex + 1) % coordinates.length];
      if ((start.lat > lat) === (end.lat > lat)) continue;
      intersections.push(
        start.lng + ((lat - start.lat) * (end.lng - start.lng)) / (end.lat - start.lat),
      );
    }
    intersections.sort((a, b) => a - b);
    for (let pairIndex = 0; pairIndex + 1 < intersections.length; pairIndex += 2) {
      const west = intersections[pairIndex];
      const east = intersections[pairIndex + 1];
      const width = east - west;
      if (!best || width > best.width) {
        best = { lat, lng: (west + east) / 2, width };
      }
    }
  }
  return best ? { lat: best.lat, lng: best.lng } : average;
}

function destinationPoint(origin, meters, bearingDegrees) {
  const earthRadius = 6371008.8;
  const angularDistance = meters / earthRadius;
  const bearing = (bearingDegrees * Math.PI) / 180;
  const lat1 = (origin.lat * Math.PI) / 180;
  const lng1 = (origin.lng * Math.PI) / 180;
  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(angularDistance) +
      Math.cos(lat1) * Math.sin(angularDistance) * Math.cos(bearing),
  );
  const lng2 =
    lng1 +
    Math.atan2(
      Math.sin(bearing) * Math.sin(angularDistance) * Math.cos(lat1),
      Math.cos(angularDistance) - Math.sin(lat1) * Math.sin(lat2),
    );
  return { lat: (lat2 * 180) / Math.PI, lng: (lng2 * 180) / Math.PI };
}

function edgeDistanceAlongBearing(shape, center, bearing) {
  if (shape.type === "circle") {
    return shape.overlay.getRadius();
  }

  const vertices = getPolygonCoordinates(shape.overlay);
  const earthRadius = 6371008.8;
  const referenceLat = (center.lat * Math.PI) / 180;
  const project = (coordinate) => ({
    x:
      ((coordinate.lng - center.lng) * Math.PI * earthRadius * Math.cos(referenceLat)) /
      180,
    y: ((coordinate.lat - center.lat) * Math.PI * earthRadius) / 180,
  });
  const bearingRadians = (bearing * Math.PI) / 180;
  const direction = { x: Math.sin(bearingRadians), y: Math.cos(bearingRadians) };
  const cross = (first, second) => first.x * second.y - first.y * second.x;
  let nearest = Number.POSITIVE_INFINITY;

  for (let index = 0; index < vertices.length; index += 1) {
    const start = project(vertices[index]);
    const end = project(vertices[(index + 1) % vertices.length]);
    const segment = { x: end.x - start.x, y: end.y - start.y };
    const denominator = cross(direction, segment);
    if (Math.abs(denominator) < 1e-9) continue;
    const rayDistance = cross(start, segment) / denominator;
    const segmentRatio = cross(start, direction) / denominator;
    if (
      rayDistance >= -1e-7 &&
      segmentRatio >= -1e-7 &&
      segmentRatio <= 1 + 1e-7
    ) {
      nearest = Math.min(nearest, Math.max(0, rayDistance));
    }
  }

  return Number.isFinite(nearest) ? nearest : 0;
}

function addPointAtDistance() {
  const shape = state.shapes.find((item) => item.id === state.selectedShapeId);
  if (!shape) {
    showToast("Selecciona una zona primero", "alert-triangle");
    return;
  }
  const distance = Number($("#pointDistanceInput").value);
  if (!Number.isFinite(distance) || distance < 0) {
    showToast("Distancia inválida", "alert-triangle");
    return;
  }
  const bearingValue = Number($("#pointBearingInput").value);
  const bearing = Number.isFinite(bearingValue)
    ? ((bearingValue % 360) + 360) % 360
    : 0;
  const inside = $("#pointInside").checked;
  const center = shapeCenter(shape);
  // Siempre relativo al borde: 0 = en el perímetro; el check decide adentro/afuera.
  const edge = edgeDistanceAlongBearing(shape, center, bearing);
  if (inside && distance > edge) {
    showToast(
      `La distancia interior máxima en este rumbo es ${formatEdgeDistance(edge)}`,
      "alert-triangle",
    );
    return;
  }
  const offsetFromCenter = inside ? edge - distance : edge + distance;
  addPoint(destinationPoint(center, offsetFromCenter, bearing));
  const side = distance === 0 ? "en el borde" : inside ? "adentro del borde" : "afuera del borde";
  showToast(`Punto a ${formatDistance(distance)} ${side} (${bearing}°) de ${shape.name}`);
}

function deletePoint(id) {
  const index = state.points.findIndex((point) => point.id === id);
  if (index < 0) return;
  const [point] = state.points.splice(index, 1);
  point.dragHandler?.remove();
  point.marker.removeEventListener("gmp-click", point.clickHandler);
  if (state.openPointId === id) {
    state.pointInfoWindow?.close();
    state.openPointId = null;
  }
  point.marker.map = null;
  renumberPoints();
  renderAll();
  showToast("Punto eliminado", "trash-2");
}

function renumberPoints() {
  state.points.forEach((point, index) => {
    if (point.autoNamed) point.name = `Punto ${index + 1}`;
    point.marker.title = point.name;
    point.marker.zIndex = 1000 + index;
    const label = point.marker.querySelector(".custom-pin span");
    if (label) label.textContent = index + 1;
  });
}

function renderPoints() {
  const list = $("#pointsList");
  $("#pointsEmpty").hidden = state.points.length > 0;
  $("#copyAllPointsButton").disabled = state.points.length === 0;
  $("#pointsExportCard").classList.toggle("is-disabled", state.points.length === 0);

  list.innerHTML = state.points
    .map((point) => {
      const position = latLngLiteral(point.marker.position);
      return `
        <article class="list-item point-status-${point.status}" data-point-id="${point.id}">
          <span class="item-symbol point ${point.status}"><i data-lucide="map-pin"></i></span>
          <span class="item-copy">
            <strong>${escapeHtml(point.name)}</strong>
            <small>${formatCoordinate(position.lat)}, ${formatCoordinate(position.lng)}</small>
            <small class="point-status-copy">
              <i class="${point.status}"></i>${escapeHtml(pointStatusLabel(point))}
            </small>
          </span>
          <span class="item-actions">
            <button class="item-action" type="button" data-rename-point="${point.id}" aria-label="Cambiar nombre de ${escapeHtml(point.name)}" title="Cambiar nombre">
              <i data-lucide="pencil"></i>
            </button>
            <button class="item-action" type="button" data-copy-point="${point.id}" aria-label="Copiar ${escapeHtml(point.name)}" title="Copiar">
              <i data-lucide="copy"></i>
            </button>
            <button class="item-action delete" type="button" data-delete-point="${point.id}" aria-label="Eliminar ${escapeHtml(point.name)}" title="Eliminar">
              <i data-lucide="trash-2"></i>
            </button>
          </span>
        </article>
      `;
    })
    .join("");

  state.points.forEach((point) => {
    point.listElement = list.querySelector(`[data-point-id="${point.id}"]`);
  });

  list.querySelectorAll("[data-point-id]").forEach((item) => {
    item.addEventListener("click", () => {
      focusPoint(item.dataset.pointId);
      openPointPopup(item.dataset.pointId);
    });
  });
  list.querySelectorAll("[data-rename-point]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      openRenameModal("point", button.dataset.renamePoint);
    });
  });
  list.querySelectorAll("[data-copy-point]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      const point = state.points.find((item) => item.id === button.dataset.copyPoint);
      if (!point) return;
      const position = latLngLiteral(point.marker.position);
      copyText(
        `${formatCoordinate(position.lat)}, ${formatCoordinate(position.lng)}`,
        `${point.name} copiado`,
      );
    });
  });
  list.querySelectorAll("[data-delete-point]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      deletePoint(button.dataset.deletePoint);
    });
  });
  updatePointsExport();
  refreshIcons();
}

function updatePointStatusElements() {
  if (state.points.some((point) => !point.listElement?.isConnected)) {
    renderPoints();
    return;
  }
  state.points.forEach((point) => {
    const item = point.listElement;
    item.className = `list-item point-status-${point.status}`;
    const symbol = item.querySelector(".item-symbol.point");
    if (symbol) symbol.className = `item-symbol point ${point.status}`;
    const statusCopy = item.querySelector(".point-status-copy");
    if (statusCopy) {
      statusCopy.innerHTML =
        `<i class="${point.status}"></i>${escapeHtml(pointStatusLabel(point))}`;
    }
  });
}

function focusPoint(id) {
  const point = state.points.find((item) => item.id === id);
  if (!point || !state.map) return;
  state.map.panTo(point.marker.position);
  if (state.map.getZoom() < 15) state.map.setZoom(15);
}

function parseLatLngInput(text) {
  const match = String(text).trim().match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

function startInlinePointCoordinateEdit(point, coordinateNode) {
  if (!coordinateNode.isConnected || coordinateNode.parentElement?.querySelector("input")) return;
  const input = document.createElement("input");
  input.className = "point-popup-coordinate-input";
  input.type = "text";
  input.value = coordinateNode.textContent;
  input.setAttribute("aria-label", "Latitud, longitud");
  coordinateNode.replaceWith(input);
  input.focus();
  input.select();

  let finished = false;
  const finish = (save) => {
    if (finished) return;
    finished = true;
    if (save) {
      const parsed = parseLatLngInput(input.value);
      if (parsed) {
        point.marker.position = parsed;
        renderAll();
        if (state.openPointId === point.id) openPointPopup(point.id);
        showToast("Coordenadas actualizadas", "check");
        return;
      }
      showToast("Coordenadas inválidas (usa: lat, lng)", "alert-triangle");
    }
    input.replaceWith(coordinateNode);
  };
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      finish(true);
    } else if (event.key === "Escape") {
      event.preventDefault();
      finish(false);
    }
  });
  input.addEventListener("blur", () => finish(true));
}

function openPointPopup(id) {
  const point = state.points.find((item) => item.id === id);
  if (!point || !state.map || !state.InfoWindow) return;
  const position = latLngLiteral(point.marker.position);
  const coordinates = `${formatCoordinate(position.lat)}, ${formatCoordinate(position.lng)}`;

  const popup = document.createElement("div");
  popup.className = "point-popup";

  const header = document.createElement("div");
  header.className = "point-popup-header";
  const icon = document.createElement("span");
  icon.className = "point-popup-icon";
  icon.innerHTML = '<i data-lucide="map-pin"></i>';
  const title = document.createElement("strong");
  title.className = "point-popup-title";
  title.textContent = point.name;
  title.tabIndex = 0;
  title.setAttribute("role", "button");
  title.title = "Doble clic para cambiar el nombre";
  title.setAttribute("aria-label", `Cambiar nombre de ${point.name}`);
  title.addEventListener("dblclick", () => startInlinePointRename(point, title));
  title.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === "F2") {
      event.preventDefault();
      startInlinePointRename(point, title);
    }
  });
  header.append(icon, title);

  const label = document.createElement("span");
  label.className = "point-popup-label";
  label.textContent = "Latitud, longitud";
  const coordinateValue = document.createElement("code");
  coordinateValue.className = "point-popup-coordinate";
  coordinateValue.textContent = coordinates;
  coordinateValue.tabIndex = 0;
  coordinateValue.setAttribute("role", "button");
  coordinateValue.title = "Doble clic para editar las coordenadas";
  coordinateValue.addEventListener("dblclick", () =>
    startInlinePointCoordinateEdit(point, coordinateValue),
  );
  coordinateValue.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === "F2") {
      event.preventDefault();
      startInlinePointCoordinateEdit(point, coordinateValue);
    }
  });

  const edgeDistance =
    point.status === "edge" && Number.isFinite(point.distanceToEdge)
      ? document.createElement("div")
      : null;
  if (edgeDistance) {
    edgeDistance.className = "point-popup-edge-distance";
    edgeDistance.innerHTML = '<i data-lucide="ruler"></i>';
    const edgeDistanceCopy = document.createElement("span");
    edgeDistanceCopy.textContent = `${formatEdgeDistance(point.distanceToEdge)} de la orilla más cercana · ${
      point.edgeSide === "outside" ? "lado exterior" : "lado interior"
    }`;
    edgeDistance.appendChild(edgeDistanceCopy);
  }

  const actions = document.createElement("div");
  actions.className = "point-popup-actions";
  const copyButton = document.createElement("button");
  copyButton.className = "point-popup-button primary";
  copyButton.type = "button";
  copyButton.innerHTML = '<i data-lucide="copy"></i><span>Copiar coordenadas</span>';
  copyButton.addEventListener("click", () =>
    copyText(coordinates, `Coordenadas de ${point.name} copiadas`),
  );
  const renameButton = document.createElement("button");
  renameButton.className = "point-popup-button";
  renameButton.type = "button";
  renameButton.title = "Cambiar nombre";
  renameButton.setAttribute("aria-label", `Cambiar nombre de ${point.name}`);
  renameButton.innerHTML = '<i data-lucide="pencil"></i>';
  renameButton.addEventListener("click", () => openRenameModal("point", point.id));
  const deleteButton = document.createElement("button");
  deleteButton.className = "point-popup-button danger";
  deleteButton.type = "button";
  deleteButton.title = "Eliminar punto";
  deleteButton.setAttribute("aria-label", `Eliminar ${point.name}`);
  deleteButton.innerHTML = '<i data-lucide="trash-2"></i>';
  deleteButton.addEventListener("click", () => deletePoint(point.id));
  actions.append(copyButton, renameButton, deleteButton);
  popup.append(header, label, coordinateValue);
  if (edgeDistance) popup.append(edgeDistance);
  popup.append(actions);

  if (!state.pointInfoWindow) {
    state.pointInfoWindow = new state.InfoWindow({ maxWidth: 300 });
    state.pointInfoWindow.addListener("closeclick", () => {
      state.openPointId = null;
    });
    // El InfoWindow adjunta su DOM después de open(); domready es el momento
    // fiable para que Lucide reemplace los <i data-lucide> por SVG.
    state.pointInfoWindow.addListener("domready", refreshIcons);
  }
  state.pointInfoWindow.setOptions({
    ariaLabel: point.name,
    content: popup,
  });
  state.pointInfoWindow.open({
    anchor: point.marker,
    map: state.map,
    shouldFocus: false,
  });
  state.openPointId = point.id;
  requestAnimationFrame(refreshIcons);
}

function startInlinePointRename(point, titleNode) {
  if (!titleNode.isConnected || titleNode.parentElement?.querySelector("input")) return;
  const input = document.createElement("input");
  input.className = "point-popup-title-input";
  input.type = "text";
  input.maxLength = 60;
  input.value = point.name;
  input.setAttribute("aria-label", "Nuevo nombre del punto");
  titleNode.replaceWith(input);
  input.focus();
  input.select();

  let finished = false;
  const finish = (save) => {
    if (finished) return;
    finished = true;
    const name = input.value.trim().replace(/\s+/g, " ");
    if (save && name) {
      point.name = name;
      point.autoNamed = false;
      point.marker.title = name;
      titleNode.textContent = name;
      titleNode.setAttribute("aria-label", `Cambiar nombre de ${name}`);
      renderAll();
      showToast("Nombre del punto actualizado", "check");
    }
    input.replaceWith(titleNode);
  };

  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      finish(true);
    } else if (event.key === "Escape") {
      event.preventDefault();
      finish(false);
    }
  });
  input.addEventListener("blur", () => finish(true));
}

function getRenameEntity(kind, id) {
  return kind === "shape"
    ? state.shapes.find((shape) => shape.id === id)
    : state.points.find((point) => point.id === id);
}

function openRenameModal(kind, id) {
  const entity = getRenameEntity(kind, id);
  if (!entity) return;
  state.renameTarget = { kind, id };
  $("#renameEntityType").textContent =
    kind === "shape"
      ? entity.type === "polygon"
        ? "Zona · Polígono"
        : "Zona · Círculo"
      : "Punto del mapa";
  $("#renameModalDescription").textContent =
    kind === "shape"
      ? "El nombre se actualizará en el inspector y en la exportación GeoJSON."
      : "Actualiza el nombre y/o las coordenadas (latitud, longitud) del punto.";
  $("#renameInput").value = entity.name;
  const coordinatesField = $("#renameCoordinatesField");
  if (kind === "point") {
    const position = latLngLiteral(entity.marker.position);
    $("#renameCoordinatesInput").value =
      `${formatCoordinate(position.lat)}, ${formatCoordinate(position.lng)}`;
    coordinatesField.hidden = false;
  } else {
    coordinatesField.hidden = true;
  }
  $("#renameError").textContent = "";
  openModal($("#renameModal"));
  requestAnimationFrame(() => {
    $("#renameInput").focus();
    $("#renameInput").select();
  });
}

function saveRename() {
  if (!state.renameTarget) return;
  const name = $("#renameInput").value.trim().replace(/\s+/g, " ");
  if (!name) {
    $("#renameError").textContent = "El nombre no puede estar vacío.";
    return;
  }
  const entity = getRenameEntity(state.renameTarget.kind, state.renameTarget.id);
  if (!entity) {
    closeModal($("#renameModal"));
    return;
  }

  const parsedCoordinates =
    state.renameTarget.kind === "point"
      ? parseLatLngInput($("#renameCoordinatesInput").value)
      : null;
  if (state.renameTarget.kind === "point" && !parsedCoordinates) {
    $("#renameError").textContent = "Coordenadas inválidas (usa: lat, lng).";
    return;
  }

  entity.name = name;
  if (state.renameTarget.kind === "point") {
    entity.marker.position = parsedCoordinates;
    entity.autoNamed = false;
    entity.marker.title = name;
  }
  const renamedPointId =
    state.renameTarget.kind === "point" ? state.renameTarget.id : null;
  state.renameTarget = null;
  closeModal($("#renameModal"));
  renderAll();
  if (renamedPointId && state.openPointId === renamedPointId) {
    openPointPopup(renamedPointId);
  }
  showToast("Nombre actualizado", "check");
}

function pointsAsCoordinates() {
  return state.points
    .map((point, index) => {
      const position = latLngLiteral(point.marker.position);
      return `${index + 1}. ${formatCoordinate(position.lat)}, ${formatCoordinate(position.lng)}`;
    })
    .join("\n");
}

function pointsAsWkt() {
  const coordinates = state.points
    .map((point) => {
      const position = latLngLiteral(point.marker.position);
      return `(${formatCoordinate(position.lng)} ${formatCoordinate(position.lat)})`;
    })
    .join(", ");
  return `MULTIPOINT (${coordinates})`;
}

function pointsAsGeoJson() {
  return JSON.stringify(
    {
      type: "FeatureCollection",
      features: state.points.map((point, index) => {
        const position = latLngLiteral(point.marker.position);
        return {
          type: "Feature",
          properties: { name: point.name, order: index + 1 },
          geometry: {
            type: "Point",
            coordinates: [roundCoordinate(position.lng), roundCoordinate(position.lat)],
          },
        };
      }),
    },
    null,
    2,
  );
}

function shapeToEditableWkt(shape) {
  if (shape.type === "circle") {
    const center = latLngLiteral(shape.overlay.getCenter());
    return `CIRCLE (${formatCoordinate(center.lng)} ${formatCoordinate(center.lat)}, ${Number(
      shape.overlay.getRadius().toFixed(3),
    )})`;
  }
  return shapeToWkt(shape);
}

function zonesAsWkt() {
  return JSON.stringify(
    state.shapes.map((shape) => ({
      ...(shape.name ? { name: shape.name } : {}),
      zona: shapeToEditableWkt(shape),
    })),
    null,
    2,
  );
}

function pointsAsNamedWkt() {
  return JSON.stringify(
    state.points.map((point) => {
      const position = latLngLiteral(point.marker.position);
      return {
        ...(point.name ? { name: point.name } : {}),
        punto: `POINT (${formatCoordinate(position.lng)} ${formatCoordinate(position.lat)})`,
      };
    }),
    null,
    2,
  );
}

function zonesAsGeoJson() {
  return JSON.stringify(
    {
      type: "FeatureCollection",
      features: state.shapes.map((shape) => JSON.parse(shapeToGeoJson(shape))),
    },
    null,
    2,
  );
}

function updateDataFormatUi() {
  $$("[data-data-format]").forEach((button) => {
    button.classList.toggle("active", button.dataset.dataFormat === state.dataFormat);
  });
  const isWkt = state.dataFormat === "wkt";
  $("#dataFormatHint").textContent = isWkt
    ? 'JSON con WKT: { "name": "Zona Norte", "zona": "POLYGON (...)" }'
    : "El nombre se lee desde properties.name de cada Feature.";
  $("#zonesInputHelp").textContent = isWkt
    ? "Objeto/arreglo JSON con zona, o WKT puro."
    : "FeatureCollection con Polygon o Circle.";
  $("#pointsInputHelp").textContent = isWkt
    ? "Objeto/arreglo JSON con punto, o POINT puro."
    : "FeatureCollection con geometrías Point.";
  $("#zonesDataInput").placeholder = isWkt
    ? '[\n  {\n    "name": "Zona Norte",\n    "zona": "POLYGON ((-99.14 19.43, -99.13 19.44, -99.12 19.43, -99.14 19.43))"\n  }\n]'
    : '{\n  "type": "FeatureCollection",\n  "features": []\n}';
  $("#pointsDataInput").placeholder = isWkt
    ? '[\n  {\n    "name": "Equipo 01",\n    "punto": "POINT (-99.133209 19.432608)"\n  }\n]'
    : '{\n  "type": "FeatureCollection",\n  "features": []\n}';
}

function populateDataListsFromMap() {
  if (state.dataFormat === "wkt") {
    $("#zonesDataInput").value = zonesAsWkt();
    $("#pointsDataInput").value = pointsAsNamedWkt();
  } else {
    $("#zonesDataInput").value = zonesAsGeoJson();
    $("#pointsDataInput").value = pointsAsGeoJson();
  }
  $("#dataError").textContent = "";
}

function parseNamedWktRecord(line, lineNumber) {
  const trimmed = line.trim();
  const namedMatch = trimmed.match(/^@name\s*=\s*("(?:\\.|[^"\\])*")\s*;\s*(.+)$/i);
  if (!namedMatch) return { name: null, wkt: trimmed };
  try {
    return { name: JSON.parse(namedMatch[1]), wkt: namedMatch[2].trim() };
  } catch {
    throw new Error(`Nombre inválido en la línea ${lineNumber}.`);
  }
}

function parseWktJsonRecords(text, property, label) {
  const trimmed = text.trim();
  if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return null;

  let value;
  try {
    value = JSON.parse(trimmed);
  } catch {
    try {
      const normalizedKeys = trimmed.replace(
        /([{,]\s*)(name|zona|punto)\s*:/gi,
        '$1"$2":',
      );
      value = JSON.parse(normalizedKeys);
    } catch {
      throw new Error(
        `${label}: usa JSON válido con comillas dobles o pega directamente la geometría WKT.`,
      );
    }
  }

  const records = Array.isArray(value) ? value : [value];
  return records.map((record, index) => {
    if (!record || typeof record !== "object" || Array.isArray(record)) {
      throw new Error(`${label}: el elemento ${index + 1} debe ser un objeto JSON.`);
    }
    if (typeof record[property] !== "string" || !record[property].trim()) {
      throw new Error(`${label}: falta la propiedad "${property}" en el elemento ${index + 1}.`);
    }
    if (record.name != null && typeof record.name !== "string") {
      throw new Error(`${label}: "name" debe ser texto en el elemento ${index + 1}.`);
    }
    return {
      name: record.name?.trim() || null,
      wkt: record[property].trim(),
      lineNumber: index + 1,
    };
  });
}

function rawWktRecords(text) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      const { name, wkt } = parseNamedWktRecord(line, index + 1);
      return { name, wkt, lineNumber: index + 1 };
    });
}

function parseCoordinatePair(value, lineNumber) {
  const numbers = value.trim().split(/\s+/).map(Number);
  if (
    numbers.length < 2 ||
    !Number.isFinite(numbers[0]) ||
    !Number.isFinite(numbers[1])
  ) {
    throw new Error(`Coordenada inválida en la línea ${lineNumber}.`);
  }
  return { lng: numbers[0], lat: numbers[1] };
}

function removeClosingCoordinate(coordinates) {
  if (coordinates.length < 2) return coordinates;
  const first = coordinates[0];
  const last = coordinates.at(-1);
  if (
    Math.abs(first.lat - last.lat) < 1e-10 &&
    Math.abs(first.lng - last.lng) < 1e-10
  ) {
    return coordinates.slice(0, -1);
  }
  return coordinates;
}

function parseZonesWkt(text) {
  const records =
    parseWktJsonRecords(text, "zona", "Zonas WKT") ?? rawWktRecords(text);
  return records.map(({ name, wkt, lineNumber }) => {
      const polygonMatch = wkt.match(/^POLYGON\s*\(\((.+)\)\)\s*$/i);
      if (polygonMatch) {
        const coordinates = removeClosingCoordinate(
          polygonMatch[1]
            .split(",")
            .map((pair) => parseCoordinatePair(pair, lineNumber)),
        );
        if (coordinates.length < 3) {
          throw new Error(`El polígono de la línea ${lineNumber} necesita 3 vértices.`);
        }
        return { type: "polygon", name, coordinates };
      }

      const circleMatch = wkt.match(
        /^CIRCLE\s*\(\s*([-+\d.eE]+)\s+([-+\d.eE]+)\s*,\s*([-+\d.eE]+)\s*\)\s*$/i,
      );
      if (circleMatch) {
        const lng = Number(circleMatch[1]);
        const lat = Number(circleMatch[2]);
        const radiusMeters = Number(circleMatch[3]);
        if (![lng, lat, radiusMeters].every(Number.isFinite) || radiusMeters <= 0) {
          throw new Error(`Círculo inválido en la línea ${lineNumber}.`);
        }
        return { type: "circle", name, center: { lat, lng }, radiusMeters };
      }
      throw new Error(`Geometría de zona no reconocida en la línea ${lineNumber}.`);
    });
}

function parsePointsWkt(text) {
  const records =
    parseWktJsonRecords(text, "punto", "Puntos WKT") ?? rawWktRecords(text);
  return records.map(({ name, wkt, lineNumber }) => {
      const pointMatch = wkt.match(
        /^POINT\s*\(\s*([-+\d.eE]+)\s+([-+\d.eE]+)\s*\)\s*$/i,
      );
      if (!pointMatch) throw new Error(`POINT inválido en la línea ${lineNumber}.`);
      const lng = Number(pointMatch[1]);
      const lat = Number(pointMatch[2]);
      if (![lng, lat].every(Number.isFinite)) {
        throw new Error(`Coordenada inválida en la línea ${lineNumber}.`);
      }
      return { name, position: { lat, lng } };
    });
}

function normalizeGeoJsonFeatures(text, label) {
  if (!text.trim()) return [];
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error(`${label}: el contenido GeoJSON no es JSON válido.`);
  }
  if (value.type === "FeatureCollection" && Array.isArray(value.features)) {
    return value.features;
  }
  if (value.type === "Feature") return [value];
  if (Array.isArray(value)) return value;
  throw new Error(`${label}: usa un Feature o FeatureCollection.`);
}

function parseZonesGeoJson(text) {
  return normalizeGeoJsonFeatures(text, "Zonas").map((feature, index) => {
    const properties = feature.properties ?? {};
    const shapeType = String(properties.shape ?? "").toLowerCase();
    if (shapeType === "circle") {
      const center = properties.center;
      const radiusMeters = Number(properties.radiusMeters);
      if (
        !Array.isArray(center) ||
        center.length < 2 ||
        ![center[0], center[1], radiusMeters].every(Number.isFinite) ||
        radiusMeters <= 0
      ) {
        throw new Error(`Círculo GeoJSON ${index + 1} sin centro o radio válido.`);
      }
      return {
        type: "circle",
        name: properties.name ?? null,
        center: { lat: Number(center[1]), lng: Number(center[0]) },
        radiusMeters,
      };
    }

    if (feature.geometry?.type !== "Polygon") {
      throw new Error(`La zona GeoJSON ${index + 1} no es Polygon ni Circle.`);
    }
    const ring = feature.geometry.coordinates?.[0];
    if (!Array.isArray(ring)) {
      throw new Error(`El polígono GeoJSON ${index + 1} no tiene coordenadas.`);
    }
    const coordinates = removeClosingCoordinate(
      ring.map((coordinate) => ({
        lat: Number(coordinate[1]),
        lng: Number(coordinate[0]),
      })),
    );
    if (
      coordinates.length < 3 ||
      coordinates.some(({ lat, lng }) => !Number.isFinite(lat) || !Number.isFinite(lng))
    ) {
      throw new Error(`El polígono GeoJSON ${index + 1} es inválido.`);
    }
    return { type: "polygon", name: properties.name ?? null, coordinates };
  });
}

function parsePointsGeoJson(text) {
  return normalizeGeoJsonFeatures(text, "Puntos").map((feature, index) => {
    if (feature.geometry?.type !== "Point") {
      throw new Error(`El elemento GeoJSON ${index + 1} no es Point.`);
    }
    const [lng, lat] = feature.geometry.coordinates ?? [];
    if (![lng, lat].every(Number.isFinite)) {
      throw new Error(`El punto GeoJSON ${index + 1} es inválido.`);
    }
    return {
      name: feature.properties?.name ?? null,
      position: { lat: Number(lat), lng: Number(lng) },
    };
  });
}

function createPolygonOverlay(coordinates) {
  return new google.maps.Polygon({
    map: state.map,
    paths: coordinates,
    strokeColor: "#157a5b",
    strokeOpacity: 1,
    strokeWeight: 2,
    fillColor: "#68d7ad",
    fillOpacity: 0.28,
    editable: false,
    draggable: false,
    zIndex: 20,
  });
}

function createCircleOverlay(center, radiusMeters) {
  return new google.maps.Circle({
    map: state.map,
    center,
    radius: radiusMeters,
    strokeColor: "#4a72ff",
    strokeOpacity: 1,
    strokeWeight: 2,
    fillColor: "#8099ff",
    fillOpacity: 0.25,
    editable: false,
    draggable: false,
    zIndex: 20,
  });
}

function addZoneDescriptor(descriptor) {
  const overlay =
    descriptor.type === "polygon"
      ? createPolygonOverlay(descriptor.coordinates)
      : createCircleOverlay(descriptor.center, descriptor.radiusMeters);
  addShape(descriptor.type, overlay);
  if (descriptor.name) state.shapes.at(-1).name = String(descriptor.name).slice(0, 60);
}

function addPointDescriptor(descriptor) {
  addPoint(descriptor.position);
  if (descriptor.name) {
    const point = state.points.at(-1);
    point.name = String(descriptor.name).slice(0, 60);
    point.autoNamed = false;
    point.marker.title = point.name;
  }
}

function resetMapData({ render = true } = {}) {
  hideResizeBox();
  state.shapes.forEach((shape) => {
    shape.eventHandles.forEach((listener) => listener.remove());
    shape.overlay.setMap(null);
  });
  state.points.forEach((point) => {
    point.dragHandler?.remove();
    point.marker.removeEventListener("gmp-click", point.clickHandler);
    point.marker.map = null;
  });
  state.pointInfoWindow?.close();
  state.openPointId = null;
  state.shapes = [];
  state.points = [];
  state.selectedShapeId = null;
  state.nameCounters = { polygon: 0, circle: 0, point: 0 };
  cancelDraft();
  if (render) renderAll();
}

function loadDataLists() {
  if (!state.map) {
    $("#dataError").textContent = "Conecta Google Maps antes de cargar las listas.";
    return;
  }
  try {
    const zones =
      state.dataFormat === "wkt"
        ? parseZonesWkt($("#zonesDataInput").value)
        : parseZonesGeoJson($("#zonesDataInput").value);
    const points =
      state.dataFormat === "wkt"
        ? parsePointsWkt($("#pointsDataInput").value)
        : parsePointsGeoJson($("#pointsDataInput").value);
    if (!zones.length && !points.length) {
      throw new Error("Agrega al menos una zona o un punto.");
    }
    if ($("#replaceMapData").checked) resetMapData({ render: false });
    zones.forEach(addZoneDescriptor);
    points.forEach(addPointDescriptor);
    renderAll();
    fitAll();
    $("#dataError").textContent = "";
    closeModal($("#dataModal"));
    showToast(`${zones.length} zonas y ${points.length} puntos cargados`, "file-check");
  } catch (error) {
    $("#dataError").textContent = error.message;
  }
}

function buildMapConfiguration() {
  const center = state.map ? latLngLiteral(state.map.getCenter()) : null;
  const configuration = {
    schema: "geocanvas-map-config",
    version: 2,
    exportedAt: new Date().toISOString(),
    settings: {
      edgeThresholdMeters: state.edgeThresholdMeters,
    },
    view: state.map
      ? {
          center: [roundCoordinate(center.lng), roundCoordinate(center.lat)],
          zoom: state.map.getZoom(),
        }
      : null,
    zones: state.shapes.map((shape) => ({
      ...(shape.name ? { name: shape.name } : {}),
      zona: shapeToEditableWkt(shape),
    })),
    points: state.points.map((point) => {
      const position = latLngLiteral(point.marker.position);
      return {
        ...(point.name ? { name: point.name } : {}),
        punto: `POINT (${formatCoordinate(position.lng)} ${formatCoordinate(position.lat)})`,
      };
    }),
  };
  // Opt-in: la trayectoria es la lista de puntos EN ORDEN con tiempo y precisión.
  // Sin marcar, la exportación queda plana (solo `points`), como hasta ahora.
  if ($("#exportTrajectory")?.checked && state.points.length > 0) {
    configuration.trajectory = buildTrajectory();
  }
  return configuration;
}

function buildTrajectory() {
  const intervalSeconds = Math.max(1, Number($("#trajectoryIntervalInput").value) || 10);
  const accuracyMeters = Math.max(0, Number($("#trajectoryAccuracyInput").value) || 0);
  const startTime = Date.now();
  return {
    path: state.points.map((point, index) => {
      const position = latLngLiteral(point.marker.position);
      return {
        ...(point.name ? { name: point.name } : {}),
        punto: `POINT (${formatCoordinate(position.lng)} ${formatCoordinate(position.lat)})`,
        t: new Date(startTime + index * intervalSeconds * 1000).toISOString(),
        accuracy_m: accuracyMeters,
      };
    }),
  };
}

function downloadMapConfiguration() {
  const contents = JSON.stringify(buildMapConfiguration(), null, 2);
  const blob = new Blob([contents], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `geocanvas-config-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  showToast("Configuración descargada", "download");
}

function showConfigPreview() {
  $("#configPreviewOutput").value = JSON.stringify(buildMapConfiguration(), null, 2);
  openModal($("#configPreviewModal"));
  requestAnimationFrame(refreshIcons);
}

function normalizeConfiguration(config) {
  if (
    !config ||
    config.schema !== "geocanvas-map-config" ||
    ![1, 2].includes(config.version)
  ) {
    throw new Error("El archivo no es una configuración GeoCanvas compatible.");
  }
  if (config.version === 2) {
    return {
      zones: parseZonesWkt(JSON.stringify(config.zones ?? [])),
      points: parsePointsWkt(JSON.stringify(config.points ?? [])),
    };
  }
  const zones = (config.zones ?? []).map((zone, index) => {
    if (zone.type === "polygon") {
      const coordinates = (zone.coordinates ?? []).map(([lng, lat]) => ({
        lat: Number(lat),
        lng: Number(lng),
      }));
      if (
        coordinates.length < 3 ||
        coordinates.some(({ lat, lng }) => !Number.isFinite(lat) || !Number.isFinite(lng))
      ) {
        throw new Error(`Polígono ${index + 1} inválido en el archivo.`);
      }
      return { type: "polygon", name: zone.name ?? null, coordinates };
    }
    if (zone.type === "circle") {
      const [lng, lat] = zone.center ?? [];
      const radiusMeters = Number(zone.radiusMeters);
      if (![lng, lat, radiusMeters].every(Number.isFinite) || radiusMeters <= 0) {
        throw new Error(`Círculo ${index + 1} inválido en el archivo.`);
      }
      return {
        type: "circle",
        name: zone.name ?? null,
        center: { lat: Number(lat), lng: Number(lng) },
        radiusMeters,
      };
    }
    throw new Error(`Tipo de zona no válido en la posición ${index + 1}.`);
  });
  const points = (config.points ?? []).map((point, index) => {
    const [lng, lat] = point.coordinates ?? [];
    if (![lng, lat].every(Number.isFinite)) {
      throw new Error(`Punto ${index + 1} inválido en el archivo.`);
    }
    return {
      name: point.name ?? null,
      position: { lat: Number(lat), lng: Number(lng) },
    };
  });
  return { zones, points };
}

function loadMapConfiguration(config) {
  if (!state.map) {
    throw new Error("Conecta Google Maps antes de cargar una configuración.");
  }
  const { zones, points } = normalizeConfiguration(config);
  resetMapData({ render: false });
  const threshold = Number(config.settings?.edgeThresholdMeters);
  if (Number.isFinite(threshold) && threshold > 0) {
    state.edgeThresholdMeters = Math.min(10000, Math.max(1, threshold));
    $("#edgeThresholdInput").value = state.edgeThresholdMeters;
  }
  zones.forEach(addZoneDescriptor);
  points.forEach(addPointDescriptor);
  renderAll();
  fitAll({ preferShapes: true });
  populateDataListsFromMap();
}

async function handleConfigurationFile(file) {
  if (!file) return;
  try {
    const config = JSON.parse(await file.text());
    loadMapConfiguration(config);
    $("#dataError").textContent = "";
    closeModal($("#dataModal"));
    showToast("Configuración restaurada", "file-check");
  } catch (error) {
    $("#dataError").textContent =
      error instanceof SyntaxError ? "El archivo no contiene JSON válido." : error.message;
  }
}

function updatePointsExport() {
  const exporters = {
    coordinates: pointsAsCoordinates,
    wkt: pointsAsWkt,
    geojson: pointsAsGeoJson,
  };
  $("#pointsOutput").value = state.points.length ? exporters[state.pointsFormat]() : "";
}

function renderAll() {
  cancelScheduledRefresh();
  recalculatePointStatuses();
  const shapeCount = state.shapes.length;
  const pointCount = state.points.length;
  $("#shapeCount").textContent = shapeCount;
  $("#pointCount").textContent = pointCount;
  $("#shapeBadge").textContent = shapeCount;
  $("#pointBadge").textContent = pointCount;
  renderShapesList();
  renderPoints();
  updateShapeExport();
}

function clearAll() {
  if (!state.shapes.length && !state.points.length) {
    showToast("El mapa ya está vacío", "info");
    return;
  }
  if (!window.confirm("¿Eliminar todas las geometrías y puntos del mapa?")) return;

  resetMapData();
  showToast("Mapa limpio", "trash-2");
}

function fitAll({ preferShapes = false } = {}) {
  if (!state.map) {
    openModal($("#apiModal"));
    return;
  }
  const bounds = new google.maps.LatLngBounds();
  let hasObjects = false;

  state.shapes.forEach((shape) => {
    hasObjects = true;
    if (shape.type === "circle") {
      bounds.union(shape.overlay.getBounds());
    } else {
      shape.overlay.getPath().forEach((vertex) => bounds.extend(vertex));
    }
  });
  if (!preferShapes || !state.shapes.length) {
    state.points.forEach((point) => {
      hasObjects = true;
      bounds.extend(point.marker.position);
    });
  }

  if (hasObjects) {
    state.map.fitBounds(bounds, 70);
  } else {
    state.map.setCenter({ lat: 19.432608, lng: -99.133209 });
    state.map.setZoom(12);
  }
}

function locateUser() {
  if (!state.map) {
    openModal($("#apiModal"));
    return;
  }
  if (!navigator.geolocation) {
    showToast("Tu navegador no ofrece geolocalización", "triangle-alert");
    return;
  }
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      state.map.panTo({ lat: coords.latitude, lng: coords.longitude });
      state.map.setZoom(16);
      showToast("Mapa centrado en tu ubicación", "locate-fixed");
    },
    () => showToast("No fue posible obtener tu ubicación", "triangle-alert"),
    { enableHighAccuracy: true, timeout: 8000 },
  );
}

function distanceMeters(a, b) {
  const earthRadius = 6371008.8;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const deltaLat = ((b.lat - a.lat) * Math.PI) / 180;
  const deltaLng = ((b.lng - a.lng) * Math.PI) / 180;
  const sinLat = Math.sin(deltaLat / 2);
  const sinLng = Math.sin(deltaLng / 2);
  const haversine =
    sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return earthRadius * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

function pointInPolygon(point, vertices) {
  let inside = false;
  for (let index = 0, previous = vertices.length - 1; index < vertices.length; previous = index++) {
    const currentVertex = vertices[index];
    const previousVertex = vertices[previous];
    const intersects =
      currentVertex.lat > point.lat !== previousVertex.lat > point.lat &&
      point.lng <
        ((previousVertex.lng - currentVertex.lng) * (point.lat - currentVertex.lat)) /
          (previousVertex.lat - currentVertex.lat) +
          currentVertex.lng;
    if (intersects) inside = !inside;
  }
  return inside;
}

function pointToSegmentDistanceMeters(point, start, end) {
  const earthRadius = 6371008.8;
  const referenceLat = (point.lat * Math.PI) / 180;
  const project = (coordinate) => ({
    x:
      ((coordinate.lng - point.lng) * Math.PI * earthRadius * Math.cos(referenceLat)) /
      180,
    y: ((coordinate.lat - point.lat) * Math.PI * earthRadius) / 180,
  });
  const a = project(start);
  const b = project(end);
  const deltaX = b.x - a.x;
  const deltaY = b.y - a.y;
  const lengthSquared = deltaX * deltaX + deltaY * deltaY;
  if (lengthSquared === 0) return Math.hypot(a.x, a.y);
  const projection = Math.max(
    0,
    Math.min(1, -(a.x * deltaX + a.y * deltaY) / lengthSquared),
  );
  return Math.hypot(a.x + projection * deltaX, a.y + projection * deltaY);
}

function distanceToPolygonBoundaryMeters(point, vertices) {
  let minimumDistance = Number.POSITIVE_INFINITY;
  for (let index = 0; index < vertices.length; index += 1) {
    minimumDistance = Math.min(
      minimumDistance,
      pointToSegmentDistanceMeters(
        point,
        vertices[index],
        vertices[(index + 1) % vertices.length],
      ),
    );
  }
  return minimumDistance;
}

function buildZoneEvaluation(shape) {
  if (shape.type === "circle") {
    return {
      type: "circle",
      center: latLngLiteral(shape.overlay.getCenter()),
      radiusMeters: shape.overlay.getRadius(),
    };
  }
  const vertices = getPolygonCoordinates(shape.overlay);
  return {
    type: "polygon",
    vertices,
    bounds: vertices.reduce(
      (bounds, vertex) => ({
        north: Math.max(bounds.north, vertex.lat),
        south: Math.min(bounds.south, vertex.lat),
        east: Math.max(bounds.east, vertex.lng),
        west: Math.min(bounds.west, vertex.lng),
      }),
      {
        north: Number.NEGATIVE_INFINITY,
        south: Number.POSITIVE_INFINITY,
        east: Number.NEGATIVE_INFINITY,
        west: Number.POSITIVE_INFINITY,
      },
    ),
  };
}

function distanceToBoundsMeters(point, bounds) {
  const nearest = {
    lat: Math.max(bounds.south, Math.min(bounds.north, point.lat)),
    lng: Math.max(bounds.west, Math.min(bounds.east, point.lng)),
  };
  return distanceMeters(point, nearest);
}

function pointZoneState(point, shape, evaluation = buildZoneEvaluation(shape)) {
  if (evaluation.type === "circle") {
    const signedDistance =
      distanceMeters(evaluation.center, point) - evaluation.radiusMeters;
    const edgeDistance = Math.abs(signedDistance);
    if (edgeDistance <= state.edgeThresholdMeters) {
      return {
        status: "edge",
        distance: edgeDistance,
        edgeSide: signedDistance <= 0 ? "inside" : "outside",
      };
    }
    return {
      status: signedDistance < 0 ? "inside" : "outside",
      distance: edgeDistance,
      edgeSide: null,
    };
  }

  const boundsDistance = distanceToBoundsMeters(point, evaluation.bounds);
  if (boundsDistance > state.edgeThresholdMeters) {
    return {
      status: "outside",
      distance: Number.POSITIVE_INFINITY,
      edgeSide: null,
    };
  }

  const edgeDistance = distanceToPolygonBoundaryMeters(point, evaluation.vertices);
  const inside = pointInPolygon(point, evaluation.vertices);
  if (edgeDistance <= state.edgeThresholdMeters) {
    return {
      status: "edge",
      distance: edgeDistance,
      edgeSide: inside ? "inside" : "outside",
    };
  }
  return {
    status: inside ? "inside" : "outside",
    distance: edgeDistance,
    edgeSide: null,
  };
}

function recalculatePointStatuses() {
  const statusPriority = { unassigned: 0, outside: 1, edge: 2, inside: 3 };
  const zoneEvaluations = state.shapes.map((shape) => ({
    shape,
    evaluation: buildZoneEvaluation(shape),
  }));
  state.points.forEach((point) => {
    let best = { status: "unassigned", distance: null, edgeSide: null };
    const position = latLngLiteral(point.marker.position);

    zoneEvaluations.forEach(({ shape, evaluation }) => {
      const candidate = pointZoneState(position, shape, evaluation);
      if (
        statusPriority[candidate.status] > statusPriority[best.status] ||
        (candidate.status === best.status &&
          (best.distance === null || candidate.distance < best.distance))
      ) {
        best = candidate;
      }
    });

    point.status = best.status;
    point.distanceToEdge = best.distance;
    point.edgeSide = best.edgeSide;
    const pin = point.marker.querySelector(".custom-pin");
    if (pin) {
      pin.classList.remove("status-inside", "status-edge", "status-outside");
      if (best.status !== "unassigned") pin.classList.add(`status-${best.status}`);
    }
  });
}

function refreshPointStatuses({ reopenPopup = false } = {}) {
  recalculatePointStatuses();
  updatePointStatusElements();
  if (reopenPopup && state.openPointId) openPointPopup(state.openPointId);
}

function pointStatusLabel(point) {
  if (point.status === "inside") return "Dentro de zona";
  if (point.status === "edge") {
    return `En orilla · ${formatDistance(point.distanceToEdge ?? 0)}`;
  }
  if (point.status === "outside") return "Fuera de zona";
  return "Sin zonas para evaluar";
}

function polygonAreaSquareMeters(points) {
  if (points.length < 3) return 0;
  const meanLat =
    (points.reduce((total, point) => total + point.lat, 0) / points.length) *
    (Math.PI / 180);
  const metersPerDegreeLat = 111132.92;
  const metersPerDegreeLng = 111412.84 * Math.cos(meanLat);
  let sum = 0;

  for (let index = 0; index < points.length; index += 1) {
    const current = points[index];
    const next = points[(index + 1) % points.length];
    const x1 = current.lng * metersPerDegreeLng;
    const y1 = current.lat * metersPerDegreeLat;
    const x2 = next.lng * metersPerDegreeLng;
    const y2 = next.lat * metersPerDegreeLat;
    sum += x1 * y2 - x2 * y1;
  }
  return Math.abs(sum) / 2;
}

function formatDistance(meters) {
  if (meters >= 1000) return `${(meters / 1000).toFixed(2)} km`;
  return `${Math.round(meters).toLocaleString("es-MX")} m`;
}

function formatEdgeDistance(meters) {
  if (meters >= 1000) return `${(meters / 1000).toFixed(2)} km`;
  const rounded = Number(meters.toFixed(meters < 100 ? 1 : 0));
  return `${rounded.toLocaleString("es-MX")} m`;
}

function formatArea(squareMeters) {
  if (squareMeters >= 1_000_000) return `${(squareMeters / 1_000_000).toFixed(2)} km²`;
  return `${Math.round(squareMeters).toLocaleString("es-MX")} m²`;
}

async function initializeMap() {
  const { Map, InfoWindow } = await google.maps.importLibrary("maps");
  const { AdvancedMarkerElement } = await google.maps.importLibrary("marker");
  state.AdvancedMarkerElement = AdvancedMarkerElement;
  state.InfoWindow = InfoWindow;
  state.map = new Map($("#map"), {
    center: { lat: 19.432608, lng: -99.133209 },
    zoom: 12,
    mapId: "DEMO_MAP_ID",
    mapTypeControl: false,
    streetViewControl: false,
    fullscreenControl: false,
    clickableIcons: false,
    gestureHandling: "greedy",
  });
  attachMapInteractions();
  $("#mapPlaceholder").classList.add("hidden");
  setApiStatus(true, "Google Maps conectado");
  setMode("select");
}

function loadGoogleMaps(apiKey) {
  return new Promise((resolve, reject) => {
    if (window.google?.maps) {
      initializeMap().then(resolve).catch(reject);
      return;
    }

    const callbackName = `initGeoCanvas_${Date.now()}`;
    window.gm_authFailure = () => {
      localStorage.removeItem("geocanvas-google-maps-key");
      state.map = null;
      $("#map").replaceChildren();
      $("#mapPlaceholder").classList.remove("hidden");
      setApiStatus(false, "Clave de Google Maps rechazada");
      $("#apiError").textContent =
        "Google rechazó la clave. Verifica la clave, las restricciones de dominio y que Maps JavaScript API esté habilitada.";
      openModal($("#apiModal"));
      reject(new Error("Google rechazó la clave."));
    };

    window[callbackName] = async () => {
      try {
        await initializeMap();
        resolve();
      } catch (error) {
        reject(error);
      } finally {
        delete window[callbackName];
      }
    };

    const script = document.createElement("script");
    script.id = "google-maps-script";
    script.async = true;
    script.defer = true;
    script.src =
      `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}` +
      `&v=weekly&loading=async&callback=${callbackName}`;
    script.onerror = () => {
      delete window[callbackName];
      script.remove();
      reject(new Error("No se pudo descargar Google Maps."));
    };
    document.head.appendChild(script);

    window.setTimeout(() => {
      if (!state.map) reject(new Error("Google Maps tardó demasiado en responder."));
    }, 15000);
  });
}

async function connectApi() {
  const key = $("#apiKeyInput").value.trim();
  const errorNode = $("#apiError");
  if (!key) {
    errorNode.textContent = "Ingresa una clave de Google Maps.";
    return;
  }

  const button = $("#connectApiButton");
  button.disabled = true;
  button.querySelector("span").textContent = "Conectando…";
  errorNode.textContent = "";

  try {
    if ($("#rememberKey").checked) {
      localStorage.setItem("geocanvas-google-maps-key", key);
    } else {
      localStorage.removeItem("geocanvas-google-maps-key");
    }
    await loadGoogleMaps(key);
    closeModal($("#apiModal"));
    showToast("Google Maps conectado", "plug-zap");
  } catch (error) {
    errorNode.textContent =
      `${error.message} Verifica la clave, las restricciones de dominio y que Maps JavaScript API esté habilitada.`;
    localStorage.removeItem("geocanvas-google-maps-key");
  } finally {
    button.disabled = false;
    button.querySelector("span").textContent = "Conectar mapa";
  }
}

function bindUi() {
  refreshIcons();

  $("#apiButton").addEventListener("click", () => openModal($("#apiModal")));
  $("#placeholderApiButton").addEventListener("click", () => openModal($("#apiModal")));
  $("#closeApiModal").addEventListener("click", () => closeModal($("#apiModal")));
  $("#cancelApiButton").addEventListener("click", () => closeModal($("#apiModal")));
  $("#connectApiButton").addEventListener("click", connectApi);
  $("#apiKeyInput").addEventListener("keydown", (event) => {
    if (event.key === "Enter") connectApi();
  });
  $("#toggleKeyVisibility").addEventListener("click", () => {
    const input = $("#apiKeyInput");
    input.type = input.type === "password" ? "text" : "password";
  });

  $("#dataButton").addEventListener("click", () => {
    updateDataFormatUi();
    populateDataListsFromMap();
    openModal($("#dataModal"));
  });
  $("#closeDataModal").addEventListener("click", () => closeModal($("#dataModal")));
  $$("[data-data-format]").forEach((button) => {
    button.addEventListener("click", () => {
      state.dataFormat = button.dataset.dataFormat;
      updateDataFormatUi();
      populateDataListsFromMap();
    });
  });
  $("#refreshDataListsButton").addEventListener("click", () => {
    populateDataListsFromMap();
    showToast("Listas actualizadas desde el mapa", "refresh-cw");
  });
  $("#loadDataListsButton").addEventListener("click", loadDataLists);
  $("#jsonDropzone").addEventListener("click", () => $("#configFileInput").click());
  $("#configFileInput").addEventListener("change", (event) => {
    handleConfigurationFile(event.target.files?.[0]);
    event.target.value = "";
  });
  ["dragenter", "dragover"].forEach((eventName) => {
    $("#jsonDropzone").addEventListener(eventName, (event) => {
      event.preventDefault();
      $("#jsonDropzone").classList.add("is-dragging");
    });
  });
  ["dragleave", "drop"].forEach((eventName) => {
    $("#jsonDropzone").addEventListener(eventName, (event) => {
      event.preventDefault();
      $("#jsonDropzone").classList.remove("is-dragging");
    });
  });
  $("#jsonDropzone").addEventListener("drop", (event) => {
    handleConfigurationFile(event.dataTransfer?.files?.[0]);
  });

  $("#helpButton").addEventListener("click", () => openModal($("#helpModal")));
  $("#closeHelpModal").addEventListener("click", () => closeModal($("#helpModal")));
  $("#helpDoneButton").addEventListener("click", () => closeModal($("#helpModal")));
  $("#closeRenameModal").addEventListener("click", () => {
    state.renameTarget = null;
    closeModal($("#renameModal"));
  });
  $("#cancelRenameButton").addEventListener("click", () => {
    state.renameTarget = null;
    closeModal($("#renameModal"));
  });
  $("#saveRenameButton").addEventListener("click", saveRename);
  $("#renameInput").addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      saveRename();
    }
  });

  $$(".modal-backdrop").forEach((backdrop) => {
    backdrop.addEventListener("click", (event) => {
      if (event.target === backdrop) closeModal(backdrop);
    });
  });

  $$(".tool-button").forEach((button) => {
    button.addEventListener("click", () => setMode(button.dataset.mode));
  });

  $$(".segment-tab").forEach((button) => {
    button.addEventListener("click", () => {
      $$(".segment-tab").forEach((item) => item.classList.toggle("active", item === button));
      $$(".inspector-panel").forEach((panel) => {
        panel.classList.toggle("active", panel.id === button.dataset.panel);
      });
    });
  });

  $$("[data-shape-format]").forEach((button) => {
    button.addEventListener("click", () => {
      state.shapeFormat = button.dataset.shapeFormat;
      $$("[data-shape-format]").forEach((item) =>
        item.classList.toggle("active", item === button),
      );
      updateShapeExport();
    });
  });

  $("#addPointAtDistanceButton").addEventListener("click", addPointAtDistance);

  $$("[data-points-format]").forEach((button) => {
    button.addEventListener("click", () => {
      state.pointsFormat = button.dataset.pointsFormat;
      $$("[data-points-format]").forEach((item) =>
        item.classList.toggle("active", item === button),
      );
      updatePointsExport();
    });
  });

  $("#copyShapeButton").addEventListener("click", () =>
    copyText($("#shapeOutput").value, `${state.shapeFormat.toUpperCase()} copiado`),
  );
  $("#applyShapeButton").addEventListener("click", applyShapeEdit);
  $("#copyAllPointsButton").addEventListener("click", () =>
    copyText(pointsAsCoordinates(), "Lista de puntos copiada"),
  );
  $("#copyPointsOutputButton").addEventListener("click", () =>
    copyText($("#pointsOutput").value, "Puntos copiados"),
  );
  $("#clearAllButton").addEventListener("click", clearAll);
  $("#fitButton").addEventListener("click", fitAll);
  $("#locateButton").addEventListener("click", locateUser);
  $("#downloadConfigButton").addEventListener("click", downloadMapConfiguration);
  $("#visualizeConfigButton").addEventListener("click", showConfigPreview);
  $("#closeConfigPreviewModal").addEventListener("click", () => closeModal($("#configPreviewModal")));
  $("#copyConfigPreviewButton").addEventListener("click", () =>
    copyText($("#configPreviewOutput").value, "Configuración copiada"),
  );
  $("#exportTrajectory").addEventListener("change", (event) => {
    $("#trajectoryOptions").hidden = !event.target.checked;
  });
  $("#edgeThresholdInput").addEventListener("input", (event) => {
    const value = Number(event.target.value);
    if (!Number.isFinite(value) || value <= 0) return;
    state.edgeThresholdMeters = Math.min(10000, Math.max(1, value));
    scheduleMapRefresh({
      shapeExport: false,
      shapesList: false,
      pointStatuses: true,
      pointPopup: true,
    });
  });
  $("#edgeThresholdInput").addEventListener("change", (event) => {
    event.target.value = state.edgeThresholdMeters;
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      const openBackdrop = $$(".modal-backdrop").find((modal) => !modal.hidden);
      if (openBackdrop) {
        closeModal(openBackdrop);
      } else {
        cancelDraft();
        setMode("select");
      }
    }
    if (event.key === "Enter" && state.mode === "polygon") {
      finishPolygon();
    }
  });
}

function bootstrap() {
  bindUi();
  renderAll();
  const savedKey = localStorage.getItem("geocanvas-google-maps-key");
  if (savedKey) {
    $("#apiKeyInput").value = savedKey;
    $("#rememberKey").checked = true;
    loadGoogleMaps(savedKey).catch(() => {
      localStorage.removeItem("geocanvas-google-maps-key");
      setApiStatus(false, "No se pudo conectar Google Maps");
      openModal($("#apiModal"));
    });
  }
}

bootstrap();

export {
  buildZoneEvaluation,
  circleCoordinates,
  coordinatesToWktPolygon,
  distanceMeters,
  distanceToBoundsMeters,
  distanceToPolygonBoundaryMeters,
  edgeDistanceAlongBearing,
  normalizeConfiguration,
  parseLatLngInput,
  parsePointsGeoJson,
  parsePointsWkt,
  parseZonesGeoJson,
  parseZonesWkt,
  pointInPolygon,
  pointZoneState,
  polygonAreaSquareMeters,
  replacePolygonPath,
  scheduleMapRefresh,
  shapeCenter,
  startInlinePointRename,
};
