import {
  destinationPoint,
  distanceMeters,
  formatArea,
  formatCoordinate,
  formatDistance,
  formatEdgeDistance,
  latLngLiteral,
  pointInPolygon,
  polygonAreaSquareMeters,
  polygonBoundsLiteral,
  projectToLocalMeters,
  rectangleVertices,
  roundCoordinate,
  transformVerticesToBounds,
} from "./src/geometry.js";
import {
  getFormat,
  parseZonesWkt,
  pointToWkt,
  pointsToKmlDocument,
  zoneDescriptorToEditableWkt,
  zoneDescriptorToGeoJson,
  zonesToKmlDocument,
} from "./src/formats.js";
import {
  CURRENT_CONFIG_VERSION,
  DEFAULT_CLUSTER_POINTS,
  DEFAULT_EDGE_THRESHOLD_METERS,
  MAX_NAME_LENGTH,
  clampEdgeThreshold,
} from "./src/constants.js";
import { createPointStatusEngine } from "./src/point-status-client.js";
import { reconcileKeyedList } from "./src/keyed-list.js";
import { MarkerClusterer } from "@googlemaps/markerclusterer";
import {
  $,
  $$,
  closeModal,
  copyText,
  openModal,
  refreshIcons,
  showToast,
} from "./src/ui.js";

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
  edgeThresholdMeters: DEFAULT_EDGE_THRESHOLD_METERS,
  clusterPoints: DEFAULT_CLUSTER_POINTS,
  markerClusterer: null,
  markerPoints: new Map(),
  polygonDraft: null,
  polygonVertices: [],
  circleDraft: null,
  circleCenter: null,
  rectangleDraft: null,
  rectangleCorner: null,
  resizeBox: null,
  refreshFrame: null,
  pendingRefresh: {
    shapeExport: false,
    shapesList: false,
    pointStatuses: false,
    pointPopup: false,
  },
  listeners: [],
  idCounter: 1,
  nameCounters: {
    polygon: 0,
    circle: 0,
    rectangle: 0,
    point: 0,
  },
};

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
    polygon: [
      "Haz clic para agregar vértices · doble clic o Enter para terminar",
      "Esc",
    ],
    circle: ["Haz clic en el centro y después en el borde", "Esc"],
    rectangle: ["Haz clic en una esquina y después en la esquina opuesta", "Esc"],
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
  if (state.rectangleDraft) {
    state.rectangleDraft.setMap(null);
  }
  state.polygonDraft = null;
  state.polygonVertices = [];
  state.circleDraft = null;
  state.circleCenter = null;
  state.rectangleDraft = null;
  state.rectangleCorner = null;
}

function attachMapInteractions() {
  state.listeners.push(
    state.map.addListener("click", (event) => {
      if (!event.latLng) return;
      if (state.mode === "polygon") {
        handlePolygonClick(event.latLng);
      } else if (state.mode === "circle") {
        handleCircleClick(event.latLng);
      } else if (state.mode === "rectangle") {
        handleRectangleClick(event.latLng);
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
      if (state.mode === "rectangle" && state.rectangleDraft && state.rectangleCorner) {
        state.rectangleDraft.setBounds(
          boundsFromCorners(state.rectangleCorner, latLngLiteral(event.latLng)),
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
    $("#drawInstructionText").textContent =
      "Mueve el cursor y haz clic para definir el radio";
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

function boundsFromCorners(a, b) {
  return {
    north: Math.max(a.lat, b.lat),
    south: Math.min(a.lat, b.lat),
    east: Math.max(a.lng, b.lng),
    west: Math.min(a.lng, b.lng),
  };
}

function createRectangleOverlay(bounds, { draft = false } = {}) {
  return new google.maps.Rectangle({
    map: state.map,
    bounds,
    clickable: !draft,
    strokeColor: "#7c3aed",
    strokeOpacity: 1,
    strokeWeight: 2,
    fillColor: "#c4b5fd",
    fillOpacity: draft ? 0.2 : 0.28,
    editable: false,
    draggable: false,
    zIndex: draft ? 50 : 20,
  });
}

function handleRectangleClick(latLng) {
  const point = latLngLiteral(latLng);
  if (!state.rectangleCorner) {
    state.rectangleCorner = point;
    state.rectangleDraft = createRectangleOverlay(boundsFromCorners(point, point), {
      draft: true,
    });
    $("#drawInstructionText").textContent =
      "Mueve el cursor y haz clic para definir la esquina opuesta";
    return;
  }

  const bounds = boundsFromCorners(state.rectangleCorner, point);
  state.rectangleDraft?.setMap(null);
  if (bounds.north === bounds.south || bounds.east === bounds.west) {
    showToast("Elige una esquina distinta a la primera", "triangle-alert");
    state.rectangleDraft = null;
    state.rectangleCorner = null;
    $("#drawInstructionText").textContent =
      "Haz clic en una esquina y después en la esquina opuesta";
    return;
  }

  const overlay = createRectangleOverlay(bounds);
  state.rectangleDraft = null;
  state.rectangleCorner = null;
  addShape("rectangle", overlay);
  setMode("select");
}

const SHAPE_DEFAULT_NAMES = {
  polygon: "Polígono",
  circle: "Círculo",
  rectangle: "Rectángulo",
};

function addShape(type, overlay, { render = true, select = true } = {}) {
  state.nameCounters[type] += 1;
  const count = state.nameCounters[type];
  const shape = {
    id: `shape-${state.idCounter++}`,
    type,
    name: `${SHAPE_DEFAULT_NAMES[type]} ${count}`,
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
        if (
          state.selectedShapeId === shape.id &&
          shape.type === "polygon" &&
          !state.resizeBox
        ) {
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
      shape.eventHandles.push(path.addListener(eventName, () => scheduleMapRefresh()));
    });
    shape.eventHandles.push(overlay.addListener("dragend", () => scheduleMapRefresh()));
  } else if (type === "circle") {
    ["center_changed", "radius_changed"].forEach((eventName) => {
      shape.eventHandles.push(
        overlay.addListener(eventName, () => scheduleMapRefresh()),
      );
    });
  } else {
    shape.eventHandles.push(
      overlay.addListener("bounds_changed", () => scheduleMapRefresh()),
    );
  }

  if (select) selectShape(shape.id);
  if (render) renderAll();
}

const SHAPE_SELECTION_OPACITY = {
  polygon: { selected: 0.34, unselected: 0.28 },
  circle: { selected: 0.31, unselected: 0.25 },
  rectangle: { selected: 0.31, unselected: 0.25 },
};

function selectShape(id) {
  hideResizeBox();
  state.selectedShapeId = id;
  state.shapes.forEach((shape) => {
    const selected = shape.id === id;
    const opacity = SHAPE_SELECTION_OPACITY[shape.type];
    shape.overlay.setEditable(selected);
    shape.overlay.setDraggable(selected);
    shape.overlay.setOptions({
      strokeWeight: selected ? 3 : 2,
      fillOpacity: selected ? opacity.selected : opacity.unselected,
      zIndex: selected ? 30 : 20,
    });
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
  overlay
    .getPath()
    .getArray()
    .forEach((latLng) => bounds.extend(latLng));
  return bounds;
}

function replacePolygonPath(overlay, coordinates) {
  const path = overlay.getPath();
  while (path.getLength() > coordinates.length) {
    path.removeAt(path.getLength() - 1);
  }
  coordinates.forEach((coordinate, index) => {
    // getPath() devuelve MVCArray<LatLng>. A diferencia de Polygon#setPath,
    // MVCArray#setAt no convierte LatLngLiteral; insertar el objeto plano hace
    // que el renderer descarte el path completo.
    const position = new google.maps.LatLng(coordinate);
    if (index < path.getLength()) {
      path.setAt(index, position);
    } else {
      path.push(position);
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
  const lat = key.includes("n")
    ? edges.north
    : key.includes("s")
      ? edges.south
      : midLat;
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
  // arrastrar una manija la ESCALA. Ambos casos transforman siempre la instantánea
  // original hacia los límites actuales para evitar acumulación de error.
  shape.overlay.setEditable(false);
  shape.overlay.setDraggable(false);
  const originalVertices = getPolygonCoordinates(shape.overlay);
  const originalBounds = polygonBoundsLiteral(originalVertices);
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
  const box = {
    rectangle,
    shapeId: shape.id,
    originalVertices,
    originalBounds,
    listeners: [],
    handles: [],
  };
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
  box.listeners.push(
    rectangle.addListener("bounds_changed", () => {
      const newBounds = rectangle.getBounds();
      if (!newBounds) return;
      const currentEdges = boundsEdges(newBounds);
      const scaledVertices = transformVerticesToBounds(
        box.originalVertices,
        box.originalBounds,
        currentEdges,
      );
      if (!scaledVertices) return;
      replacePolygonPath(shape.overlay, scaledVertices);
      box.handles.forEach(({ key, marker }) => {
        marker.position = resizeHandlePosition(currentEdges, key);
      });
      scheduleMapRefresh();
    }),
  );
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
  if (shape.type === "rectangle") {
    return "4 vértices";
  }
  return `Radio ${formatDistance(shape.overlay.getRadius())}`;
}

function createShapeListElement() {
  const element = document.createElement("article");
  element.innerHTML = `
    <span class="item-symbol"><i></i></span>
    <span class="item-copy">
      <strong></strong>
      <small></small>
    </span>
    <span class="item-actions">
      <button class="item-action rename" type="button" title="Cambiar nombre">
        <i data-lucide="pencil"></i>
      </button>
      <button class="item-action center" type="button" title="Centrar">
        <i data-lucide="focus"></i>
      </button>
      <button class="item-action delete" type="button" title="Eliminar">
        <i data-lucide="trash-2"></i>
      </button>
    </span>
  `;
  return element;
}

const SHAPE_LIST_ICONS = { polygon: "pentagon", circle: "circle", rectangle: "square" };

function updateShapeListElement(element, shape) {
  element.className = `list-item ${
    shape.id === state.selectedShapeId ? "selected" : ""
  }`;
  element.dataset.shapeId = shape.id;
  const symbol = element.querySelector(".item-symbol");
  symbol.className = `item-symbol ${shape.type}`;
  const icon = symbol.querySelector("i, svg");
  icon?.setAttribute("data-lucide", SHAPE_LIST_ICONS[shape.type]);
  element.querySelector(".item-copy strong").textContent = shape.name;
  element.querySelector(".item-copy small").textContent = shapeSummary(shape);

  const rename = element.querySelector(".item-action.rename");
  rename.dataset.renameShape = shape.id;
  rename.setAttribute("aria-label", `Cambiar nombre de ${shape.name}`);
  const center = element.querySelector(".item-action.center");
  center.dataset.centerShape = shape.id;
  center.setAttribute("aria-label", `Centrar ${shape.name}`);
  const remove = element.querySelector(".item-action.delete");
  remove.dataset.deleteShape = shape.id;
  remove.setAttribute("aria-label", `Eliminar ${shape.name}`);
}

function renderShapesList() {
  const list = $("#shapesList");
  $("#shapesEmpty").hidden = state.shapes.length > 0;
  const elements = reconcileKeyedList({
    container: list,
    items: state.shapes,
    getKey: (shape) => shape.id,
    createElement: createShapeListElement,
    updateElement: updateShapeListElement,
  });
  state.shapes.forEach((shape, index) => {
    shape.listElement = elements[index];
  });
  refreshIcons();
}

function focusShape(id) {
  const shape = state.shapes.find((item) => item.id === id);
  if (!shape || !state.map) return;
  selectShape(id);
  if (shape.type === "circle" || shape.type === "rectangle") {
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

function getRectangleCoordinates(overlay) {
  return rectangleVertices(boundsEdges(overlay.getBounds()));
}

function getShapeCoordinates(shape) {
  return shape.type === "polygon"
    ? getPolygonCoordinates(shape.overlay)
    : getRectangleCoordinates(shape.overlay);
}

function shapeDescriptor(shape) {
  if (shape.type === "circle") {
    return {
      type: "circle",
      name: shape.name,
      center: latLngLiteral(shape.overlay.getCenter()),
      radiusMeters: shape.overlay.getRadius(),
    };
  }
  if (shape.type === "rectangle") {
    return {
      type: "rectangle",
      name: shape.name,
      bounds: boundsEdges(shape.overlay.getBounds()),
    };
  }
  return {
    type: "polygon",
    name: shape.name,
    coordinates: getPolygonCoordinates(shape.overlay),
  };
}

function shapeToGeoJson(shape) {
  return JSON.stringify(zoneDescriptorToGeoJson(shapeDescriptor(shape)), null, 2);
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
  $("#selectedShapeType").textContent = SHAPE_DEFAULT_NAMES[shape.type];
  output.value =
    state.shapeFormat === "wkt" ? shapeToEditableWkt(shape) : shapeToGeoJson(shape);

  if (shape.type === "polygon" || shape.type === "rectangle") {
    const coordinates = getShapeCoordinates(shape);
    $("#shapeVertexCount").textContent = coordinates.length;
    $("#shapeMetricLabel").textContent = "Área aprox.";
    $("#shapeMetricValue").textContent = formatArea(
      polygonAreaSquareMeters(coordinates),
    );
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
  } else if (shape.type === "rectangle") {
    shape.overlay.setBounds(parsed.bounds);
  } else {
    shape.overlay.setCenter(parsed.center);
    shape.overlay.setRadius(parsed.radiusMeters);
  }
  scheduleMapRefresh();
  if (shape.type === "polygon" && state.selectedShapeId === shape.id)
    showResizeBox(shape);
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

function addPoint(position, { render = true } = {}) {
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
    refreshPointStatuses({ reopenPopup: state.openPointId === point.id });
    renderPoints();
    syncPointClustering();
  });
  point.clickHandler = () => openPointPopup(point.id);
  marker.addEventListener("gmp-click", point.clickHandler);
  state.points.push(point);
  state.markerPoints.set(marker, point);
  if (render) renderAll();
}

function shapeCenter(shape) {
  if (shape.type === "circle") {
    return latLngLiteral(shape.overlay.getCenter());
  }
  const coordinates = getShapeCoordinates(shape);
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
  const latitudes = [...new Set(coordinates.map(({ lat }) => lat))].sort(
    (a, b) => a - b,
  );
  let best = null;
  for (let index = 0; index < latitudes.length - 1; index += 1) {
    const lat = (latitudes[index] + latitudes[index + 1]) / 2;
    const intersections = [];
    for (let edgeIndex = 0; edgeIndex < coordinates.length; edgeIndex += 1) {
      const start = coordinates[edgeIndex];
      const end = coordinates[(edgeIndex + 1) % coordinates.length];
      if (start.lat > lat === end.lat > lat) continue;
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

function edgeDistanceAlongBearing(shape, center, bearing) {
  if (shape.type === "circle") {
    return shape.overlay.getRadius();
  }

  const vertices = getShapeCoordinates(shape);
  const project = (coordinate) => projectToLocalMeters(coordinate, center);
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
    if (rayDistance >= -1e-7 && segmentRatio >= -1e-7 && segmentRatio <= 1 + 1e-7) {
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
  const side =
    distance === 0 ? "en el borde" : inside ? "adentro del borde" : "afuera del borde";
  showToast(
    `Punto a ${formatDistance(distance)} ${side} (${bearing}°) de ${shape.name}`,
  );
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
  state.markerPoints.delete(point.marker);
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

function createPointListElement() {
  const element = document.createElement("article");
  element.innerHTML = `
    <span class="item-symbol point"><i data-lucide="map-pin"></i></span>
    <span class="item-copy">
      <strong></strong>
      <small class="point-coordinate-copy"></small>
      <small class="point-status-copy"><i></i><span></span></small>
    </span>
    <span class="item-actions">
      <button class="item-action rename" type="button" title="Cambiar nombre">
        <i data-lucide="pencil"></i>
      </button>
      <button class="item-action copy" type="button" title="Copiar">
        <i data-lucide="copy"></i>
      </button>
      <button class="item-action delete" type="button" title="Eliminar">
        <i data-lucide="trash-2"></i>
      </button>
    </span>
  `;
  return element;
}

function updatePointListElement(element, point) {
  const position = latLngLiteral(point.marker.position);
  element.className = `list-item point-status-${point.status}`;
  element.dataset.pointId = point.id;
  element.querySelector(".item-symbol.point").className =
    `item-symbol point ${point.status}`;
  element.querySelector(".item-copy strong").textContent = point.name;
  element.querySelector(".point-coordinate-copy").textContent =
    `${formatCoordinate(position.lat)}, ${formatCoordinate(position.lng)}`;
  const statusCopy = element.querySelector(".point-status-copy");
  statusCopy.querySelector("i").className = point.status;
  statusCopy.querySelector("span").textContent = pointStatusLabel(point);

  const rename = element.querySelector(".item-action.rename");
  rename.dataset.renamePoint = point.id;
  rename.setAttribute("aria-label", `Cambiar nombre de ${point.name}`);
  const copy = element.querySelector(".item-action.copy");
  copy.dataset.copyPoint = point.id;
  copy.setAttribute("aria-label", `Copiar ${point.name}`);
  const remove = element.querySelector(".item-action.delete");
  remove.dataset.deletePoint = point.id;
  remove.setAttribute("aria-label", `Eliminar ${point.name}`);
}

function renderPoints() {
  const list = $("#pointsList");
  $("#pointsEmpty").hidden = state.points.length > 0;
  $("#copyAllPointsButton").disabled = state.points.length === 0;
  $("#pointsExportCard").classList.toggle("is-disabled", state.points.length === 0);

  const elements = reconcileKeyedList({
    container: list,
    items: state.points,
    getKey: (point) => point.id,
    createElement: createPointListElement,
    updateElement: updatePointListElement,
  });
  state.points.forEach((point, index) => {
    point.listElement = elements[index];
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
      statusCopy.querySelector("i").className = point.status;
      statusCopy.querySelector("span").textContent = pointStatusLabel(point);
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
  const match = String(text)
    .trim()
    .match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  return { lat, lng };
}

function startInlinePointCoordinateEdit(point, coordinateNode) {
  if (
    !coordinateNode.isConnected ||
    coordinateNode.parentElement?.querySelector("input")
  )
    return;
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
  input.maxLength = MAX_NAME_LENGTH;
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
    kind === "shape" ? `Zona · ${SHAPE_DEFAULT_NAMES[entity.type]}` : "Punto del mapa";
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
  return zoneDescriptorToEditableWkt(shapeDescriptor(shape));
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
        punto: pointToWkt(position),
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
      features: state.shapes.map((shape) =>
        zoneDescriptorToGeoJson(shapeDescriptor(shape)),
      ),
    },
    null,
    2,
  );
}

function zonesAsKml() {
  return zonesToKmlDocument(state.shapes.map((shape) => shapeDescriptor(shape)));
}

function pointsAsKml() {
  return pointsToKmlDocument(
    state.points.map((point) => ({
      name: point.name,
      position: latLngLiteral(point.marker.position),
    })),
  );
}

const DATA_FORMAT_UI = {
  wkt: {
    hint: 'JSON con WKT: { "name": "Zona Norte", "zona": "POLYGON (...)" }',
    zonesHelp: "Objeto/arreglo JSON con zona, o WKT puro.",
    pointsHelp: "Objeto/arreglo JSON con punto, o POINT puro.",
    zonesPlaceholder:
      '[\n  {\n    "name": "Zona Norte",\n    "zona": "POLYGON ((-99.14 19.43, -99.13 19.44, -99.12 19.43, -99.14 19.43))"\n  }\n]',
    pointsPlaceholder:
      '[\n  {\n    "name": "Equipo 01",\n    "punto": "POINT (-99.133209 19.432608)"\n  }\n]',
  },
  geojson: {
    hint: "El nombre se lee desde properties.name de cada Feature.",
    zonesHelp: "FeatureCollection con Polygon o Circle.",
    pointsHelp: "FeatureCollection con geometrías Point.",
    zonesPlaceholder: '{\n  "type": "FeatureCollection",\n  "features": []\n}',
    pointsPlaceholder: '{\n  "type": "FeatureCollection",\n  "features": []\n}',
  },
  kml: {
    hint: "El nombre se lee desde el <name> de cada Placemark.",
    zonesHelp: "Documento KML con Placemark > Polygon.",
    pointsHelp: "Documento KML con Placemark > Point.",
    zonesPlaceholder:
      '<?xml version="1.0" encoding="UTF-8"?>\n<kml><Document>\n  <Placemark>\n    <name>Zona Norte</name>\n    <Polygon><outerBoundaryIs><LinearRing><coordinates>-99.14,19.43,0 -99.13,19.44,0 -99.12,19.43,0 -99.14,19.43,0</coordinates></LinearRing></outerBoundaryIs></Polygon>\n  </Placemark>\n</Document></kml>',
    pointsPlaceholder:
      '<?xml version="1.0" encoding="UTF-8"?>\n<kml><Document>\n  <Placemark>\n    <name>Equipo 01</name>\n    <Point><coordinates>-99.133209,19.432608,0</coordinates></Point>\n  </Placemark>\n</Document></kml>',
  },
};

const DATA_FORMAT_SERIALIZERS = {
  wkt: { zones: zonesAsWkt, points: pointsAsNamedWkt },
  geojson: { zones: zonesAsGeoJson, points: pointsAsGeoJson },
  kml: { zones: zonesAsKml, points: pointsAsKml },
};

function updateDataFormatUi() {
  $$("[data-data-format]").forEach((button) => {
    button.classList.toggle("active", button.dataset.dataFormat === state.dataFormat);
  });
  const ui = DATA_FORMAT_UI[state.dataFormat];
  $("#dataFormatHint").textContent = ui.hint;
  $("#zonesInputHelp").textContent = ui.zonesHelp;
  $("#pointsInputHelp").textContent = ui.pointsHelp;
  $("#zonesDataInput").placeholder = ui.zonesPlaceholder;
  $("#pointsDataInput").placeholder = ui.pointsPlaceholder;
}

function populateDataListsFromMap() {
  const serializer = DATA_FORMAT_SERIALIZERS[state.dataFormat];
  $("#zonesDataInput").value = serializer.zones();
  $("#pointsDataInput").value = serializer.points();
  $("#dataError").textContent = "";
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

function createOverlayForZoneDescriptor(descriptor) {
  if (descriptor.type === "polygon")
    return createPolygonOverlay(descriptor.coordinates);
  if (descriptor.type === "circle") {
    return createCircleOverlay(descriptor.center, descriptor.radiusMeters);
  }
  return createRectangleOverlay(descriptor.bounds);
}

function addZoneDescriptor(descriptor, { render = true } = {}) {
  const overlay = createOverlayForZoneDescriptor(descriptor);
  addShape(descriptor.type, overlay, { render, select: render });
  if (descriptor.name)
    state.shapes.at(-1).name = String(descriptor.name).slice(0, MAX_NAME_LENGTH);
}

function addPointDescriptor(descriptor, { render = true } = {}) {
  addPoint(descriptor.position, { render });
  if (descriptor.name) {
    const point = state.points.at(-1);
    point.name = String(descriptor.name).slice(0, MAX_NAME_LENGTH);
    point.autoNamed = false;
    point.marker.title = point.name;
  }
}

function resetMapData({ render = true } = {}) {
  hideResizeBox();
  state.shapes.forEach((shape) => {
    shape.eventHandles.forEach((listener) => listener?.remove?.());
    shape.overlay?.setMap?.(null);
  });
  state.points.forEach((point) => {
    point.dragHandler?.remove?.();
    point.marker?.removeEventListener?.("gmp-click", point.clickHandler);
    if (point.marker) point.marker.map = null;
  });
  state.pointInfoWindow?.close?.();
  state.openPointId = null;
  state.shapes = [];
  state.points = [];
  state.markerPoints.clear();
  state.selectedShapeId = null;
  state.nameCounters = { polygon: 0, circle: 0, rectangle: 0, point: 0 };
  cancelDraft();
  if (render) renderAll();
}

function loadDataLists() {
  if (!state.map) {
    $("#dataError").textContent = "Conecta Google Maps antes de cargar las listas.";
    return;
  }
  try {
    const format = getFormat(state.dataFormat);
    const zones = format.parseZonesText($("#zonesDataInput").value);
    const points = format.parsePointsText($("#pointsDataInput").value);
    if (!zones.length && !points.length) {
      throw new Error("Agrega al menos una zona o un punto.");
    }
    if ($("#replaceMapData").checked) resetMapData({ render: false });
    zones.forEach((zone) => addZoneDescriptor(zone, { render: false }));
    points.forEach((point) => addPointDescriptor(point, { render: false }));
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
    version: CURRENT_CONFIG_VERSION,
    exportedAt: new Date().toISOString(),
    settings: {
      edgeThresholdMeters: state.edgeThresholdMeters,
      clusterPoints: state.clusterPoints,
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
        punto: pointToWkt(position),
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
  const intervalSeconds = Math.max(
    1,
    Number($("#trajectoryIntervalInput").value) || 10,
  );
  const accuracyMeters = Math.max(0, Number($("#trajectoryAccuracyInput").value) || 0);
  const startTime = Date.now();
  return {
    path: state.points.map((point, index) => {
      const position = latLngLiteral(point.marker.position);
      return {
        ...(point.name ? { name: point.name } : {}),
        punto: pointToWkt(position),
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

async function loadMapConfiguration(config) {
  if (!state.map) {
    throw new Error("Conecta Google Maps antes de cargar una configuración.");
  }
  const { normalizeConfiguration } = await import("./src/configuration.js");
  const { configuration, zones, points } = normalizeConfiguration(config);
  resetMapData({ render: false });
  const threshold = Number(configuration.settings?.edgeThresholdMeters);
  if (Number.isFinite(threshold) && threshold > 0) {
    state.edgeThresholdMeters = clampEdgeThreshold(threshold);
    $("#edgeThresholdInput").value = state.edgeThresholdMeters;
  }
  setClusterPoints(Boolean(configuration.settings?.clusterPoints));
  zones.forEach((zone) => addZoneDescriptor(zone, { render: false }));
  points.forEach((point) => addPointDescriptor(point, { render: false }));
  renderAll();
  fitAll({ preferShapes: true });
  populateDataListsFromMap();
}

async function handleConfigurationFile(file) {
  if (!file) return;
  try {
    const config = JSON.parse(await file.text());
    await loadMapConfiguration(config);
    $("#dataError").textContent = "";
    closeModal($("#dataModal"));
    showToast("Configuración restaurada", "file-check");
  } catch (error) {
    $("#dataError").textContent =
      error instanceof SyntaxError
        ? "El archivo no contiene JSON válido."
        : error.message;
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

// --- Agrupar puntos en clusters (opcional, apagado por defecto) ----------

const CLUSTER_STATUS_SEVERITY = { outside: 3, edge: 2, inside: 1, unassigned: 0 };
const CLUSTER_STATUS_COLORS = {
  outside: "#e75545",
  edge: "#f1c232",
  inside: "#4a72ff",
  unassigned: "#ff795c",
};

function worstClusterStatus(markers) {
  let worst = "unassigned";
  markers.forEach((marker) => {
    const point = state.markerPoints.get(marker);
    if (
      point &&
      CLUSTER_STATUS_SEVERITY[point.status] > CLUSTER_STATUS_SEVERITY[worst]
    ) {
      worst = point.status;
    }
  });
  return worst;
}

const pointClusterRenderer = {
  render({ count, position, markers }) {
    const status = worstClusterStatus(markers);
    const content = document.createElement("div");
    content.className = `cluster-pin cluster-status-${status}`;
    content.style.setProperty("--cluster-color", CLUSTER_STATUS_COLORS[status]);
    content.textContent = String(count);
    return new state.AdvancedMarkerElement({
      position,
      content,
      zIndex: 1000 + count,
    });
  },
};

function syncPointClustering() {
  if (!state.map) return;
  if (state.clusterPoints) {
    const markers = state.points.map((point) => point.marker);
    if (!state.markerClusterer) {
      state.markerClusterer = new MarkerClusterer({
        map: state.map,
        markers,
        renderer: pointClusterRenderer,
      });
    } else {
      state.markerClusterer.clearMarkers(true);
      state.markerClusterer.addMarkers(markers);
    }
  } else if (state.markerClusterer) {
    state.markerClusterer.setMap(null);
    state.markerClusterer = null;
    state.points.forEach((point) => {
      point.marker.map = state.map;
    });
  }
}

function setClusterPoints(enabled) {
  state.clusterPoints = enabled;
  $$("[data-cluster-points-toggle]").forEach((input) => {
    input.checked = enabled;
  });
  syncPointClustering();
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
  syncPointClustering();
}

function openClearMapConfirmation() {
  if (!state.shapes.length && !state.points.length) {
    showToast("El mapa ya está vacío", "info");
    return;
  }

  const parts = [];
  if (state.shapes.length) {
    parts.push(
      `${state.shapes.length} ${state.shapes.length === 1 ? "zona" : "zonas"}`,
    );
  }
  if (state.points.length) {
    parts.push(
      `${state.points.length} ${state.points.length === 1 ? "punto" : "puntos"}`,
    );
  }
  $("#clearMapSummary").textContent = parts.join(" y ");
  openModal($("#clearMapModal"));
}

function clearAll() {
  closeModal($("#clearMapModal"));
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
    if (shape.type === "circle" || shape.type === "rectangle") {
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

function buildZoneEvaluation(shape) {
  if (shape.type === "circle") {
    return {
      type: "circle",
      center: latLngLiteral(shape.overlay.getCenter()),
      radiusMeters: shape.overlay.getRadius(),
    };
  }
  if (shape.type === "rectangle") {
    return {
      type: "rectangle",
      bounds: boundsEdges(shape.overlay.getBounds()),
    };
  }
  const vertices = getPolygonCoordinates(shape.overlay);
  return {
    type: "polygon",
    vertices,
    bounds: polygonBoundsLiteral(vertices),
  };
}

function applyPointStatusResults(statuses) {
  const statusesById = new Map(statuses.map((status) => [status.id, status]));
  state.points.forEach((point) => {
    const result = statusesById.get(point.id);
    if (!result) return;
    point.status = result.status;
    point.distanceToEdge = result.distance;
    point.edgeSide = result.edgeSide;
    const pin = point.marker.querySelector(".custom-pin");
    if (pin) {
      pin.classList.remove("status-inside", "status-edge", "status-outside");
      if (result.status !== "unassigned") {
        pin.classList.add(`status-${result.status}`);
      }
    }
  });
  // render() solo vuelve a dibujar si el algoritmo detecta que cambiaron las
  // posiciones/zoom; el estado de proximidad no es parte de ese cálculo, así
  // que para refrescar el color del cluster hay que forzar el redibujado de
  // los íconos ya agrupados directamente.
  if (typeof state.markerClusterer?.renderClusters === "function") {
    state.markerClusterer.renderClusters();
  }
}

const pointStatusEngine = createPointStatusEngine({
  onResult(statuses) {
    applyPointStatusResults(statuses);
    updatePointStatusElements();
    if (state.openPointId) openPointPopup(state.openPointId);
  },
});

function recalculatePointStatuses() {
  const points = state.points.map((point) => ({
    id: point.id,
    position: latLngLiteral(point.marker.position),
  }));
  const zones = state.shapes.map(buildZoneEvaluation);
  const statuses = pointStatusEngine.evaluate(points, zones, state.edgeThresholdMeters);
  if (!statuses) return false;
  applyPointStatusResults(statuses);
  return true;
}

function refreshPointStatuses({ reopenPopup = false } = {}) {
  const updatedSynchronously = recalculatePointStatuses();
  if (updatedSynchronously) {
    updatePointStatusElements();
    if (reopenPopup && state.openPointId) openPointPopup(state.openPointId);
  }
}

function pointStatusLabel(point) {
  if (point.status === "inside") return "Dentro de zona";
  if (point.status === "edge") {
    return `En orilla · ${formatDistance(point.distanceToEdge ?? 0)}`;
  }
  if (point.status === "outside") return "Fuera de zona";
  return "Sin zonas para evaluar";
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
    errorNode.textContent = `${error.message} Verifica la clave, las restricciones de dominio y que Maps JavaScript API esté habilitada.`;
    localStorage.removeItem("geocanvas-google-maps-key");
  } finally {
    button.disabled = false;
    button.querySelector("span").textContent = "Conectar mapa";
  }
}

function bindUi() {
  refreshIcons();

  $("#shapesList").addEventListener("click", (event) => {
    const action = event.target.closest("button");
    if (action?.dataset.renameShape) {
      openRenameModal("shape", action.dataset.renameShape);
      return;
    }
    if (action?.dataset.centerShape) {
      focusShape(action.dataset.centerShape);
      return;
    }
    if (action?.dataset.deleteShape) {
      deleteShape(action.dataset.deleteShape);
      return;
    }
    const item = event.target.closest("[data-shape-id]");
    if (item) selectShape(item.dataset.shapeId);
  });

  $("#pointsList").addEventListener("click", (event) => {
    const action = event.target.closest("button");
    if (action?.dataset.renamePoint) {
      openRenameModal("point", action.dataset.renamePoint);
      return;
    }
    if (action?.dataset.copyPoint) {
      const point = state.points.find((item) => item.id === action.dataset.copyPoint);
      if (!point) return;
      const position = latLngLiteral(point.marker.position);
      copyText(
        `${formatCoordinate(position.lat)}, ${formatCoordinate(position.lng)}`,
        `${point.name} copiado`,
      );
      return;
    }
    if (action?.dataset.deletePoint) {
      deletePoint(action.dataset.deletePoint);
      return;
    }
    const item = event.target.closest("[data-point-id]");
    if (!item) return;
    focusPoint(item.dataset.pointId);
    openPointPopup(item.dataset.pointId);
  });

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
  $("#closeClearMapModal").addEventListener("click", () =>
    closeModal($("#clearMapModal")),
  );
  $("#cancelClearMapButton").addEventListener("click", () =>
    closeModal($("#clearMapModal")),
  );
  $("#confirmClearMapButton").addEventListener("click", clearAll);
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
      $$(".segment-tab").forEach((item) =>
        item.classList.toggle("active", item === button),
      );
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
  $("#clearAllButton").addEventListener("click", openClearMapConfirmation);
  $("#fitButton").addEventListener("click", fitAll);
  $("#locateButton").addEventListener("click", locateUser);
  $("#downloadConfigButton").addEventListener("click", downloadMapConfiguration);
  $("#visualizeConfigButton").addEventListener("click", showConfigPreview);
  $("#closeConfigPreviewModal").addEventListener("click", () =>
    closeModal($("#configPreviewModal")),
  );
  $("#copyConfigPreviewButton").addEventListener("click", () =>
    copyText($("#configPreviewOutput").value, "Configuración copiada"),
  );
  $("#exportTrajectory").addEventListener("change", (event) => {
    $("#trajectoryOptions").hidden = !event.target.checked;
  });
  $("#edgeThresholdInput").addEventListener("input", (event) => {
    const value = Number(event.target.value);
    if (!Number.isFinite(value) || value <= 0) return;
    state.edgeThresholdMeters = clampEdgeThreshold(value);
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

  $$("[data-cluster-points-toggle]").forEach((input) => {
    input.checked = state.clusterPoints;
    input.addEventListener("change", (event) => setClusterPoints(event.target.checked));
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
  document.documentElement.dataset.appReady = "true";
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
