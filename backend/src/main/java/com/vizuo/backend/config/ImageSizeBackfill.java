package com.vizuo.backend.config;

import com.vizuo.backend.entity.Image;
import com.vizuo.backend.repository.ImageRepository;
import com.vizuo.backend.service.CloudinaryService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Fills in width/height for images uploaded before sizes were stored, by asking Cloudinary.
 * New uploads get their size at upload time, so this only has work to do for older images.
 *
 * Runs on a background thread after startup so it never delays the server becoming ready
 * (Render's health check). Capped per start to stay well under Cloudinary's Admin API
 * rate limit; anything left over is picked up on the next start.
 */
@Component
public class ImageSizeBackfill {

    private static final Logger logger = LoggerFactory.getLogger(ImageSizeBackfill.class);

    /** Max Admin API lookups per startup (the free plan allows 500 per hour). */
    private static final int MAX_LOOKUPS_PER_START = 300;

    private final ImageRepository imageRepository;
    private final CloudinaryService cloudinaryService;

    public ImageSizeBackfill(ImageRepository imageRepository, CloudinaryService cloudinaryService) {
        this.imageRepository = imageRepository;
        this.cloudinaryService = cloudinaryService;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void startBackfill() {
        Thread worker = new Thread(this::backfill, "image-size-backfill");
        worker.setDaemon(true);
        worker.start();
    }

    private void backfill() {
        int filled = 0;
        int unavailable = 0;

        try {
            while (filled + unavailable < MAX_LOOKUPS_PER_START) {
                List<Image> batch = imageRepository.findTop100ByWidthIsNullAndThumbnailUrlIsNotNull();
                if (batch.isEmpty()) break;

                for (Image image : batch) {
                    if (filled + unavailable >= MAX_LOOKUPS_PER_START) break;

                    int[] size = cloudinaryService.fetchImageSize(image.getThumbnailUrl());
                    if (size != null) {
                        imageRepository.updateSize(image.getId(), size[0], size[1]);
                        filled++;
                    } else {
                        // 0 = "looked up, size unknown": stops it being retried on every start.
                        // The frontend treats 0 like a missing size and uses its default.
                        imageRepository.updateSize(image.getId(), 0, 0);
                        unavailable++;
                    }
                }
            }
        } catch (Exception e) {
            logger.warn("Image size backfill stopped early: {}", e.getMessage());
        }

        if (filled + unavailable > 0) {
            logger.info("Image size backfill: {} filled, {} unavailable", filled, unavailable);
        }
    }
}
