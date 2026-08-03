package com.example.exposeit.Like.DTO;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class LikeStatusResponse {
    boolean liked;
    long likeCount;
}
