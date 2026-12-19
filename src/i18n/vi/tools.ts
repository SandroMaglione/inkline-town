/**
 * Tiếng Việt cho thanh công cụ, lệnh điều khiển và các lớp bản đồ (`view/tools.ts`).
 */
import { home, PAVE_COST, PAVED_PACE, ROAD_COST } from "../../game/content/index.ts"
import type { CommandId, MapViewId, ToolbarId } from "../../view/tools.ts"
import * as token from "../token.ts"
import { grouping } from "./grammar.ts"
import { cost } from "./said.ts"

/** Lệnh điều khiển: nhãn trên nút/chip và mô tả ngắn khi di chuột. */
export const commands = {
  select: { label: "chọn", title: "Bấm vào công trình hoặc nhà để xem thông tin" },
  road: { label: "đường", title: "Kéo để mở đường" },
  pave: { label: "lát đá", title: "Kéo dọc theo đường để lát đá" },
  homes: { label: "nhà ở", title: "Kéo dọc theo đường để dựng một dãy nhà" },
  build: { label: "xây", title: "Mở danh sách công trình" },
  bulldoze: { label: "phá dỡ", title: "Dọn sạch một ô đất" },
  town: { label: "thị trấn", title: "Mở bảng thị trấn để xem mục tiêu, điều chỉnh thuế và giao thương" },
  speed: { label: "tốc độ", title: "Chọn tốc độ chơi 1×, 2× hoặc 4×" },
  pause: { label: "tạm dừng", title: "Tạm dừng hoặc chơi tiếp" }
} satisfies Record<CommandId, { readonly label: string; readonly title: string }>

/** Gợi ý của từng công cụ trên thanh công cụ khi di chuột. */
export const toolbar = {
  select: "Bấm vào công trình hoặc nhà để xem thông tin · kéo để di chuyển bản đồ · cuộn để thu phóng",
  road: `Kéo để mở đường · ${token.coins(ROAD_COST)} mỗi ô`,
  pave: `Kéo dọc đường để lát đá · phu khuân vác và người đi bộ đi nhanh gấp ${grouping(PAVED_PACE)} lần, nhà ven đường cũng hấp dẫn hơn · ${token.coins(PAVE_COST.coins)} và ${token.amount("stone", PAVE_COST.stone)} mỗi ô`,
  homes: `Kéo dọc theo đường để dựng dãy nhà · ${cost(home.cost)} mỗi căn`,
  build: "Chọn công trình rồi bấm lên bản đồ để đặt · Esc để hủy",
  bulldoze: "Bấm vào công trình, nhà, đường, cây hoặc ruộng để dọn bỏ"
} satisfies Record<ToolbarId, string>

/** Các lớp bản đồ: nhãn trong danh sách, nhãn chip và chú thích. */
export const mapViews = {
  appeal: { label: "độ hấp dẫn", chip: "bản đồ độ hấp dẫn", title: "Tô màu bản đồ theo độ hấp dẫn" },
  workers: { label: "nhân công", chip: "bản đồ nhân công", title: "Tô màu bản đồ theo mức độ đáp ứng nhu cầu nhân công" },
  fire: { label: "hỏa hoạn", chip: "bản đồ nguy cơ cháy", title: "Tô màu bản đồ theo nguy cơ cháy" },
  health: { label: "sức khỏe", chip: "bản đồ sức khỏe", title: "Tô màu bản đồ theo nguy cơ dịch bệnh" },
  order: { label: "trật tự", chip: "bản đồ trật tự", title: "Tô màu bản đồ theo nguy cơ trộm cắp" },
  condition: { label: "tình trạng", chip: "bản đồ tình trạng công trình", title: "Tô màu bản đồ theo tình trạng công trình" }
} satisfies Record<MapViewId, { readonly label: string; readonly chip: string; readonly title: string }>
