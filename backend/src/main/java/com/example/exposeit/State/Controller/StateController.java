package com.example.exposeit.State.Controller;

import com.example.exposeit.State.DTO.StateSummaryResponse;
import com.example.exposeit.State.Service.StateService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/states")
@RequiredArgsConstructor
public class StateController {

    private final StateService stateService;

    @GetMapping
    public ResponseEntity<List<StateSummaryResponse>> getStatesSummary() {
        return ResponseEntity.ok(stateService.getStateSummaries());
    }
}

