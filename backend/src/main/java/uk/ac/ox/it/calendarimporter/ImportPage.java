package uk.ac.ox.it.calendarimporter;

import com.fasterxml.jackson.annotation.JsonView;
import org.springframework.data.domain.Page;
import uk.ac.ox.it.calendarimporter.persistence.model.ContextJob;

import java.util.List;

/**
 * A page of imports as returned by the API. This is used instead of serialising a Spring Data
 * {@link Page} directly as the JSON structure of a {@code PageImpl} isn't guaranteed to be stable. Every
 * component is part of the public view so that the paging information is included when the response is
 * limited to {@link Views.Public}.
 *
 * @param content       The imports on this page.
 * @param totalPages    The total number of pages.
 * @param totalElements The total number of imports across all pages.
 * @param last          Whether this is the last page.
 */
public record ImportPage(
        @JsonView(Views.Public.class) List<ContextJob> content,
        @JsonView(Views.Public.class) int totalPages,
        @JsonView(Views.Public.class) long totalElements,
        @JsonView(Views.Public.class) boolean last) {

    public static ImportPage of(final Page<ContextJob> page) {
        return new ImportPage(page.getContent(), page.getTotalPages(), page.getTotalElements(), page.isLast());
    }
}
