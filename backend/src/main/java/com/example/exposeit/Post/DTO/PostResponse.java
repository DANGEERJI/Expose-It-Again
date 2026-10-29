package com.example.exposeit.Post.DTO;

import com.example.exposeit.Post.Entity.PostCategory;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;
import java.util.Set;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PostResponse {
    private String id;
    private String title;
    private String description;
    private Double latitude;
    private Double longitude;
    private String state;
    private String stateName;
    private List<String> mediaFiles;
    private Set<PostCategory> categories;
    private String authorName;
    private Instant createdAt;
    private Integer likes;
    private int commentCount;
    private boolean likedByMe;
}
