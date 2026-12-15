export type Attachment = {
  url: string
  format: string | null
}

export type FeedResponse<T> = {
  items: T[];
  nextCursor: string | null;
}

export type ImageResponse = {
  id: number
  fileName: string | null
  description: string | null
  keywords: string[]
  thumbnailUrl: string | null
  attachments: Attachment[]
  premium: boolean
  createdAt: string
  likesCount: number
  uploaderUsername?: string | null
  uploaderAvatar?: string | null
  likedByCurrentUser?: boolean
  /** Original pixel size (null for images uploaded before sizes were stored) */
  width?: number | null
  height?: number | null
}
