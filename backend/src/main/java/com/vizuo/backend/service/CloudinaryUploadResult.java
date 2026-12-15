package com.vizuo.backend.service;

public class CloudinaryUploadResult {
    private final String url;
    private final String format;
    /** Pixel size of the stored image; null if Cloudinary did not report it. */
    private final Integer width;
    private final Integer height;

    public CloudinaryUploadResult(String url, String format) {
        this(url, format, null, null);
    }

    public CloudinaryUploadResult(String url, String format, Integer width, Integer height) {
        this.url = url;
        this.format = format;
        this.width = width;
        this.height = height;
    }

    public String getUrl() {
        return url;
    }

    public String getFormat() {
        return format;
    }

    public Integer getWidth() {
        return width;
    }

    public Integer getHeight() {
        return height;
    }
}
