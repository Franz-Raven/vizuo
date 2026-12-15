"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import AssetViewerModal from "@/components/preview/asset-viewer-modal";
import { getHomeAssetById } from "@/lib/api/home";
import { ImageResponse } from "@/types/home";

export default function HomeAssetModalPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = Number(params.id);

  const [asset, setAsset] = useState<ImageResponse | null>(null);

  useEffect(() => {
    if (!Number.isInteger(id) || id <= 0) {
      router.replace("/home");
      return;
    }

    let active = true;
    (async () => {
      try {
        const data = await getHomeAssetById(id);
        if (active) setAsset(data);
      } catch {
        if (active) router.replace("/home");
      }
    })();
    return () => {
      active = false;
    };
  }, [id, router]);

  if (!asset) return null;

  return (
    <AssetViewerModal
      open
      onClose={() => router.push("/home")}
      title={asset.fileName || "Untitled"}
      creator={asset.uploaderUsername || "Unknown"}
      imageUrl={asset.thumbnailUrl || ""}
      attachments={asset.attachments || []}
      isPremium={asset.premium ?? false}
      imageId={asset.id}
      avatarUrl={asset.uploaderAvatar ?? null}
    />
  );
}
