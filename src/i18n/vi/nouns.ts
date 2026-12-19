/**
 * Tên gọi tiếng Việt cho toàn bộ công trình (kèm các cấp nâng cấp), hàng hóa,
 * tầng lớp cư dân, cấp bậc thị trấn, vùng đất, mùa đông, công viên và tên phố.
 */
import type { GoodId, GroundId, KindId, LandId, Need, PropId, SizeId, Tier, WinterId } from "../../game/content/index.ts"
import type { Place } from "../../game/said.ts"
import { capital, noun, type Noun } from "./grammar.ts"

/** Một công trình hoặc hạng mục: tên gọi và mô tả ngắn một dòng. */
export interface Thing {
  readonly noun: Noun
  readonly blurb: string
}
const thing = (word: Noun, blurb: string): Thing => ({ noun: word, blurb })

/** Từng công trình ở cấp ban đầu và các cấp nâng cấp (xem `Kind.upgrade`). */
export const kinds = {
  townhall: [
    thing(noun("tòa thị chính"), "trung tâm thị trấn, nơi trữ hàng, thu thuế và cử người đi phát nhu yếu phẩm"),
    thing(noun("nhà công hội"), "tòa thị chính có thêm tháp đồng hồ, sức chứa gấp đôi và nhiều phu khuân vác hơn. Người phát hàng đi xa hơn, phí hành chính giảm 10%"),
    thing(noun("tòa thị chính thành phố"), "trụ sở mái vòm có sức chứa lớn nhất và nhiều phu khuân vác nhất. Người phát hàng đi xa nhất, phí hành chính giảm 20%")
  ],
  warehouse: [
    thing(noun("nhà kho"), "lưu trữ hàng hóa gần nơi sản xuất và tiêu thụ"),
    thing(noun("tổng kho"), "có bãi bốc dỡ và ròng rọc, sức chứa hơn gấp đôi và thêm hai phu khuân vác")
  ],
  granary: [thing(noun("kho lương"), "chứa thực phẩm, giữ cá và bánh mì tươi lâu gấp năm lần")],
  lumberjack: [thing(noun("trại tiều phu"), "đốn cây trưởng thành xung quanh để lấy gỗ")],
  forester: [thing(noun("trạm trồng rừng"), "trồng cây mới trên đất trống xung quanh")],
  quarry: [
    thing(noun("mỏ đá"), "khai thác đá từ các khối đá gần đó"),
    thing(noun("xưởng thợ đá"), "nhờ cần cẩu và lán thợ, mỏ đã cạn vẫn cho đủ sản lượng thay vì chỉ 1/3. Các nhà gần đó chịu nhiều bụi hơn")
  ],
  mine: [thing(noun("mỏ quặng"), "khai thác quặng từ các vỉa gần đó")],
  fishery: [thing(noun("bến cá"), "đánh bắt cá, cần một vùng nước riêng cách bến không quá hai ô")],
  smokehouse: [thing(noun("lò hun khói"), "hun khói cá để bảo quản được suốt mùa đông")],
  sawmill: [thing(noun("xưởng cưa"), "xẻ gỗ thành ván gỗ")],
  smithy: [thing(noun("lò rèn"), "rèn quặng thành dụng cụ")],
  farm: [
    thing(noun("nông trại"), "gieo và thu hoạch lúa mì trên các thửa ruộng xung quanh"),
    thing(noun("điền trang"), "có thêm nhà kho và chuồng bồ câu. Nhân công thứ ba giúp thu hoạch nhanh gấp rưỡi trên cùng diện tích")
  ],
  mill: [thing(noun("cối xay"), "xay lúa mì thành bột mì")],
  bakery: [
    thing(noun("tiệm bánh"), "nướng bột mì thành bánh mì"),
    thing(noun("xưởng nướng bánh"), "thêm lò thứ hai và thợ thứ ba, mỗi mẻ bánh mì chỉ mất 4 giây thay vì 6 giây")
  ],
  sheep: [thing(noun("trại cừu"), "xén lông cừu để lấy len")],
  weaver: [thing(noun("xưởng dệt"), "dệt len thành vải")],
  carpenter: [thing(noun("xưởng mộc"), "dùng ván gỗ đóng đồ nội thất cho nhà phố của phú hộ")],
  market: [
    thing(noun("chợ"), "người phát hàng mang cá, bánh mì, vải và đồ nội thất đến các nhà dọc đường"),
    thing(noun("chợ có mái che"), "người phát hàng đi xa hơn và thường xuyên hơn. Chợ làm đẹp các con phố xung quanh")
  ],
  chapel: [
    thing(noun("nhà nguyện"), "tu sĩ đáp ứng nhu cầu tín ngưỡng của các nhà dọc đường"),
    thing(noun("nhà thờ"), "linh mục đi xa hơn và thường xuyên hơn. Nhà thờ có tháp chuông giúp các con phố xung quanh đẹp nhất")
  ],
  firewatch: [
    thing(noun("trạm canh lửa"), "lính canh kiểm tra nguy cơ cháy ở nhà dân và xưởng dọc đường. Lính cứu hỏa đến dập lửa khi có cháy"),
    thing(noun("đội cứu hỏa"), "có thêm tháp chuông và máy bơm. Lính canh đi xa hơn và thường xuyên hơn, số lính cứu hỏa tăng từ hai lên bốn")
  ],
  healer: [thing(noun("y xá"), "thầy thuốc ghé thăm các nhà dọc đường và chữa cho người bệnh")],
  hospital: [thing(noun("bệnh viện"), "thầy thuốc đi thăm thường xuyên hơn và xa hơn")],
  watchhouse: [thing(noun("đồn tuần tra"), "lính tuần tra giữ gìn trật tự cho các nhà dọc phố")],
  builder: [thing(noun("xưởng thợ xây"), "thợ xây sửa chữa nhà cửa và công trình dọc đường bằng ván gỗ và đá")]
} satisfies Record<KindId, readonly [Thing, ...ReadonlyArray<Thing>]>

/** Công trình tại cấp nâng cấp tương ứng (0: nguyên bản). */
export const built = (id: KindId, level = 0): Thing => {
  const levels: readonly [Thing, ...ReadonlyArray<Thing>] = kinds[id]
  return levels[Math.max(0, Math.min(level, levels.length - 1))] ?? levels[0]
}

/** Hàng hóa và tài nguyên. */
export const goods = {
  wood: noun("gỗ", "khúc"),
  planks: noun("ván gỗ", "tấm"),
  stone: noun("đá", "khối"),
  ore: noun("quặng", "khối"),
  tools: noun("dụng cụ"),
  fish: noun("cá", "con"),
  smoked: noun("cá hun khói", "con"),
  wheat: noun("lúa mì", "bó"),
  flour: noun("bột mì", "bao"),
  bread: noun("bánh mì", "ổ"),
  wool: noun("len", "cuộn"),
  cloth: noun("vải", "tấm"),
  furniture: noun("đồ nội thất", "món")
} satisfies Record<GoodId, Noun>

/** Tầng lớp cư dân và kiểu nhà tương ứng. */
export const tiers = {
  1: { people: "di dân", home: noun("nhà di dân") },
  2: { people: "thị dân", home: noun("nhà thị dân") },
  3: { people: "phú hộ", home: noun("nhà phố") }
} satisfies Record<Tier, { readonly people: string; readonly home: Noun }>

/** Cấp bậc thị trấn, từ thấp đến cao. */
export const ranks = [noun("ấp"), noun("làng"), noun("thị trấn"), noun("thành phố")] as const

export const sizes = { small: "nhỏ", medium: "vừa", large: "lớn" } satisfies Record<SizeId, string>
export const lands = {
  rich: { name: "trù phú", blurb: "rừng rậm, nhiều đá và quặng, hai hồ nước, ngân khố dồi dào" },
  fair: { name: "trung bình", blurb: "đủ mọi thứ nếu biết dùng tiết kiệm" },
  harsh: { name: "khắc nghiệt", blurb: "rừng thưa, ít đá, một mỏ quặng, một hồ nước" }
} satisfies Record<LandId, { readonly name: string; readonly blurb: string }>
export const winters = { mild: "ôn hòa", normal: "bình thường", hard: "khắc nghiệt" } satisfies Record<WinterId, string>

export const grounds = {
  lawn: thing(noun("thảm cỏ"), "lớp cỏ xanh làm nền cho công viên"),
  flowers: thing(noun("bồn hoa"), "luống hoa dọc lối đi, đẹp hơn thảm cỏ"),
  path: thing(noun("lối rải sỏi"), "đường dạo bộ xuyên công viên"),
  square: thing(noun("sân lát đá"), "đá lát vuông vắn để đặt tượng đài hoặc đài phun nước")
} satisfies Record<GroundId, Thing>
export const props = {
  lamp: thing(noun("đèn đường"), "cột đèn sắt dọc lối đi"),
  fountain: thing(noun("đài phun nước"), "bể đá phun nước mát lành"),
  statue: thing(noun("tượng đài"), "tượng đá người lập ấp, niềm tự hào của công viên")
} satisfies Record<PropId, Thing>

export const needs = { food: "thực phẩm", bread: "bánh mì", cloth: "vải", faith: "tín ngưỡng", furniture: "đồ nội thất" } satisfies Record<Need, string>

/** Tên địa danh dùng để đặt tên phố gần công trình đó. */
const streets = {
  townhall: "Thị Chính", warehouse: "Nhà Kho", granary: "Kho Lương", lumberjack: "Tiều Phu", forester: "Trồng Rừng", quarry: "Mỏ Đá",
  mine: "Mỏ Quặng", fishery: "Bến Cá", smokehouse: "Hun Khói", sawmill: "Xưởng Cưa", smithy: "Lò Rèn", farm: "Nông Trại", mill: "Cối Xay",
  bakery: "Tiệm Bánh", sheep: "Trại Cừu", weaver: "Xưởng Dệt", market: "Chợ", chapel: "Nhà Nguyện", firewatch: "Canh Lửa", healer: "Y Xá",
  hospital: "Bệnh Viện", watchhouse: "Tuần Tra", builder: "Thợ Xây", carpenter: "Xưởng Mộc"
} satisfies Record<KindId, string>
/** Các kiểu tên đường: khớp đúng số lượng `STREET_WAYS`. */
const ways = ["Ngõ", "Phố", "Dãy", "Đường", "Hẻm", "Lối"] as const

/** Nơi xảy ra sự kiện: "Ngõ Cối Xay", "Quảng trường Thị Chính" hoặc "vùng ven thị trấn". */
export const place = (where: Place): string =>
  where === null ? "vùng ven thị trấn" : `${where.kind === "townhall" ? "Quảng trường" : ways[where.way % ways.length]} ${streets[where.kind]}`

/** Tên gọi hoàn chỉnh dùng cho giao diện. */
export const names = {
  kind: {
    title: (id: KindId, level = 0): string => capital(built(id, level).noun.word),
    name: (id: KindId, level = 0): string => built(id, level).noun.word,
    blurb: (id: KindId, level = 0): string => built(id, level).blurb
  },
  good: {
    name: (id: GoodId): string => goods[id].word
  },
  tier: {
    people: (tier: Tier): string => tiers[tier].people,
    home: (tier: Tier): string => tiers[tier].home.word
  },
  rank: (rank: number): string => (ranks[Math.max(0, Math.min(rank, ranks.length - 1))] ?? ranks[0]).word,
  size: (id: SizeId): string => sizes[id],
  land: { name: (id: LandId): string => lands[id].name, blurb: (id: LandId): string => lands[id].blurb },
  winter: (id: WinterId): string => winters[id],
  ground: { title: (id: GroundId): string => capital(grounds[id].noun.word), name: (id: GroundId): string => grounds[id].noun.word, blurb: (id: GroundId): string => grounds[id].blurb },
  prop: { title: (id: PropId): string => capital(props[id].noun.word), name: (id: PropId): string => props[id].noun.word, blurb: (id: PropId): string => props[id].blurb },
  need: (need: Need): string => needs[need],
  place
}
