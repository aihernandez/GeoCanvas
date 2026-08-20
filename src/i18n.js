export const SUPPORTED_LOCALES = ["en", "es"];
const DEFAULT_LOCALE = "en";
const STORAGE_KEY = "geocanvas-locale";
const NUMBER_LOCALES = { en: "en-US", es: "es-MX" };

const DICTIONARIES = {
  en: {
    meta: {
      title: "GeoCanvas — Geometry Editor",
      description:
        "Draw polygons, circles and points on Google Maps and copy their coordinates as WKT or GeoJSON.",
    },
    common: {
      rename: "Rename",
      center: "Center",
      copy: "Copy",
      delete: "Delete",
      cancel: "Cancel",
      close: "Close",
      renameAria: "Rename {{name}}",
      centerAria: "Center {{name}}",
      copyAria: "Copy {{name}}",
      deleteAria: "Delete {{name}}",
      and: " and ",
      zone: "zone",
      zones: "zones",
      point: "point",
      points: "points",
    },
    topbar: {
      brandAria: "GeoCanvas home",
      tagline: "Shape studio",
      sessionStatusAria: "Session status",
      dataButton: "Data",
      helpButton: "Help",
    },
    canvas: {
      mapAria: "Map editor",
      placeholderEyebrow: "Canvas ready",
      placeholderTitle: "Connect your map",
      placeholderText: "Add a Google Maps key to start drawing and exporting shapes.",
      connectButton: "Connect Google Maps",
      toolbarAria: "Drawing tools",
      selectTooltip: "Select",
      selectAria: "Select and edit shapes",
      polygonTooltip: "Polygon",
      polygonAria: "Draw polygon",
      circleTooltip: "Circle",
      circleAria: "Draw circle",
      rectangleTooltip: "Rectangle",
      rectangleAria: "Draw rectangle",
      pointTooltip: "Point",
      pointAria: "Add points",
      myLocationAria: "Go to my location",
      myLocationTooltip: "My location",
      fitAria: "Fit to objects",
      fitTooltip: "View all",
      shapesSummary: "shapes",
      pointsSummary: "points",
      setRadiusInstruction: "Move the cursor and click to set the radius",
      setOppositeCornerInstruction:
        "Move the cursor and click to set the opposite corner",
      chooseDifferentCorner: "Choose a corner different from the first one",
    },
    mode: {
      select: "Select a shape to edit it",
      polygon: "Click to add vertices · double-click or Enter to finish",
      circle: "Click the center, then the edge",
      rectangle: "Click a corner, then the opposite corner",
      point: "Click the map to add points",
    },
    inspector: {
      heading: "Map data",
      deleteAllAria: "Delete all",
      clearMapTooltip: "Clear map",
      elementTypeAria: "Element type",
      shapesTab: "Shapes",
      pointsTab: "Points",
    },
    shapes: {
      drawnLayers: "Drawn layers",
      selectOneToInspect: "Select one to inspect it.",
      noShapesTitle: "No shapes yet",
      noShapesText: "Use the map tools to draw a polygon, circle or rectangle.",
      coordinatesEyebrow: "Coordinates",
      selectAShape: "Select a shape",
      exportFormatAria: "Shape export format",
      coordinatesAria: "Coordinates of the selected shape",
      coordinatesPlaceholder: "The selected shape will appear here…",
      copy: "Copy",
      applyChangesWkt: "Apply changes (WKT)",
      verticesLabel: "Vertices",
      approxArea: "Approx. area",
      radius: "Radius",
      minVertices: "Add at least 3 vertices",
      vertexCount: "{{count}} vertices",
      radiusSummary: "Radius {{value}}",
      formatCopied: "{{format}} copied",
      deleted: "Shape deleted",
      updated: "Shape updated",
      selectFirst: "Select a shape first",
      switchToWkt: "Switch to WKT format to apply",
      invalidWkt: "Invalid WKT",
      emptyOrInvalidWkt: "Empty or invalid WKT",
      wrongShapeType: "The WKT is a {{parsedType}}, not a {{shapeType}}",
    },
    distancePoint: {
      eyebrow: "Point at a distance from the edge",
      distanceLabel: "Distance (m)",
      bearingLabel: "Bearing (°)",
      towardInside: "Toward the inside of the edge (otherwise, outward)",
      addPoint: "Add point",
      selectZoneFirst: "Select a zone first",
      invalidDistance: "Invalid distance",
      maxInsideDistance: "The maximum inside distance on this bearing is {{edge}}",
      sideOnEdge: "on the edge",
      sideInside: "inside the edge",
      sideOutside: "outside the edge",
      newPointSummary: "Point {{distance}} {{side}} ({{bearing}}°) from {{shapeName}}",
    },
    pointsPanel: {
      listHeading: "Point list",
      dragDeleteText: "Points can be dragged and deleted.",
      copyList: "Copy list",
      addFirstTitle: "Add your first point",
      addFirstText: "Turn on the point tool and click anywhere on the map.",
      collectionEyebrow: "Collection",
      allPoints: "All points",
      exportFormatAria: "Points export format",
      listTab: "List",
      coordinatesAria: "List of point coordinates",
      coordinatesPlaceholder: "Your points will appear here…",
      copy: "Copy",
      defaultName: "Point {{index}}",
      deleted: "Point deleted",
      latLngLabel: "Latitude, longitude",
      coordinatesUpdated: "Coordinates updated",
      invalidCoordinates: "Invalid coordinates (use: lat, lng)",
      doubleClickRename: "Double-click to rename",
      doubleClickEditCoordinates: "Double-click to edit the coordinates",
      outerSide: "outer side",
      innerSide: "inner side",
      edgeDistanceSummary: "{{distance}} from the nearest edge · {{side}}",
      copyCoordinates: "Copy coordinates",
      copiedNamed: "Coordinates of {{name}} copied",
      deletePoint: "Delete point",
      newNameAria: "New point name",
      nameUpdated: "Point name updated",
      copiedToast: "{{name}} copied",
      listCopied: "Point list copied",
      copied: "Points copied",
    },
    footer: {
      proximityAlert: "Proximity alert",
      proximitySmall: "Maximum distance to the edge",
      proximityAria: "Proximity distance in meters",
      pointStatesAria: "Point states",
      insideLegend: "Inside",
      edgeLegend: "On edge",
      outsideLegend: "Outside",
      clusterToggleHtml:
        "Group points into <strong>clusters</strong> (recommended with many points)",
      trajectoryToggleHtml:
        "Include <strong>trajectory</strong> (points in order, with time and accuracy)",
      intervalLabel: "Interval (s)",
      accuracyLabel: "Accuracy (m)",
      preview: "Preview",
      downloadConfig: "Download configuration",
    },
    apiModal: {
      closeAria: "Close",
      eyebrow: "Configuration",
      title: "Connect Google Maps",
      descriptionHtml:
        "Enter a key with <strong>Maps JavaScript API</strong> enabled. The key is used only in your browser.",
      apiKeyLabel: "Google Maps API key",
      showHideAria: "Show or hide key",
      rememberStrong: "Remember on this browser",
      rememberSmall: "It will be saved in this device's local storage.",
      securityNoteHtml:
        "For security, restrict the key to the domains where you'll publish this page.",
      cancel: "Cancel",
      connectMap: "Connect map",
      connecting: "Connecting…",
      enterKey: "Enter a Google Maps key.",
      keyRejected: "Google Maps key rejected",
      keyRejectedDetails:
        "Google rejected the key. Check the key, domain restrictions, and that the Maps JavaScript API is enabled.",
      keyRejectedShort: "Google rejected the key.",
      keyRejectedSuffix:
        " Check the key, domain restrictions, and that the Maps JavaScript API is enabled.",
      loadFailed: "Couldn't load Google Maps.",
      timeout: "Google Maps took too long to respond.",
    },
    api: {
      connected: "Google Maps connected",
      notConnected: "Google Maps not connected",
      configureApi: "Configure API",
      changeApi: "Change API",
      connectFailed: "Couldn't connect Google Maps",
    },
    helpModal: {
      closeAria: "Close",
      eyebrow: "Quick guide",
      title: "Draw, inspect and copy",
      step1Strong: "Choose a tool",
      step1Text: "Polygon, circle, rectangle or point from the floating toolbar.",
      step2Strong: "Draw on the map",
      step2Text: "Finish polygons with double-click or Enter. Cancel with Escape.",
      step3Strong: "Copy the format you need",
      step3Text: "Switch between WKT, GeoJSON or a plain list of coordinates.",
      gotIt: "Got it",
    },
    dataModal: {
      closeAria: "Close",
      eyebrow: "Import and export",
      title: "Map data",
      description:
        "Load zones and points from lists, or restore a full JSON configuration.",
      listFormatStrong: "List format",
      listFormatAria: "List format",
      polygonsCirclesStrong: "Polygons and circles",
      pointsDevicesStrong: "Points or devices",
      replaceElementsStrong: "Replace current elements",
      replaceElementsSmall: "If turned off, the lists will be added to the map.",
      groupClustersStrong: "Group points into clusters",
      groupClustersSmall: "Recommended with many points; can be changed later.",
      takeFromMap: "Take from map",
      loadLists: "Load lists",
      orRestoreFile: "or restore a full file",
      dragJsonStrong: "Drag your JSON configuration here",
      dragJsonSmall:
        "You can also click to choose the file. Loading it replaces the current map.",
      connectFirst: "Connect Google Maps before loading the lists.",
      needAtLeastOne: "Add at least one zone or point.",
      loaded: "{{zones}} zones and {{points}} points loaded",
      listsUpdatedFromMap: "Lists updated from the map",
      isEmpty: "The map is already empty",
    },
    renameModal: {
      closeAria: "Close",
      mapElement: "Map element",
      title: "Update name",
      descriptionDefault: "Write a name that helps you identify this element.",
      nameLabel: "Name",
      elementNamePlaceholder: "Element name",
      latLngLabel: "Latitude, longitude",
      cancel: "Cancel",
      saveName: "Save name",
      zoneEyebrow: "Zone · {{type}}",
      mapPoint: "Map point",
      shapeDescription:
        "The name will update in the inspector and in the GeoJSON export.",
      pointDescription:
        "Update the point's name and/or coordinates (latitude, longitude).",
      nameEmpty: "The name cannot be empty.",
      invalidCoordinates: "Invalid coordinates (use: lat, lng).",
      updated: "Name updated",
    },
    clearMapModal: {
      closeAria: "Close",
      eyebrow: "Irreversible action",
      title: "Clear the whole map?",
      prefix: "",
      suffix: " will be deleted. This action cannot be undone.",
      cancel: "Cancel",
      clearMap: "Clear map",
      cleared: "Map cleared",
    },
    configPreview: {
      closeAria: "Close",
      eyebrow: "Configuration",
      title: "JSON preview",
      description: "Export and trajectory dates are regenerated when you download.",
      jsonAria: "Configuration JSON",
      copy: "Copy",
      downloaded: "Configuration downloaded",
      copied: "Configuration copied",
      connectFirst: "Connect Google Maps before loading a configuration.",
      restored: "Configuration restored",
      invalidJsonFile: "The file doesn't contain valid JSON.",
    },
    configuration: {
      invalidPolygon: "Invalid polygon {{index}} in the file.",
      invalidCircle: "Invalid circle {{index}} in the file.",
      invalidZoneType: "Invalid zone type at position {{index}}.",
      invalidPoint: "Invalid point {{index}} in the file.",
      notCompatible: "The file is not a compatible GeoCanvas configuration.",
      noVersion: "The configuration does not declare a valid version.",
      versionNotCompatible:
        "Version {{version}} is not compatible with this application.",
      noMigration: "No migration exists for version {{version}}.",
      invalidConfig: "Invalid configuration: {{details}}.",
    },
    dataFormat: {
      wkt: {
        hint: 'JSON with WKT: { "name": "North Zone", "zona": "POLYGON (...)" }',
        zonesHelp: "JSON object/array with zone, or plain WKT.",
        pointsHelp: "JSON object/array with point, or plain POINT.",
        zonesPlaceholder:
          '[\n  {\n    "name": "North Zone",\n    "zona": "POLYGON ((-99.14 19.43, -99.13 19.44, -99.12 19.43, -99.14 19.43))"\n  }\n]',
        pointsPlaceholder:
          '[\n  {\n    "name": "Unit 01",\n    "punto": "POINT (-99.133209 19.432608)"\n  }\n]',
      },
      geojson: {
        hint: "The name is read from properties.name of each Feature.",
        zonesHelp: "FeatureCollection with Polygon or Circle.",
        pointsHelp: "FeatureCollection with Point geometries.",
        zonesPlaceholder: '{\n  "type": "FeatureCollection",\n  "features": []\n}',
        pointsPlaceholder: '{\n  "type": "FeatureCollection",\n  "features": []\n}',
      },
      kml: {
        hint: "The name is read from the <name> of each Placemark.",
        zonesHelp: "KML document with Placemark > Polygon.",
        pointsHelp: "KML document with Placemark > Point.",
        zonesPlaceholder:
          '<?xml version="1.0" encoding="UTF-8"?>\n<kml><Document>\n  <Placemark>\n    <name>North Zone</name>\n    <Polygon><outerBoundaryIs><LinearRing><coordinates>-99.14,19.43,0 -99.13,19.44,0 -99.12,19.43,0 -99.14,19.43,0</coordinates></LinearRing></outerBoundaryIs></Polygon>\n  </Placemark>\n</Document></kml>',
        pointsPlaceholder:
          '<?xml version="1.0" encoding="UTF-8"?>\n<kml><Document>\n  <Placemark>\n    <name>Unit 01</name>\n    <Point><coordinates>-99.133209,19.432608,0</coordinates></Point>\n  </Placemark>\n</Document></kml>',
      },
    },
    shapeNames: {
      polygon: "Polygon",
      circle: "Circle",
      rectangle: "Rectangle",
    },
    pointStatus: {
      inside: "Inside zone",
      onEdge: "On edge · {{distance}}",
      outside: "Outside zone",
      noZones: "No zones to evaluate against",
    },
    locate: {
      unsupported: "Your browser doesn't offer geolocation",
      centered: "Map centered on your location",
      failed: "Couldn't get your location",
    },
    ui: {
      copiedToClipboard: "Copied to clipboard",
    },
    formats: {
      unknownFormat: "Unknown format: {{id}}.",
    },
    wkt: {
      invalidName: "Invalid name on line {{line}}.",
      zonesLabel: "WKT zones",
      pointsLabel: "WKT points",
      invalidJsonInstructions:
        "{{label}}: use valid JSON with double quotes, or paste the WKT geometry directly.",
      itemMustBeObject: "{{label}}: item {{index}} must be a JSON object.",
      itemMissingProperty:
        '{{label}}: item {{index}} is missing the "{{property}}" property.',
      nameMustBeText: '{{label}}: "name" must be text in item {{index}}.',
      invalidCoordinate: "Invalid coordinate on line {{line}}.",
      polygonNeedsVertices: "The polygon on line {{line}} needs 3 vertices.",
      invalidCircle: "Invalid circle on line {{line}}.",
      invalidRectangle: "Invalid rectangle on line {{line}}.",
      unrecognizedGeometry: "Unrecognized zone geometry on line {{line}}.",
      invalidPoint: "Invalid POINT on line {{line}}.",
    },
    geojson: {
      circleNote: "Circle approximated with {{segments}} segments",
      invalidJsonContent: "{{label}}: the GeoJSON content is not valid JSON.",
      useFeatureOrCollection: "{{label}}: use a Feature or FeatureCollection.",
      zonesLabel: "Zones",
      pointsLabel: "Points",
      invalidCircle: "GeoJSON circle {{index}} has no valid center or radius.",
      invalidRectangleBounds: "GeoJSON rectangle {{index}} has no valid bounds.",
      invalidZoneGeometry:
        "GeoJSON zone {{index}} is not a Polygon, Circle, or Rectangle.",
      polygonNoCoordinates: "GeoJSON polygon {{index}} has no coordinates.",
      invalidCoordinate: "Invalid coordinate in GeoJSON zone {{index}}.",
      polygonNeedsVertices: "GeoJSON polygon {{index}} needs 3 vertices.",
      pointNotPoint: "GeoJSON point {{index}} is not a Point.",
      pointInvalidCoordinates: "GeoJSON point {{index}} has no valid coordinates.",
    },
    kml: {
      invalidCoordinate: 'Invalid KML coordinate in {{label}}: "{{tuple}}".',
      circleDescription: "Circle approximated with {{segments}} segments",
      invalidCircle: "Invalid KML circle in {{label}}.",
      invalidRectangle: "Invalid KML rectangle in {{label}}.",
      noPolygonGeometry: "{{label}} has no Polygon geometry.",
      polygonNoCoordinates: "The Polygon in {{label}} has no coordinates.",
      polygonNeedsVertices: "The polygon in {{label}} needs 3 vertices.",
      noPointGeometry: "{{label}} has no Point geometry.",
      pointNoCoordinates: "The Point in {{label}} has no coordinates.",
    },
  },
  es: {
    meta: {
      title: "GeoCanvas — Editor de geometrías",
      description:
        "Dibuja polígonos, círculos y puntos en Google Maps y copia sus coordenadas como WKT o GeoJSON.",
    },
    common: {
      rename: "Cambiar nombre",
      center: "Centrar",
      copy: "Copiar",
      delete: "Eliminar",
      cancel: "Cancelar",
      close: "Cerrar",
      renameAria: "Cambiar nombre de {{name}}",
      centerAria: "Centrar {{name}}",
      copyAria: "Copiar {{name}}",
      deleteAria: "Eliminar {{name}}",
      and: " y ",
      zone: "zona",
      zones: "zonas",
      point: "punto",
      points: "puntos",
    },
    topbar: {
      brandAria: "GeoCanvas inicio",
      tagline: "Estudio de geometrías",
      sessionStatusAria: "Estado de la sesión",
      dataButton: "Datos",
      helpButton: "Ayuda",
    },
    canvas: {
      mapAria: "Editor de mapa",
      placeholderEyebrow: "Lienzo listo",
      placeholderTitle: "Conecta tu mapa",
      placeholderText:
        "Agrega una clave de Google Maps para empezar a dibujar y exportar geometrías.",
      connectButton: "Conectar Google Maps",
      toolbarAria: "Herramientas de dibujo",
      selectTooltip: "Seleccionar",
      selectAria: "Seleccionar y editar geometrías",
      polygonTooltip: "Polígono",
      polygonAria: "Dibujar polígono",
      circleTooltip: "Círculo",
      circleAria: "Dibujar círculo",
      rectangleTooltip: "Rectángulo",
      rectangleAria: "Dibujar rectángulo",
      pointTooltip: "Punto",
      pointAria: "Agregar puntos",
      myLocationAria: "Ir a mi ubicación",
      myLocationTooltip: "Mi ubicación",
      fitAria: "Ajustar a objetos",
      fitTooltip: "Ver todo",
      shapesSummary: "geometrías",
      pointsSummary: "puntos",
      setRadiusInstruction: "Mueve el cursor y haz clic para definir el radio",
      setOppositeCornerInstruction:
        "Mueve el cursor y haz clic para definir la esquina opuesta",
      chooseDifferentCorner: "Elige una esquina distinta a la primera",
    },
    mode: {
      select: "Selecciona una geometría para editarla",
      polygon: "Haz clic para agregar vértices · doble clic o Enter para terminar",
      circle: "Haz clic en el centro y después en el borde",
      rectangle: "Haz clic en una esquina y después en la esquina opuesta",
      point: "Haz clic en el mapa para agregar puntos",
    },
    inspector: {
      heading: "Datos del mapa",
      deleteAllAria: "Eliminar todo",
      clearMapTooltip: "Limpiar mapa",
      elementTypeAria: "Tipo de elemento",
      shapesTab: "Geometrías",
      pointsTab: "Puntos",
    },
    shapes: {
      drawnLayers: "Capas dibujadas",
      selectOneToInspect: "Selecciona una para inspeccionarla.",
      noShapesTitle: "Aún no hay geometrías",
      noShapesText: "Usa las herramientas del mapa para dibujar un polígono o círculo.",
      coordinatesEyebrow: "Coordenadas",
      selectAShape: "Selecciona una geometría",
      exportFormatAria: "Formato de exportación de geometría",
      coordinatesAria: "Coordenadas de la geometría seleccionada",
      coordinatesPlaceholder: "La geometría seleccionada aparecerá aquí…",
      copy: "Copiar",
      applyChangesWkt: "Aplicar cambios (WKT)",
      verticesLabel: "Vértices",
      approxArea: "Área aprox.",
      radius: "Radio",
      minVertices: "Agrega al menos 3 vértices",
      vertexCount: "{{count}} vértices",
      radiusSummary: "Radio {{value}}",
      formatCopied: "{{format}} copiado",
      deleted: "Geometría eliminada",
      updated: "Geometría actualizada",
      selectFirst: "Selecciona una geometría primero",
      switchToWkt: "Cambia al formato WKT para aplicar",
      invalidWkt: "WKT inválido",
      emptyOrInvalidWkt: "WKT vacío o inválido",
      wrongShapeType: "El WKT es un {{parsedType}}, no un {{shapeType}}",
    },
    distancePoint: {
      eyebrow: "Punto a distancia del borde",
      distanceLabel: "Distancia (m)",
      bearingLabel: "Rumbo (°)",
      towardInside: "Hacia adentro del borde (si no, hacia afuera)",
      addPoint: "Agregar punto",
      selectZoneFirst: "Selecciona una zona primero",
      invalidDistance: "Distancia inválida",
      maxInsideDistance: "La distancia interior máxima en este rumbo es {{edge}}",
      sideOnEdge: "en el borde",
      sideInside: "adentro del borde",
      sideOutside: "afuera del borde",
      newPointSummary: "Punto a {{distance}} {{side}} ({{bearing}}°) de {{shapeName}}",
    },
    pointsPanel: {
      listHeading: "Lista de puntos",
      dragDeleteText: "Los puntos se pueden arrastrar y eliminar.",
      copyList: "Copiar lista",
      addFirstTitle: "Agrega tu primer punto",
      addFirstText:
        "Activa la herramienta de punto y haz clic en cualquier lugar del mapa.",
      collectionEyebrow: "Colección",
      allPoints: "Todos los puntos",
      exportFormatAria: "Formato de exportación de puntos",
      listTab: "Lista",
      coordinatesAria: "Lista de coordenadas de puntos",
      coordinatesPlaceholder: "Tus puntos aparecerán aquí…",
      copy: "Copiar",
      defaultName: "Punto {{index}}",
      deleted: "Punto eliminado",
      latLngLabel: "Latitud, longitud",
      coordinatesUpdated: "Coordenadas actualizadas",
      invalidCoordinates: "Coordenadas inválidas (usa: lat, lng)",
      doubleClickRename: "Doble clic para cambiar el nombre",
      doubleClickEditCoordinates: "Doble clic para editar las coordenadas",
      outerSide: "lado exterior",
      innerSide: "lado interior",
      edgeDistanceSummary: "{{distance}} de la orilla más cercana · {{side}}",
      copyCoordinates: "Copiar coordenadas",
      copiedNamed: "Coordenadas de {{name}} copiadas",
      deletePoint: "Eliminar punto",
      newNameAria: "Nuevo nombre del punto",
      nameUpdated: "Nombre del punto actualizado",
      copiedToast: "{{name}} copiado",
      listCopied: "Lista de puntos copiada",
      copied: "Puntos copiados",
    },
    footer: {
      proximityAlert: "Alerta de proximidad",
      proximitySmall: "Distancia máxima a la orilla",
      proximityAria: "Distancia de proximidad en metros",
      pointStatesAria: "Estados de los puntos",
      insideLegend: "Dentro",
      edgeLegend: "En orilla",
      outsideLegend: "Fuera",
      clusterToggleHtml:
        "Agrupar puntos en <strong>clusters</strong> (recomendado con muchos puntos)",
      trajectoryToggleHtml:
        "Incluir <strong>trayectoria</strong> (puntos en orden, con tiempo y precisión)",
      intervalLabel: "Intervalo (s)",
      accuracyLabel: "Precisión (m)",
      preview: "Visualizar",
      downloadConfig: "Descargar configuración",
    },
    apiModal: {
      closeAria: "Cerrar",
      eyebrow: "Configuración",
      title: "Conecta Google Maps",
      descriptionHtml:
        "Ingresa una clave con <strong>Maps JavaScript API</strong> habilitada. La clave se usa únicamente en tu navegador.",
      apiKeyLabel: "Clave de Google Maps API",
      showHideAria: "Mostrar u ocultar clave",
      rememberStrong: "Recordar en este navegador",
      rememberSmall: "Se guardará en el almacenamiento local de este dispositivo.",
      securityNoteHtml:
        "Por seguridad, restringe la clave a los dominios donde publicarás esta página.",
      cancel: "Cancelar",
      connectMap: "Conectar mapa",
      connecting: "Conectando…",
      enterKey: "Ingresa una clave de Google Maps.",
      keyRejected: "Clave de Google Maps rechazada",
      keyRejectedDetails:
        "Google rechazó la clave. Verifica la clave, las restricciones de dominio y que Maps JavaScript API esté habilitada.",
      keyRejectedShort: "Google rechazó la clave.",
      keyRejectedSuffix:
        " Verifica la clave, las restricciones de dominio y que Maps JavaScript API esté habilitada.",
      loadFailed: "No se pudo descargar Google Maps.",
      timeout: "Google Maps tardó demasiado en responder.",
    },
    api: {
      connected: "Google Maps conectado",
      notConnected: "Google Maps no conectado",
      configureApi: "Configurar API",
      changeApi: "Cambiar API",
      connectFailed: "No se pudo conectar Google Maps",
    },
    helpModal: {
      closeAria: "Cerrar",
      eyebrow: "Guía rápida",
      title: "Dibuja, inspecciona y copia",
      step1Strong: "Elige una herramienta",
      step1Text: "Polígono, círculo, rectángulo o punto desde la barra flotante.",
      step2Strong: "Dibuja sobre el mapa",
      step2Text: "Finaliza polígonos con doble clic o Enter. Cierra con Escape.",
      step3Strong: "Copia el formato que necesitas",
      step3Text: "Alterna entre WKT, GeoJSON o una lista simple de coordenadas.",
      gotIt: "Entendido",
    },
    dataModal: {
      closeAria: "Cerrar",
      eyebrow: "Importar y exportar",
      title: "Datos del mapa",
      description:
        "Carga zonas y puntos mediante listas o restaura una configuración JSON.",
      listFormatStrong: "Formato de las listas",
      listFormatAria: "Formato de las listas",
      polygonsCirclesStrong: "Polígonos y círculos",
      pointsDevicesStrong: "Puntos o dispositivos",
      replaceElementsStrong: "Reemplazar elementos actuales",
      replaceElementsSmall: "Si se desactiva, las listas se agregarán al mapa.",
      groupClustersStrong: "Agrupar puntos en clusters",
      groupClustersSmall: "Recomendado con muchos puntos; se puede cambiar después.",
      takeFromMap: "Tomar del mapa",
      loadLists: "Cargar listas",
      orRestoreFile: "o restaura un archivo completo",
      dragJsonStrong: "Arrastra aquí tu configuración JSON",
      dragJsonSmall:
        "También puedes hacer clic para seleccionar el archivo. La carga reemplaza el mapa actual.",
      connectFirst: "Conecta Google Maps antes de cargar las listas.",
      needAtLeastOne: "Agrega al menos una zona o un punto.",
      loaded: "{{zones}} zonas y {{points}} puntos cargados",
      listsUpdatedFromMap: "Listas actualizadas desde el mapa",
      isEmpty: "El mapa ya está vacío",
    },
    renameModal: {
      closeAria: "Cerrar",
      mapElement: "Elemento del mapa",
      title: "Actualizar nombre",
      descriptionDefault: "Escribe un nombre que te ayude a identificar este elemento.",
      nameLabel: "Nombre",
      elementNamePlaceholder: "Nombre del elemento",
      latLngLabel: "Latitud, longitud",
      cancel: "Cancelar",
      saveName: "Guardar nombre",
      zoneEyebrow: "Zona · {{type}}",
      mapPoint: "Punto del mapa",
      shapeDescription:
        "El nombre se actualizará en el inspector y en la exportación GeoJSON.",
      pointDescription:
        "Actualiza el nombre y/o las coordenadas (latitud, longitud) del punto.",
      nameEmpty: "El nombre no puede estar vacío.",
      invalidCoordinates: "Coordenadas inválidas (usa: lat, lng).",
      updated: "Nombre actualizado",
    },
    clearMapModal: {
      closeAria: "Cerrar",
      eyebrow: "Acción irreversible",
      title: "¿Limpiar todo el mapa?",
      prefix: "Se eliminarán ",
      suffix: ". Esta acción no se puede deshacer.",
      cancel: "Cancelar",
      clearMap: "Limpiar mapa",
      cleared: "Mapa limpio",
    },
    configPreview: {
      closeAria: "Cerrar",
      eyebrow: "Configuración",
      title: "Vista previa del JSON",
      description:
        "Las fechas de exportación y trayectoria se generan nuevamente al descargar.",
      jsonAria: "JSON de la configuración",
      copy: "Copiar",
      downloaded: "Configuración descargada",
      copied: "Configuración copiada",
      connectFirst: "Conecta Google Maps antes de cargar una configuración.",
      restored: "Configuración restaurada",
      invalidJsonFile: "El archivo no contiene JSON válido.",
    },
    configuration: {
      invalidPolygon: "Polígono {{index}} inválido en el archivo.",
      invalidCircle: "Círculo {{index}} inválido en el archivo.",
      invalidZoneType: "Tipo de zona no válido en la posición {{index}}.",
      invalidPoint: "Punto {{index}} inválido en el archivo.",
      notCompatible: "El archivo no es una configuración GeoCanvas compatible.",
      noVersion: "La configuración no declara una versión válida.",
      versionNotCompatible:
        "La versión {{version}} no es compatible con esta aplicación.",
      noMigration: "No existe una migración para la versión {{version}}.",
      invalidConfig: "Configuración inválida: {{details}}.",
    },
    dataFormat: {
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
    },
    shapeNames: {
      polygon: "Polígono",
      circle: "Círculo",
      rectangle: "Rectángulo",
    },
    pointStatus: {
      inside: "Dentro de zona",
      onEdge: "En orilla · {{distance}}",
      outside: "Fuera de zona",
      noZones: "Sin zonas para evaluar",
    },
    locate: {
      unsupported: "Tu navegador no ofrece geolocalización",
      centered: "Mapa centrado en tu ubicación",
      failed: "No fue posible obtener tu ubicación",
    },
    ui: {
      copiedToClipboard: "Copiado al portapapeles",
    },
    formats: {
      unknownFormat: "Formato desconocido: {{id}}.",
    },
    wkt: {
      invalidName: "Nombre inválido en la línea {{line}}.",
      zonesLabel: "Zonas WKT",
      pointsLabel: "Puntos WKT",
      invalidJsonInstructions:
        "{{label}}: usa JSON válido con comillas dobles o pega directamente la geometría WKT.",
      itemMustBeObject: "{{label}}: el elemento {{index}} debe ser un objeto JSON.",
      itemMissingProperty:
        '{{label}}: falta la propiedad "{{property}}" en el elemento {{index}}.',
      nameMustBeText: '{{label}}: "name" debe ser texto en el elemento {{index}}.',
      invalidCoordinate: "Coordenada inválida en la línea {{line}}.",
      polygonNeedsVertices: "El polígono de la línea {{line}} necesita 3 vértices.",
      invalidCircle: "Círculo inválido en la línea {{line}}.",
      invalidRectangle: "Rectángulo inválido en la línea {{line}}.",
      unrecognizedGeometry: "Geometría de zona no reconocida en la línea {{line}}.",
      invalidPoint: "POINT inválido en la línea {{line}}.",
    },
    geojson: {
      circleNote: "Círculo aproximado con {{segments}} segmentos",
      invalidJsonContent: "{{label}}: el contenido GeoJSON no es JSON válido.",
      useFeatureOrCollection: "{{label}}: usa un Feature o FeatureCollection.",
      zonesLabel: "Zonas",
      pointsLabel: "Puntos",
      invalidCircle: "Círculo GeoJSON {{index}} sin centro o radio válido.",
      invalidRectangleBounds: "Rectángulo GeoJSON {{index}} sin bounds válidos.",
      invalidZoneGeometry:
        "La zona GeoJSON {{index}} no es Polygon, Circle ni Rectangle.",
      polygonNoCoordinates: "El polígono GeoJSON {{index}} no tiene coordenadas.",
      invalidCoordinate: "Coordenada inválida en la zona GeoJSON {{index}}.",
      polygonNeedsVertices: "El polígono GeoJSON {{index}} necesita 3 vértices.",
      pointNotPoint: "El punto GeoJSON {{index}} no es Point.",
      pointInvalidCoordinates:
        "El punto GeoJSON {{index}} no tiene coordenadas válidas.",
    },
    kml: {
      invalidCoordinate: 'Coordenada KML inválida en {{label}}: "{{tuple}}".',
      circleDescription: "Círculo aproximado con {{segments}} segmentos",
      invalidCircle: "Círculo KML inválido en {{label}}.",
      invalidRectangle: "Rectángulo KML inválido en {{label}}.",
      noPolygonGeometry: "{{label}} no tiene una geometría Polygon.",
      polygonNoCoordinates: "El Polygon de {{label}} no tiene coordinates.",
      polygonNeedsVertices: "El polígono de {{label}} necesita 3 vértices.",
      noPointGeometry: "{{label}} no tiene una geometría Point.",
      pointNoCoordinates: "El Point de {{label}} no tiene coordinates.",
    },
  },
};

function readStoredLocale() {
  try {
    const stored =
      typeof localStorage !== "undefined" ? localStorage.getItem(STORAGE_KEY) : null;
    return SUPPORTED_LOCALES.includes(stored) ? stored : null;
  } catch {
    return null;
  }
}

let currentLocale = readStoredLocale() ?? DEFAULT_LOCALE;
const listeners = new Set();

function lookup(locale, key) {
  return key
    .split(".")
    .reduce(
      (node, part) => (node && typeof node === "object" ? node[part] : undefined),
      DICTIONARIES[locale],
    );
}

function interpolate(template, vars) {
  if (!vars) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (match, name) =>
    Object.hasOwn(vars, name) ? String(vars[name]) : match,
  );
}

export function getLocale() {
  return currentLocale;
}

export function setLocale(locale) {
  if (!SUPPORTED_LOCALES.includes(locale) || locale === currentLocale) return;
  currentLocale = locale;
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    // Storage may be unavailable (private browsing, disabled cookies); locale still works in-memory.
  }
  if (typeof document !== "undefined") {
    document.documentElement.lang = locale;
  }
  listeners.forEach((listener) => listener(locale));
}

export function onLocaleChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function t(key, vars) {
  const value = lookup(currentLocale, key) ?? lookup(DEFAULT_LOCALE, key);
  if (typeof value !== "string") return key;
  return interpolate(value, vars);
}

export function getNumberLocale() {
  return NUMBER_LOCALES[currentLocale] ?? NUMBER_LOCALES[DEFAULT_LOCALE];
}

const TEXT_ATTRIBUTES = [
  "aria-label",
  "placeholder",
  "title",
  "data-tooltip",
  "content",
];

export function applyTranslations(root = document) {
  root.querySelectorAll("[data-i18n]").forEach((element) => {
    element.textContent = t(element.getAttribute("data-i18n"));
  });
  root.querySelectorAll("[data-i18n-html]").forEach((element) => {
    element.innerHTML = t(element.getAttribute("data-i18n-html"));
  });
  for (const attribute of TEXT_ATTRIBUTES) {
    root.querySelectorAll(`[data-i18n-${attribute}]`).forEach((element) => {
      element.setAttribute(
        attribute,
        t(element.getAttribute(`data-i18n-${attribute}`)),
      );
    });
  }
}
