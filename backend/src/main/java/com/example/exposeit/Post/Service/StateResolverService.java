package com.example.exposeit.Post.Service;

import com.example.exposeit.Post.Entity.IndianState;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PostConstruct;
import org.locationtech.jts.geom.Coordinate;
import org.locationtech.jts.geom.Geometry;
import org.locationtech.jts.geom.GeometryFactory;
import org.locationtech.jts.geom.LinearRing;
import org.locationtech.jts.geom.Point;
import org.locationtech.jts.geom.Polygon;
import org.locationtech.jts.geom.prep.PreparedGeometry;
import org.locationtech.jts.geom.prep.PreparedGeometryFactory;
import org.locationtech.jts.index.strtree.STRtree;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Service
public class StateResolverService {

    private static final Logger log = LoggerFactory.getLogger(StateResolverService.class);
    private static final String GEOJSON_RESOURCE_PATH = "geo/india-states.geojson";
    private static final double MAX_NEARBY_DEGREES = 0.25;

    public record StateFeature(
            IndianState state,
            Geometry geometry,
            PreparedGeometry preparedGeometry
    ) {}

    private final GeometryFactory geometryFactory = new GeometryFactory();
    private final List<StateFeature> stateFeatures = new ArrayList<>();
    private final STRtree strTree = new STRtree();

    @PostConstruct
    public void init() {
        log.info("Initializing StateResolverService with resource: {}", GEOJSON_RESOURCE_PATH);
        try {
            ClassPathResource resource = new ClassPathResource(GEOJSON_RESOURCE_PATH);
            if (!resource.exists()) {
                throw new IllegalStateException("India states GeoJSON resource not found: " + GEOJSON_RESOURCE_PATH);
            }

            ObjectMapper mapper = new ObjectMapper();
            JsonNode root;
            try (InputStream is = resource.getInputStream()) {
                root = mapper.readTree(is);
            }

            JsonNode featuresNode = root.path("features");
            if (!featuresNode.isArray()) {
                throw new IllegalStateException("Invalid GeoJSON: 'features' is not an array");
            }

            if (featuresNode.size() != 36) {
                throw new IllegalStateException("Expected exactly 36 state features, but found " + featuresNode.size());
            }

            for (JsonNode featureNode : featuresNode) {
                String code = featureNode.path("properties").path("code").asText();
                if (code == null || code.isBlank()) {
                    throw new IllegalStateException("Missing 'code' property in feature: " + featureNode);
                }

                IndianState state = IndianState.fromCode(code);
                Geometry geom = parseGeometry(featureNode.path("geometry"), geometryFactory);
                PreparedGeometry prepGeom = PreparedGeometryFactory.prepare(geom);

                StateFeature feature = new StateFeature(state, geom, prepGeom);
                stateFeatures.add(feature);
                strTree.insert(geom.getEnvelopeInternal(), feature);
            }

            strTree.build();
            log.info("Successfully loaded and indexed {} Indian state features in STRtree.", stateFeatures.size());
        } catch (Exception e) {
            log.error("Failed to initialize StateResolverService: {}", e.getMessage(), e);
            throw (e instanceof IllegalStateException ? (IllegalStateException) e : new IllegalStateException(e));
        }
    }

    public Optional<IndianState> resolve(double lat, double lon) {
        Point point = geometryFactory.createPoint(new Coordinate(lon, lat));
        org.locationtech.jts.geom.Envelope pointEnvelope = new org.locationtech.jts.geom.Envelope(new Coordinate(lon, lat));

        @SuppressWarnings("unchecked")
        List<StateFeature> candidates = strTree.query(pointEnvelope);
        for (StateFeature candidate : candidates) {
            if (candidate.preparedGeometry().covers(point)) {
                return Optional.of(candidate.state());
            }
        }

        // If no polygon contains or covers the point, find the nearest state within 0.25 degrees
        org.locationtech.jts.geom.Envelope searchEnvelope = new org.locationtech.jts.geom.Envelope(
                lon - MAX_NEARBY_DEGREES,
                lon + MAX_NEARBY_DEGREES,
                lat - MAX_NEARBY_DEGREES,
                lat + MAX_NEARBY_DEGREES
        );

        @SuppressWarnings("unchecked")
        List<StateFeature> nearbyCandidates = strTree.query(searchEnvelope);
        StateFeature nearest = null;
        double minDistance = Double.MAX_VALUE;

        for (StateFeature candidate : nearbyCandidates) {
            double distance = candidate.geometry().distance(point);
            if (distance <= MAX_NEARBY_DEGREES && distance < minDistance) {
                minDistance = distance;
                nearest = candidate;
            }
        }

        if (nearest != null) {
            return Optional.of(nearest.state());
        }

        return Optional.empty();
    }

    public List<StateFeature> getStateFeatures() {
        return List.copyOf(stateFeatures);
    }

    private Geometry parseGeometry(JsonNode geomNode, GeometryFactory gf) {
        String type = geomNode.path("type").asText();
        JsonNode coords = geomNode.path("coordinates");

        if ("Polygon".equalsIgnoreCase(type)) {
            return parsePolygon(coords, gf);
        } else if ("MultiPolygon".equalsIgnoreCase(type)) {
            int numPolys = coords.size();
            Polygon[] polygons = new Polygon[numPolys];
            for (int i = 0; i < numPolys; i++) {
                polygons[i] = parsePolygon(coords.get(i), gf);
            }
            return gf.createMultiPolygon(polygons);
        } else {
            throw new IllegalArgumentException("Unsupported GeoJSON geometry type: " + type);
        }
    }

    private Polygon parsePolygon(JsonNode ringsNode, GeometryFactory gf) {
        if (!ringsNode.isArray() || ringsNode.isEmpty()) {
            throw new IllegalArgumentException("Polygon coordinates must be a non-empty array of rings");
        }
        LinearRing shell = parseLinearRing(ringsNode.get(0), gf);
        int numHoles = ringsNode.size() - 1;
        LinearRing[] holes = new LinearRing[numHoles];
        for (int i = 0; i < numHoles; i++) {
            holes[i] = parseLinearRing(ringsNode.get(i + 1), gf);
        }
        return gf.createPolygon(shell, holes);
    }

    private LinearRing parseLinearRing(JsonNode ringNode, GeometryFactory gf) {
        int numPoints = ringNode.size();
        Coordinate[] coordinates = new Coordinate[numPoints];
        for (int i = 0; i < numPoints; i++) {
            JsonNode pt = ringNode.get(i);
            double lon = pt.get(0).asDouble();
            double lat = pt.get(1).asDouble();
            coordinates[i] = new Coordinate(lon, lat);
        }
        return gf.createLinearRing(coordinates);
    }
}

