import { toast } from "sonner"

/** Phản hồi cho những thao tác chưa có màn hình trong bản mockup. */
export function notInMockup(feature: string) {
  toast.info(feature, {
    description: "Luồng này chưa có màn hình trong bản mockup.",
  })
}
