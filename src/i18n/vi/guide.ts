/**
 * Tiếng Việt cho hướng dẫn thị trưởng (`game/rules/guide.ts`):
 * các bước cần làm, lý do, điều kiện hoàn thành và thông báo tiến độ.
 */
import { COMMUTE } from "../../game/content/index.ts"
import type { Chapter, GuideLocked, GuideSoon, GuideStepId, GuideWaiting } from "../../game/rules/guide.ts"
import * as token from "../token.ts"
import type { Wording } from "../wording.ts"
import { names } from "./nouns.ts"

const k = token.kind
const g = token.good
const tool = token.command
const map = token.view
const tap = token.device("chạm", "bấm")
const Tap = token.device("Chạm", "Bấm")
const marketHall = k("market", names.kind.name("market", 1))

interface Step {
  readonly action: string
  readonly why: string
  readonly goal: string
}

const chapters = {
  founding: "Lập ấp",
  standing: "Giữ vững thị trấn",
  citizens: "Đón thị dân",
  governing: "Điều hành"
} satisfies Record<Chapter, string>

const steps = {
  // ── Mở đầu theo thứ tự ──
  homes: {
    action: `Chọn ${tool("homes")} rồi kéo dọc theo con đường xám quanh tòa thị chính${token.device(", sau đó chạm Xây", "")}.`,
    why: "Di dân dọn vào những căn nhà sát đường. Thuế từ mỗi nhà là nguồn thu của thị trấn.",
    goal: "xây xong một căn nhà"
  },
  road: {
    action: `Chọn ${tool("road")} rồi kéo từ con đường quanh tòa thị chính về phía mặt nước.`,
    why: `Đường phải chạm vào giữa một cạnh của công trình thì mọi người mới đến được. Bước tiếp theo là xây ${k("fishery")} gần nước.`,
    goal: "có đoạn đường cách mặt nước không quá hai ô"
  },
  fishery: {
    action: `${Tap} ${k("fishery")}, rồi đặt dọc tuyến đường đó, cách mặt nước không quá hai ô.`,
    why: `Di dân ăn ${g("fish")}. Ban đầu kho chỉ có một ít ${g("fish")} và để lâu sẽ hỏng.`,
    goal: `có một ${k("fishery")}`
  },
  look: {
    action: `Dùng công cụ ${tool("select")} rồi ${tap} vào ${k("fishery")} để mở bảng thông tin.`,
    why: `Công trình tuyển người từ các nhà trong phạm vi ${COMMUTE} ô đường. Bảng thông tin cho biết số người đang làm và những trở ngại. Xem tổng số ở mục việc làm phía trên.`,
    goal: "mở bảng thông tin một công trình"
  },
  lumberjack: {
    action: `Xây ${k("lumberjack")} ven đường cạnh rừng cây.`,
    why: `${g("planks", "Ván gỗ")} sắp hết mà xây nhà hay công trình nào cũng cần. ${g("wood", "Gỗ")} được xẻ thành ${g("planks")}.`,
    goal: `có một ${k("lumberjack")}`
  },
  sawmill: {
    action: `Xây ${k("sawmill")} ven đường gần ${k("lumberjack")}.`,
    why: `Trong chuỗi sản xuất này, ${k("lumberjack")} đốn ${g("wood")}, rồi ${k("sawmill")} xẻ thành ${g("planks")}. Phu khuân vác đi theo đường để chuyển hàng giữa hai nơi.`,
    goal: `có một ${k("sawmill")}`
  },
  term: {
    action: `Mở bảng ${tool("town")} và xem các mục tiêu ở phần trên cùng.`,
    why: `Mỗi lần lên cấp từ ấp đến làng, thị trấn rồi thành phố, bạn sẽ nhận thưởng từ Hoàng gia. Chọn ${tool("pause")} khi cần thời gian suy nghĩ.`,
    goal: "mở bảng thị trấn"
  },
  grow: {
    action: "Mở thêm đường và dựng nhà cho đến khi có mười căn nhà.",
    why: `Dân số tăng giúp thu thêm thuế và mở khóa công trình mới trong mục ${tool("build")}. Hướng dẫn chỉ gợi ý xây công trình khi thị trấn cần.`,
    goal: "có 10 căn nhà"
  },

  // ── Giai đoạn phát triển thị dân ──
  quarry: {
    action: `Xây ${k("quarry")} ven đường cạnh các khối đá sáng màu.`,
    why: `${g("stone", "Đá")} đang vơi dần, mà các xưởng phục vụ thị dân đều cần đá. Các khối đá sẫm màu là ${g("ore")}, dùng về sau.`,
    goal: `có một ${k("quarry")}`
  },
  cloth: {
    action: `Xây ${k("sheep")} và ${k("weaver")} gần nhau, ven đường.`,
    why: `Nhà thị dân cần ${g("bread")}, ${g("cloth")} và tín ngưỡng. Tại ${k("sheep")}, thợ xén lông cừu lấy ${g("wool")} để ${k("weaver")} dệt thành ${g("cloth")}.`,
    goal: `có một ${k("sheep")} và một ${k("weaver")}`
  },
  chapel: {
    action: `Xây ${k("chapel")} ven đường giữa khu dân cư.`,
    why: `Tín ngưỡng là nhu cầu thứ hai. Tu sĩ của ${k("chapel")} đáp ứng nhu cầu này cho các nhà dọc đường. Có ${k("chapel")}, phố cũng đẹp hơn.`,
    goal: `có một ${k("chapel")}`
  },
  wheat: {
    action: `Xây ${k("farm")} và ${k("mill")}.`,
    why: `${g("bread", "Bánh mì")} là nhu cầu thứ ba và có chuỗi sản xuất dài nhất. Từ ${k("farm")}, ${g("wheat")} được đưa đến ${k("mill")} để xay thành ${g("flour")}.`,
    goal: `có một ${k("farm")} và một ${k("mill")}`
  },
  bakery: {
    action: `Xây ${k("bakery")} gần ${k("mill")}.`,
    why: `Tiệm dùng ${g("flour")} từ ${k("mill")} để nướng ${g("bread")}. Ngay cả nhà di dân cũng đóng thuế gấp rưỡi khi có ${g("bread")}.`,
    goal: `có một ${k("bakery")}`
  },
  citizens: {
    action: `Dùng công cụ ${tool("select")} rồi ${tap} vào một căn nhà để xem nhà còn thiếu gì trước khi đón thị dân.`,
    why: `Nhà cần ${g("bread")}, ${g("cloth")}, tín ngưỡng và độ hấp dẫn của phố từ 5 trở lên. Khi kho đủ ${g("planks")} và ${g("stone")}, nhà sẽ tự nâng cấp. Bảng thông tin liệt kê những gì còn thiếu.`,
    goal: "căn nhà đầu tiên đón thị dân"
  },
  goals: {
    action: `Mở bảng ${tool("town")} để xem tiến độ từng mục tiêu.`,
    why: "Những thị dân đầu tiên đã dọn vào, và mỗi cấp bậc tiếp theo đòi hỏi tỷ lệ thị dân cao hơn.",
    goal: "mở bảng thị trấn"
  },
  ranks: {
    action: `Hoàn thành mọi mục tiêu trong bảng ${tool("town")} để thăng cấp.`,
    why: `Duy trì mọi mục tiêu trong hai phút để lên cấp tiếp theo, cao nhất là thành phố. Cấp thị trấn mở khóa nâng cấp cho ${k("market")} và ${k("chapel")}. Hướng dẫn sẽ nhắc khi có việc cần xử lý.`,
    goal: "thị trấn đạt cấp thành phố"
  },

  // ── Các bước tình huống khi thị trấn cần ──
  crown: {
    action: "Dùng nút gửi trong yêu cầu của Hoàng gia ở đầu màn hình để giao hàng.",
    why: "Giao đúng hạn sẽ được thưởng xu. Trễ hạn sẽ bị phạt, trễ ba lần liên tiếp sẽ bị bãi nhiệm.",
    goal: "đã gửi đủ hàng"
  },
  winter: {
    action: `Xây ${k("granary")} hoặc ${k("smokehouse")} trước khi mùa đông tới.`,
    why: `Vào mùa đông, việc đánh bắt chậm lại, dân ăn nhiều hơn và ${g("fish")} để lâu trong kho sẽ hỏng. Xây ${k("granary")} để giữ cá lâu gấp năm lần. Riêng ${g("smoked")} để được suốt mùa đông.`,
    goal: `có một ${k("granary")} hoặc ${k("smokehouse")}`
  },
  tools: {
    action: `Trong bảng ${tool("town")}, mục hàng hóa và giao thương, đặt mua ${g("tools")}.`,
    why: `Các xưởng thường xuyên dùng hết ${g("tools")}. Chỉ ${k("smithy")} mới rèn được dụng cụ, nhưng phải có 10 thị dân mới mở khóa.`,
    goal: `thị trấn đặt mua ${g("tools")}, hoặc có một ${k("smithy")}`
  },
  forester: {
    action: `Xây ${k("forester")} cạnh ${k("lumberjack")}.`,
    why: `Cây quanh ${k("lumberjack")} sắp hết. Xây ${k("forester")} để trồng cây mới bù lại.`,
    goal: `có một ${k("forester")}`
  },
  firewatch: {
    action: `Xây ${k("firewatch")} ven đường giữa khu dân cư.`,
    why: `Nhà gỗ dễ bắt lửa và cháy lan sang nhà bên. Lính canh giúp phòng cháy, còn lính cứu hỏa dập lửa. Xem nguy cơ cháy trên ${map("fire")}.`,
    goal: `có một ${k("firewatch")}`
  },
  builder: {
    action: `Xây ${k("builder")} gần các công trình đã xuống cấp.`,
    why: `Công trình xuống cấp chỉ đạt một nửa công suất và có thể đổ sập. Thợ xây dùng ${g("planks")} và ${g("stone")} để tu sửa dọc đường. Xem ${map("condition")} để tìm nơi cần sửa.`,
    goal: `có một ${k("builder")}`
  },
  market: {
    action: `Xây ${k("market")} giữa khu nhà ở xa tòa thị chính nhất.`,
    why: `Người phát hàng của tòa thị chính chỉ đi 20 ô đường nên một số nhà không nhận được thực phẩm. Xây ${k("market")} để giao hàng đến các nhà ở xa.`,
    goal: `có một ${k("market")}`
  },
  markethall: {
    action: `${Tap} vào ${k("market")} dưới mũi tên vàng rồi chọn nâng cấp lên ${marketHall} trong bảng thông tin.`,
    why: `Một số nhà vẫn nằm ngoài phạm vi phát thực phẩm. Người phát hàng của ${marketHall} đi xa hơn và thường xuyên hơn mà bạn không phải trả phí bảo trì cho một ${k("market")} thứ hai.`,
    goal: `có một ${marketHall}`
  },
  street: {
    action: `Để nâng độ hấp dẫn của phố lên 5, hãy thêm ${k("chapel")}, ${k("market")} hoặc công viên gần đây và đặt xưởng ở xa.`,
    why: `Nhà đã đủ ${g("bread")}, ${g("cloth")} và tín ngưỡng, nhưng thị dân chỉ sống trên phố đẹp. Xem điểm từng phố trên ${map("appeal")}.`,
    goal: "một căn nhà trên phố đẹp đón thị dân"
  },
  carpenter: {
    action: `Xây ${k("carpenter")} để đóng ${g("furniture")} từ ${g("planks")}.`,
    why: `Cần hai món ${g("furniture")} để nâng cấp lên nhà phố cho phú hộ. Sau đó, thỉnh thoảng ${k("market")} phải giao thêm một món để nhà giữ được cấp. Nhà phố có đông người ở nhất và đóng thuế cao nhất.`,
    goal: `có một ${k("carpenter")}`
  },
  healer: {
    action: `Xây ${k("healer")} ven đường giữa khu dân cư.`,
    why: `Bệnh đang lây lan. Nhà có người bệnh chỉ đón được một nửa số cư dân. Thầy thuốc của ${k("healer")} sẽ đến chữa bệnh. Xem nguy cơ lây bệnh trên ${map("health")}.`,
    goal: `có một ${k("healer")}`
  },
  watchhouse: {
    action: `Xây ${k("watchhouse")} ven đường giữa khu dân cư.`,
    why: `Phố tồi tàn, nhà thưa người và tín nhiệm thấp khiến trộm cắp gia tăng. Lính tuần tra giúp giữ trật tự. Xem nguy cơ trộm cắp trên ${map("order")}.`,
    goal: `có một ${k("watchhouse")}`
  },
  trade: {
    action: `Trong bảng ${tool("town")}, vào mục hàng hóa và giao thương để bán hàng dư hoặc mua hàng thiếu.`,
    why: "Thị trấn chỉ giao thương khi bạn cho phép. Bán hàng dư là cách để kiếm thêm xu.",
    goal: "thị trấn bắt đầu mua hoặc bán hàng"
  },
  taxes: {
    action: `Tăng nhẹ mức thuế trong bảng ${tool("town")}.`,
    why: "Dân đang hài lòng nhưng ngân khố hao hụt. Tín nhiệm đủ cao để bạn tăng thuế một chút. Thuế trên 125% sẽ gây bất mãn kéo dài.",
    goal: "thay đổi mức thuế"
  },
  smithy: {
    action: `Xây ${k("mine")} cạnh khối đá sẫm có vân gỉ sắt, rồi xây ${k("smithy")}.`,
    why: `${g("tools", "Dụng cụ")} sắp hết mà xưởng nào cũng cần dùng. Tại ${k("mine")}, thợ đào ${g("ore")} để ${k("smithy")} rèn thành ${g("tools")}.`,
    goal: `có một ${k("mine")} và một ${k("smithy")}`
  }
} satisfies Record<GuideStepId, Step>

/** Trạng thái chờ sau khi thị trưởng đã thao tác xong phần của mình. */
const waiting = {
  homesNoPlanks: () => `Các căn nhà đang chờ ${g("planks")}, nhưng kho đã hết.`,
  homesRising: () => `Thợ xây đang chuyển ${g("planks")} từ kho đến dựng nhà mới. Di dân sẽ dọn vào ngay khi nhà xây xong. Dùng nút ${tool("speed")} để tăng tốc.`,
  siteNoPlanks: () => `Kho đã hết ${g("planks")} nên công trường phải chờ. Hãy bán hàng hoặc mua ${g("planks")} trong bảng ${tool("town")}.`,
  siteRising: () => `Phu khuân vác đang chuyển ${g("planks")} và ${g("stone")} từ kho đến công trường cho thợ xây. Dùng nút ${tool("speed")} để tăng tốc.`,
  homesLaid: () => "Đã đặt đủ mười nền nhà. Thợ xây đang dựng nhà."
} satisfies Wording<GuideWaiting>

/** Lý do chưa thể xây công trình trong bước hướng dẫn. */
const locked = {
  residents: (l) => `Cần ${l.needs} cư dân để mở khóa ${k(l.kind)} (hiện có ${l.now}). Hãy dựng thêm ${tool("homes")} và đảm bảo đủ thực phẩm.`,
  citizens: (l) => `Cần ${l.needs} thị dân để mở khóa ${k(l.kind)} (hiện có ${l.now}).`,
  coins: (l) => `Hãy dành dụm ${l.cost} xu để xây ${k(l.kind)} (hiện có ${l.now}). Nhà dân đóng thuế mỗi phút.`
} satisfies Wording<GuideLocked>

/** Bước kế tiếp sắp xuất hiện khi thị trấn chạm ngưỡng cần thiết. */
const upcoming = {
  lumberjack: (s) => `Tiếp theo: ${k("lumberjack")} và ${k("sawmill")}, khi ${g("planks")} giảm xuống dưới ${s.below} (hiện có ${s.now}).`,
  sawmill: (s) => `Tiếp theo: ${k("sawmill")}, khi ${g("planks")} giảm xuống dưới ${s.below} (hiện có ${s.now}).`,
  quarry: (s) => `Tiếp theo: ${k("quarry")}, khi ${g("stone")} giảm xuống dưới ${s.below} (hiện có ${s.now}).`
} satisfies Wording<GuideSoon>

export const guide = { chapters, steps, waiting, locked, upcoming }
