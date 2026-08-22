package com.example.exposeit.Comment.Utils;

import java.util.LinkedHashSet;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public final class MentionUtils {
    private static final Pattern MENTION_PATTERN = Pattern.compile("@(\\w+)");

    private MentionUtils() {}

    public static Set<String> extractHandles(String content) {
        if (content == null) {
            return Set.of();
        }
        Set<String> handles = new LinkedHashSet<>();
        Matcher m = MENTION_PATTERN.matcher(content);
        while (m.find()) {
            handles.add(m.group(1));
        }
        return handles;
    }
}
