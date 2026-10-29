package com.example.exposeit.post;

import com.example.exposeit.Post.Entity.IndianState;
import com.example.exposeit.Post.Service.StateResolverService;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;

class StateResolverServiceTest {

    private static StateResolverService stateResolverService;

    @BeforeAll
    static void setUp() {
        stateResolverService = new StateResolverService();
        stateResolverService.init();
    }

    @Test
    @DisplayName("Assert exactly 36 state features are loaded")
    void testLoadsAll36States() {
        assertEquals(36, stateResolverService.getStateFeatures().size());
    }

    @ParameterizedTest(name = "Resolve ({0}, {1}) -> {2}")
    @CsvSource({
            "30.7333, 76.7794, IN-CH, Chandigarh",
            "30.7046, 76.7179, IN-PB, Mohali",
            "19.0760, 72.8777, IN-MH, Mumbai",
            "28.6139, 77.2090, IN-DL, Delhi",
            "12.9716, 77.5946, IN-KA, Bengaluru",
            "34.0837, 74.7973, IN-JK, Srinagar",
            "34.1526, 77.5771, IN-LA, Leh",
            "11.6234, 92.7265, IN-AN, Port Blair",
            "20.4283, 72.8397, IN-DH, Daman"
    })
    void testResolveValidIndianLocations(double lat, double lon, String expectedCode, String locationName) {
        Optional<IndianState> result = stateResolverService.resolve(lat, lon);
        assertTrue(result.isPresent(), "Expected " + locationName + " (" + lat + ", " + lon + ") to resolve to " + expectedCode);
        assertEquals(expectedCode, result.get().getCode(), "Mismatch for " + locationName);
    }

    @ParameterizedTest(name = "Resolve outside India ({0}, {1}) -> empty")
    @CsvSource({
            "51.5074, -0.1278, London",
            "15.0, 68.0, Arabian Sea far offshore"
    })
    void testResolveLocationsOutsideIndia(double lat, double lon, String locationName) {
        Optional<IndianState> result = stateResolverService.resolve(lat, lon);
        assertTrue(result.isEmpty(), "Expected " + locationName + " (" + lat + ", " + lon + ") to be empty, but was " + result.orElse(null));
    }
}

