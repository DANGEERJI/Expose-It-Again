package com.example.exposeit.Post.DTO;

import com.example.exposeit.Post.Entity.PostCategory;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.validation.constraints.*;
import lombok.Data;

import java.util.List;
import java.util.Set;

@Data
@JsonIgnoreProperties(ignoreUnknown = true)
public class PostCreateRequest {
    @NotBlank(message = "Title cannot be empty")
    @Size(max = 200, message = "Title cannot exceed 200 characters")
    private String title;

    @NotBlank(message = "Description cannot be empty")
    @Size(max = 5000, message = "Description cannot exceed 5000 characters")
    private String description;

    @NotNull(message = "latitude is required")
    @DecimalMin(value = "-90.0", message = "Latitude must be between -90 and 90")
    @DecimalMax(value = "90.0", message = "Latitude must be between -90 and 90")
    private Double latitude;

    @NotNull(message = "longitude is required")
    @DecimalMin(value = "-180.0", message = "Longitude must be between -180 and 180")
    @DecimalMax(value = "180.0", message = "Longitude must be between -180 and 180")
    private Double longitude;

    @NotEmpty(message = "At least one category is required")
    @Size(max = 3, message = "Maximum of 3 categories allowed")
    private Set<PostCategory> categories;

    @Size(max = 10, message = "Maximum of 10 media files allowed")
    private List<@NotBlank(message = "Media URL cannot be blank") @Size(max = 2048, message = "Media URL cannot exceed 2048 characters") @Pattern(regexp = "^https://.*", message = "Media URL must use https") String> mediaFiles;
}

