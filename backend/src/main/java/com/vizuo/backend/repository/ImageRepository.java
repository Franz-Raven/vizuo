package com.vizuo.backend.repository;

import com.vizuo.backend.entity.Image;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.stereotype.Repository;
import com.vizuo.backend.entity.User;

import java.util.Collection;
import java.util.List;

@Repository
public interface ImageRepository extends JpaRepository<Image, Long> {
    List<Image> findByUserIdOrderByCreatedAtDesc(Long userId);

    List<Image> findByUser(User user);

    /** Images uploaded before sizes were stored (used by ImageSizeBackfill). */
    List<Image> findTop100ByWidthIsNullAndThumbnailUrlIsNotNull();

    @Modifying
    @Transactional
    @Query("update Image i set i.width = :width, i.height = :height where i.id = :id")
    int updateSize(@Param("id") Long id, @Param("width") Integer width, @Param("height") Integer height);

    @Query("""
        select distinct i
        from Image i
        join i.keywords k
        where i.status = true
          and k.id in :keywordIds
          and (:excludedIdsEmpty = true or i.id not in :excludedIds)
        """)
    List<Image> findCandidatesByKeywordIds(
            Collection<Long> keywordIds,
            Collection<Long> excludedIds,
            boolean excludedIdsEmpty,
            Pageable pageable
    );

    @Query("""
        select i
        from Image i
        left join Like l on l.image.id = i.id
        where i.status = true
          and (:excludedIdsEmpty = true or i.id not in :excludedIds)
        group by i.id
        order by count(l.id) desc, i.createdAt desc
        """)
    List<Image> findPopularStatusTrue(
            Collection<Long> excludedIds,
            boolean excludedIdsEmpty,
            Pageable pageable
    );

    @Query("""
        select i
        from Image i
        where i.status = true
          and (:excludedIdsEmpty = true or i.id not in :excludedIds)
          and (
            (i.fileName is not null and lower(i.fileName) like concat('%', :q, '%'))
            or
            (i.description is not null and lower(i.description) like concat('%', :q, '%'))
          )
        order by i.createdAt desc
        """)
    List<Image> findCandidatesByTextQuery(
            String q,
            Collection<Long> excludedIds,
            boolean excludedIdsEmpty,
            Pageable pageable
    );
}
