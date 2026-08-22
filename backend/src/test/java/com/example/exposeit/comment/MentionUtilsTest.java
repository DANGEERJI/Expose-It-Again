package com.example.exposeit.comment;

import com.example.exposeit.Comment.Utils.MentionUtils;
import org.junit.jupiter.api.Test;

import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

class MentionUtilsTest {

    @Test
    void extractHandles_SingleMention_ExtractsHandle() {
        Set<String> handles = MentionUtils.extractHandles("Hey @john, check this out!");
        assertEquals(Set.of("john"), handles);
    }

    @Test
    void extractHandles_MultipleMentions_ExtractsAllUniqueHandles() {
        Set<String> handles = MentionUtils.extractHandles("Hey @alice and @bob, cc @alice again!");
        assertEquals(Set.of("alice", "bob"), handles);
    }

    @Test
    void extractHandles_NoMentions_ReturnsEmptySet() {
        Set<String> handles = MentionUtils.extractHandles("No mentions here.");
        assertTrue(handles.isEmpty());
    }

    @Test
    void extractHandles_NullContent_ReturnsEmptySet() {
        Set<String> handles = MentionUtils.extractHandles(null);
        assertTrue(handles.isEmpty());
    }
}
