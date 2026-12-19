/**
 * Tiếng Việt cho các sự kiện và phản hồi từ mô phỏng (`game/said.ts`):
 * biên niên sử, thông báo khi thao tác, lý do kết thúc nhiệm kỳ và chi phí/thu hồi.
 */
import type { GoodId, Kind, KindId } from "../../game/content/index.ts"
import type { Salvage } from "../../game/rules/salvage.ts"
import type { Event, Lock, Notice, Reason } from "../../game/said.ts"
import * as token from "../token.ts"
import { say, type Wording } from "../wording.ts"
import { and, capital, count, grouping, noun, signed } from "./grammar.ts"
import { built, goods, lands, names, place, props, sizes, winters } from "./nouns.ts"

const rank = (n: number) => names.rank(n)
/** Một công trình trong biên niên sử dạng chip theo tên ở cấp hiện tại. */
const building = (id: KindId, level = 0, cap = false) => token.kind(id, cap ? names.kind.title(id, level) : names.kind.name(id, level))
const ware = (id: GoodId) => token.good(id)

// ── Chi phí ───────────────────────────────────────────────────────────────

const entries = (materials: Partial<Record<GoodId, number>>) =>
  (Object.entries(materials) as Array<[GoodId, number]>).filter(([, n]) => n > 0)

/** Chi phí hiển thị ngang: số xu (nếu có), sau đó đến từng vật liệu. */
export const cost = (c: Kind["cost"]): string =>
  [...(c.coins > 0 ? [token.coins(c.coins)] : []), ...entries(c.materials).map(([g, n]) => token.amount(g, n))].join(" · ")

/** Chi phí và vật liệu thu hồi khi phá dỡ: "−25 xu · thu lại 2 tấm ván gỗ, 3 khối đá". */
export const salvage = (s: Salvage): string => {
  const back = entries(s.back).map(([g, n]) => token.amount(g, n)).join(", ")
  return [...(s.fee !== 0 ? [token.coins(-s.fee, true)] : []), ...(back ? [`thu lại ${back}`] : [])].join(" · ")
}

const figure = (n: number, marked: boolean) => (marked ? signed(n) : grouping(n))

/** Số lượng dạng chữ khi không dùng biểu tượng: "25 xu", "+3 xu/phút", "2 tấm ván gỗ". */
export const amount = {
  coins: (n: number, marked = false): string => `${figure(n, marked)} xu`,
  rate: (n: number, marked = false): string => `${figure(n, marked)} xu/phút`,
  good: (id: GoodId, n: number): string => count(n, goods[id]),
  perMinute: "/phút"
}

// ── Biên niên sử ──────────────────────────────────────────────────────────

export const chronicle = {
  founded: (e) => `Lập ấp trên vùng đất ${sizes[e.size]}, ${lands[e.land].name}, nhiệm kỳ ${e.term} phút.`,
  nextTerm: (e) => `Thị trưởng bước vào nhiệm kỳ ${e.term}, kéo dài thêm ${e.minutes} phút.`,
  residents: (e) => `Đạt ${e.mark} cư dân.`,
  treasuryEmpty: () => "Ngân khố đã cạn, không còn tiền trả lương.",
  uproar: () => "Dân chúng đang phẫn nộ.",
  bankrupt: () => "Thị trấn phá sản. Hoàng gia đã tước quyền quản lý ngân khố của thị trưởng.",
  revolt: () => "Dân chúng nổi dậy và phế truất thị trưởng.",
  abandoned: () => "Thị trấn bị bỏ hoang vì mọi cư dân đều đã rời đi.",
  dismissed: (e) => `Hoàng gia đã bãi nhiệm thị trưởng vì bỏ lỡ ${e.patience} yêu cầu liên tiếp.`,
  termOver: (e) => `Nhiệm kỳ ${e.term} đã kết thúc. ${capital(rank(e.rank))} vẫn đứng vững.`,
  goalsMet: (e) => `Đã đạt mọi mục tiêu để lên cấp ${rank(e.rank)}. Giờ chỉ cần giữ vững.`,
  rankReached: (e) => `Đã lên cấp ${rank(e.rank)} và nhận ${grouping(e.reward)} xu từ Hoàng gia.`,
  crownAsks: (e) => `Hoàng gia yêu cầu giao ${count(e.amount, goods[e.good], ware(e.good))} trong vòng ${grouping(e.minutes)} phút, thưởng ${grouping(e.reward)} xu.`,
  crownUnanswered: (e) => `Hoàng gia phạt ${grouping(e.fine)} xu vì không giao kịp ${count(e.amount, goods[e.good], ware(e.good))}.`,
  crownSent: (e) => `Đã giao ${count(e.amount, goods[e.good], ware(e.good))} cho Hoàng gia và nhận ${grouping(e.reward)} xu.`,
  winter: (e) => `Mùa đông năm ${e.year} ${winters[e.severity]}. Lúa mì ngừng sinh trưởng, sản lượng đánh bắt còn ${e.fishing}%${e.heating ? ", các nhà đốt lửa sưởi ấm" : ""}.`,
  spring: (e) => `Mùa xuân năm ${e.year}.`,
  winterComing: (e) => `Còn một phút nữa là đến mùa đông, dự báo ${winters[e.severity]}. Kho có ${e.larder} phần thực phẩm, thị trấn tiêu thụ ${e.eats} phần mỗi phút.`,
  fire: (e) => `Hỏa hoạn tại ${place(e.place)}!`,
  fireOver: (e) => {
    const took = [...(e.homes > 0 ? [count(e.homes, noun("nhà", "căn"))] : []), ...(e.buildings > 0 ? [count(e.buildings, noun("công trình"))] : [])]
    return `Đám cháy tại ${place(e.place)} ${took.length > 0 ? `đã thiêu rụi ${and(took)}` : "đã được dập tắt"}.`
  },
  sickness: (e) => `Có người mắc bệnh tại ${place(e.place)}. Thầy thuốc có thể chữa trị.`,
  theftCoins: (e) => `Kẻ trộm tại ${place(e.place)} đã cuỗm mất ${e.coins} xu.`,
  theftGoods: (e) => `Kẻ trộm tại ${place(e.place)} đã cuỗm mất ${ware(e.good)}.`,
  derelict: (e) => `Một căn nhà tại ${place(e.place)} đã bị bỏ hoang sau nhiều vụ trộm.`,
  collapsed: (e) => `${e.kind === null ? "Một căn nhà" : building(e.kind, 0, true)} tại ${place(e.place)} đã đổ sập vì không ai tu sửa.`,
  rotted: (e) =>
    `Trong phút qua, ${e.rotted} phần cá hoặc bánh mì đã hỏng trong kho. ${
      e.made === null
        ? `Xây ${building("granary")} để giữ ${ware("fish")} và ${ware("bread")} lâu gấp năm lần. Riêng ${ware("smoked")} không bị hỏng`
        : `Mỗi phút thị trấn sản xuất khoảng ${e.made} phần thực phẩm và tiêu thụ ${e.eaten} phần. Bớt ${building("fishery")}, xây ${building("smokehouse")} hoặc bán ${ware("fish")} để tránh lãng phí`
    }.`,
  lastRock: (e) =>
    e.ore
      ? `Đã khai thác hết ${ware("ore")} lộ thiên. Các vỉa cũ vẫn cho một ít quặng nhưng rất chậm. Thương nhân có bán ${ware("ore")} và ${ware("tools")}.`
      : `Đã khai thác hết ${ware("stone")} lộ thiên. Các vỉa cũ vẫn cho một ít đá nhưng rất chậm. Thương nhân có bán ${ware("stone")}.`,
  worksBegin: (e) => `Khởi công nâng cấp ${building(e.kind, e.level - 1)} thành ${built(e.kind, e.level).noun.word}.`,
  upgraded: (e) => `${building(e.kind, e.level - 1, true)} nay đã trở thành ${built(e.kind, e.level).noun.word}.`,
  legacy: (e) => e.text
} satisfies Wording<Event>

// ── Lý do kết thúc nhiệm kỳ ───────────────────────────────────────────────

/** Lý do kết thúc nhiệm kỳ trên tiêu đề bảng tổng kết. */
export const ended = {
  bankrupt: "phá sản",
  revolt: "bạo loạn",
  abandoned: "bỏ hoang",
  dismissed: "bị bãi nhiệm",
  over: "hết nhiệm kỳ"
} satisfies Record<Exclude<Reason, "none">, string>

// ── Phản hồi thao tác ─────────────────────────────────────────────────────

/** Điều kiện dân số còn thiếu để mở khóa công trình. */
export const lock = {
  residents: (l) => `cần ${l.needs} cư dân (hiện có ${l.has})`,
  citizens: (l) => `cần ${l.needs} thị dân (hiện có ${l.has})`
} satisfies Wording<Lock>

/** Điều kiện cấp bậc thị trấn để nâng cấp. */
export const needsRank = (n: number): string => `yêu cầu đạt cấp ${rank(n)}`

export const notice = {
  locked: (n) => `${names.kind.title(n.kind)} ${say(lock, n.lock)}`,
  pieceLocked: (n) => `${capital(props[n.prop].noun.word)} cần thị trấn lớn hơn`,
  noRoom: () => "Không đủ chỗ ở đây",
  short: (n) => `Không đủ ${n.of === "coins" ? "xu" : goods[n.of].word}`,
  parkFirst: () => "Hãy đặt nền công viên trước",
  rockUnworked: () => "Chỉ có thể dọn vỉa đá sau khi khai thác cạn",
  hallStays: () => "Không thể phá bỏ tòa thị chính",
  salvageFee: (n) => `Phí phá dỡ là ${token.coins(n.fee)}`,
  pulledDown: (n) => `${n.cancelled ? "Đã hủy" : "Đã phá dỡ"} · ${salvage(n.salvage)}${n.lost > 0 ? ` (${n.lost} bị mất vì kho đầy)` : ""}`,
  crownSent: (n) => `Đã gửi · ${token.coins(n.reward, true)}`,
  upgradeBlocked: (n) => `${names.kind.title(n.kind, n.level)} ${needsRank(n.rank)}`,
  worksBegun: (n) => `${names.kind.title(n.kind, n.level)} · ${token.coins(-n.coins, true)} · phu khuân vác sẽ chuyển ${cost({ coins: 0, materials: n.materials })}`
} satisfies Wording<Notice>
