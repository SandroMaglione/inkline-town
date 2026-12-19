/**
 * Tiếng Việt cho toàn bộ giao diện trang (`ui/dom` và `app/browser.ts`):
 * nút bấm, tiêu đề, chú thích, hộp thoại, bảng thị trấn, màn hình lập ấp và bảng tổng kết.
 */
import { COMMUTE, home, mood, park, type Category, type GoodId, type GroundId, type KindId, type LandId, type PropId, type SizeId, type Tier, type WinterId } from "../../game/content/index.ts"
import type { Status } from "../../game/schema.ts"
import type { Trouble } from "../../platform/save.ts"
import type { Offered, ShareFailure } from "../../platform/share/client.ts"
import type { Panel } from "../../view/contracts.ts"
import * as token from "../token.ts"
import type { Wording } from "../wording.ts"
import { capital, count, grouping, signed } from "./grammar.ts"
import { built, goods, grounds, lands, names, props, sizes, tiers, winters } from "./nouns.ts"

const rank = (n: number) => names.rank(n)

interface ShortPlace {
  readonly title: string
  readonly assigned: number
  readonly needed: number
  readonly nobodyNear: boolean
}

const warning = (lead: string, text: string) => ({ lead, text })
const leave = (title: string, text: string, saveThen: string, without: string) => ({ title, text, saveThen, without })

export const page = {
  chips: {
    goTo: (id: KindId): string => `Đi tới ${built(id).noun.word}`,
    place: (id: KindId): string => `Xây ${built(id).noun.word}`,
    build: (id: KindId): string => `Xây ${built(id).noun.word}: ${built(id).blurb}`
  },
  ago: {
    now: "vừa xong",
    minutes: (n: number): string => `${n} phút trước`,
    hours: (n: number): string => `${n} giờ trước`,
    yesterday: "hôm qua",
    days: (n: number): string => `${n} ngày trước`
  },
  common: {
    close: "Đóng",
    closeEsc: "Đóng (Esc)",
    cancel: "Hủy",
    whatThisMeans: "Giải thích",
    showWhere: "Chỉ vị trí",
    dismiss: "Bỏ qua",
    coins: "xu"
  },

  // ── Bản đồ và công cụ ───────────────────────────────────────────────────

  map: {
    place: (id: KindId): string => {
      const what = built(id).noun.word
      return token.device(`Chạm vào vị trí đặt ${what}, rồi chạm lần nữa để xây`, `Bấm để đặt ${what} · Esc để hủy`)
    },
    layGround: (id: GroundId): string => {
      const what = grounds[id].noun.word
      return token.device(`Kéo thành hình chữ nhật để đặt ${what}, rồi chạm Xây`, `Kéo thành hình chữ nhật để đặt ${what} · Esc để hủy`)
    },
    furnish: (id: PropId): string => {
      const what = props[id].noun.word
      return token.device(`Chạm một ô công viên để đặt ${what}, rồi chạm lần nữa để xác nhận`, `Bấm vào ô công viên để đặt ${what} · Esc để hủy`)
    },
    tapAgain: { remove: "chạm lần nữa để dỡ bỏ", build: "chạm lần nữa để xây tại đây" },
    overlays: "Lớp bản đồ",
    stroke: { build: "Xây", cancel: "Hủy" }
  },
  toolbar: {
    town: { label: "thị trấn", title: `Mục tiêu, số liệu, thuế và giao thương của thị trấn ${token.key("T")}` },
    more: "Chia sẻ, hướng dẫn, lưu, tải, thị trấn mới",
    pause: "Nhấn phím cách để tạm dừng hoặc chơi tiếp",
    runAt: (speed: string, key: string): string => `Chơi ở tốc độ ${speed} ${token.key(key)}`,
    cycle: "Đổi tốc độ: 1×, 2×, 4×",
    run: "Chơi tiếp",
    pauseNow: "Tạm dừng",
    runAtLast: (last: number): string => `Chơi ở tốc độ ${last}×`
  },
  mapViews: {
    title: "lớp bản đồ",
    help: "Chọn một lớp màu để xem khu vực nào đang gặp vấn đề. Nhấn lại phím hoặc bấm lại vào lớp đó để ẩn.",
    show: (label: string, key: string): string => `Hiện lớp ${label} trên bản đồ ${token.key(key)} · nhấn lại để ẩn`
  },
  system: {
    share: { label: "chia sẻ", tip: "Chia sẻ ảnh thị trấn hoặc liên kết để ai cũng có thể xem và chơi tiếp" },
    guide: {
      label: "hướng dẫn",
      tip: "Bật hoặc tắt hướng dẫn về bước tiếp theo và lý do nên làm",
      turnOn: "Bật lại hướng dẫn để xem bước tiếp theo và lý do ở đầu bảng tin",
      turnOff: "Tắt hướng dẫn"
    },
    language: { label: "ngôn ngữ", tip: "Chọn ngôn ngữ trò chơi" },
    save: { label: "lưu", tip: "Lưu thị trấn trong trình duyệt này. Trò chơi cũng tự lưu hai phút một lần." },
    load: { label: "tải", tip: "Tải bản lưu gần nhất, kể cả bản tự động lưu" },
    newTown: { label: "thị trấn mới", tip: "Lập thị trấn mới trên vùng đất mới" },
    recentre: { label: "về giữa", tip: "Quay lại góc nhìn và vị trí trung tâm ban đầu" },
    leave: {
      load: leave("tải bản lưu mới nhất?", "Bản lưu mới nhất (thủ công hoặc tự động) sẽ thay thế thị trấn hiện tại.", "Lưu rồi tải", "Tải mà không lưu"),
      newTown: leave("lập thị trấn mới?", "Thị trấn hiện tại sẽ mất vĩnh viễn nếu không lưu lại trước.", "Lưu rồi chọn đất mới", "Chọn đất mới mà không lưu"),
      stay: "Chơi tiếp"
    }
  },
  camera: {
    label: "Góc nhìn bản đồ",
    pan: { label: "Lia", title: "Kéo để di chuyển bản đồ. Khi dùng công cụ đường, lát đá, nhà ở hoặc nền công viên, kéo để xây." },
    rotate: { label: "Xoay", title: "Kéo để xoay góc nhìn thay vì đặt công trình. Kéo chuột phải cũng xoay được, phím Q và E xoay 1/8 vòng." },
    zoomOut: "Thu nhỏ",
    zoom: "Thu phóng góc nhìn",
    zoomIn: "Phóng to",
    reset: { label: "Đặt lại góc nhìn", title: "Trở về góc nhìn và vị trí ban đầu (Home)" }
  },
  language: {
    current: (name: string): string => `${name} (đang dùng)`,
    notKept: "Trình duyệt không lưu được lựa chọn nên trò chơi vẫn dùng ngôn ngữ hiện tại"
  },
  credit: {
    typeonce: "Typeonce Games: các trò chơi khác từ tác giả Inkline Town",
    ritmo: "ritmo trên GitHub: bộ máy ECS tạo nên Inkline Town",
    madeWith: "Tạo bằng",
    madeBy: "Do Typeonce phát triển",
    newTab: (label: string): string => `${label} (mở trong thẻ mới)`
  },

  // ── Thanh trạng thái (HUD) ──────────────────────────────────────────────

  hud: {
    goods: {
      wood: "trại tiều phu đốn gỗ để xưởng cưa xẻ thành ván gỗ",
      planks: "xưởng cưa xẻ từ gỗ, dùng để xây nhà và công trình",
      stone: "dùng để xây dựng và lát đường. Các khối đá quanh mỏ đá sẽ dần cạn",
      ore: "chỉ dùng để làm dụng cụ. Khi có 10 thị dân, bạn có thể xây mỏ quặng cạnh vỉa màu đỏ gỉ và chế tạo dụng cụ ở lò rèn",
      tools: "dùng để xây dựng và sản xuất. Tùy xưởng, cứ 50 hoặc 60 lượt làm việc sẽ hỏng một dụng cụ. Có thể rèn ở lò rèn hoặc đặt mua",
      fish: "thực phẩm cho di dân, đánh bắt tại bến cá ven nước. Cá để trong kho khoảng 3 phút sẽ hỏng",
      smoked: "cá được chế biến tại lò hun khói để giữ được suốt mùa đông",
      wheat: "nông trại trồng lúa mì để cối xay nghiền thành bột mì. Lúa không mọc vào mùa đông",
      flour: "cối xay cung cấp bột mì cho tiệm bánh để làm bánh mì",
      bread: "thị dân cần bánh mì, còn nhà di dân có bánh mì đóng thuế gấp rưỡi. Bánh để trong kho khoảng 5 phút sẽ hỏng",
      wool: "trại cừu cung cấp len cho xưởng dệt để làm vải",
      cloth: "thị dân cần vải. Chợ chỉ giao vải đến các phố có độ hấp dẫn từ 5 trở lên",
      furniture: "xưởng mộc dùng ván gỗ đóng đồ nội thất cho phú hộ. Chợ chỉ giao đến những con phố đủ đẹp để xây nhà phố"
    } satisfies Record<GoodId, string>,
    good: (name: string, help: string): string => `${name}: ${help}`,
    goodFlow: (f: { readonly made: number; readonly used: number; readonly traded: number; readonly stock: number; readonly elsewhere: number }): string =>
      `Phút vừa qua: sản xuất ${f.made}, dùng ${f.used}${f.traded !== 0 ? `, ${f.traded > 0 ? "mua" : "bán"} ${Math.abs(f.traded)}` : ""}. ${f.stock} trong kho, ${f.elsewhere} lưu thông trong thị trấn (ở xưởng, chợ và đang vận chuyển).`,
    stock: "Hàng hóa trong kho thị trấn và xu hướng tăng/giảm · bấm để xem chi tiết sản xuất và tiêu thụ",
    goodsChip: "Hàng hóa trong kho",
    folk: `Mở bảng thị trấn để xem số liệu, mục tiêu và các tùy chọn ${token.key("T")}`,
    treasury: {
      plain: "Số xu trong ngân khố và mức thu/chi mỗi phút theo tỷ lệ hiện tại · bấm để xem biến động phút vừa qua",
      counted: (f: { readonly change: number; readonly made: number; readonly used: number; readonly traded: number; readonly net: number }): string =>
        `Xu trong ngân khố · bấm để xem phút vừa qua\nPhút vừa qua: ${signed(f.change)} (thu ${f.made}, chi ${f.used}${f.traded !== 0 ? `, giao thương ${signed(f.traded)}` : ""})\nTheo mức thu chi hiện tại: ${signed(f.net)}/phút (thuế, giao thương, bảo trì, hành chính)`
    },
    clock: {
      paused: "tạm dừng",
      year: (year: number, until: string): string => `năm ${year} · ${until}`,
      winter: (severity: WinterId, spring: string): string => `đông ${winters[severity]} · xuân sau ${spring}`,
      winterIn: (left: string, coming: WinterId): string => `đông sau ${left} (${winters[coming]})`,
      noMoreWinters: "không còn mùa đông trong nhiệm kỳ này",
      title: (c: { readonly winter: boolean; readonly coming: WinterId | null; readonly after: WinterId | null; readonly fishing: Readonly<Record<WinterId, number>> }): string =>
        `${c.winter ? "Mùa đông, lúa ngừng mọc, đánh bắt chậm lại và dân ăn nhiều hơn" : "Thời gian còn lại của nhiệm kỳ"}\nDự báo mùa đông tới (${c.coming === null ? "sau nhiệm kỳ này" : winters[c.coming]}) và mùa đông kế tiếp (${c.after === null ? "sau nhiệm kỳ này" : winters[c.after]}).\nSản lượng đánh bắt đạt ${c.fishing.mild}% khi mùa đông ôn hòa và ${c.fishing.normal}% khi bình thường. Mùa đông khắc nghiệt dài gấp rưỡi, sản lượng chỉ còn ${c.fishing.hard}% và việc đốt lửa sưởi ấm làm tăng nguy cơ cháy.`
    },
    approval: "tín nhiệm",
    settlers: "di dân",
    citizens: "thị dân",
    burghers: (n: number): string => `${n} phú hộ`,
    jobs: {
      short: (n: number): string => `thiếu ${n} · bấm`,
      filled: "đủ nhân công",
      filledTitle: `Số người đang làm trên tổng nhu cầu: mọi nơi làm việc đều đủ người. Cư dân đi làm xa tối đa ${COMMUTE} ô đường.`,
      shortTitle: (n: number, places: ReadonlyArray<ShortPlace>): string =>
        `Số người đang làm trên tổng nhu cầu. Có ${n} nơi thiếu nhân công: ${places.map((w) => `${w.title} ${w.assigned}/${w.needed}${w.nobodyNear ? ` (không có nhà trong ${COMMUTE} ô đường)` : ""}`).join(", ")}. Bấm để đi tới từng nơi.`
    },
    flow: {
      counting: "Đang thống kê hàng hóa của thị trấn: số liệu đầu tiên sẽ có sau nửa phút…",
      made: { label: "sản xuất", title: "Sản lượng từ các xưởng và trạm khai thác trong phút vừa qua" },
      used: { label: "tiêu thụ", title: "Đã ăn, chế biến, xây dựng, bị hỏng hoặc gửi đi trong phút vừa qua" },
      traded: { label: "giao thương", title: "Mua vào (+) hoặc bán ra (−) trong phút vừa qua" },
      storage: { label: "trong kho", title: "Đang lưu tại tòa thị chính, nhà kho và kho lương" },
      about: { label: "lưu thông", title: "Trong xưởng, chợ, giỏ của người phát hàng và thùng của phu khuân vác" }
    },
    crown: {
      asks: (amount: string, good: string): string => `Hoàng gia yêu cầu ${amount} ${good}`,
      inStore: (n: number): string => `kho có ${n}`,
      terms: (inStore: string, due: string, reward: string): string => `${inStore} · còn ${due} · ${reward}`,
      reward: (coins: number): string => `+${coins} xu`,
      send: "gửi",
      sendTitle: (good: GoodId, amount: number, reward: number): string => `Gửi ${count(amount, goods[good])} cho Hoàng gia để nhận ${reward} xu`,
      notEnough: (good: GoodId): string => `Kho chưa đủ ${goods[good].word}`
    },
    warnings: {
      bankruptIn: (left: string) => warning("Đang nợ:", `phá sản sau ${left} nếu ngân khố không hồi phục`),
      debt: warning("Đang nợ:", "không đủ tiền trả lương"),
      revoltIn: (left: string) => warning("Bất bình:", `dân chúng sẽ phế truất thị trưởng sau ${left}`),
      restless: warning("Bất ổn:", "tín nhiệm đang giảm về ngưỡng bạo loạn"),
      emptying: warning("Thưa dân:", "cư dân đang rời bỏ thị trấn"),
      patience: (streak: number) => warning("Hoàng gia sắp hết kiên nhẫn:", `đã lỡ ${streak} yêu cầu liên tiếp, lỡ thêm một lần sẽ bị bãi nhiệm`),
      rises: (to: number, left: string) => warning("Đạt đủ mục tiêu:", `thị trấn lên cấp ${rank(to)} sau ${left}`)
    }
  },

  // ── Bảng tin & Hướng dẫn (Ticker) ───────────────────────────────────────

  ticker: {
    bulb: "Hướng dẫn và các việc cần chú ý ngay",
    tucked: "Hướng dẫn nằm trong biểu tượng bóng đèn ở góc trên phải",
    guideOff: "Đã tắt hướng dẫn · bật lại ở nút góc dưới phải",
    ago: {
      now: "vừa xong",
      seconds: (n: number): string => `${n} giây trước`,
      minutes: (n: number): string => `${n} phút trước`
    },
    guide: (chapter: string): string => `hướng dẫn · ${chapter}`,
    step: (at: number, of: number): string => `bước ${at}/${of}`,
    firstSteps: "Những bước đầu xây dựng thị trấn mới",
    hide: "tắt hướng dẫn",
    hideTitle: "Tắt hướng dẫn (có thể bật lại bằng nút hướng dẫn ở góc dưới phải)",
    doneWhen: (goal: string): string => `hoàn thành khi ${goal}`,
    skip: "Bỏ qua bước này",
    tuck: "Thu gọn: hướng dẫn vẫn nằm trong bóng đèn ở góc trên phải",
    now: "hiện tại",
    lately: "gần đây"
  },

  // ── Các bảng điều khiển ─────────────────────────────────────────────────

  town: {
    title: "thị trấn",
    sub: (c: { readonly size: SizeId; readonly land: LandId; readonly rank: number; readonly term: number; readonly minutes: number }): string =>
      `đất ${sizes[c.size]}, ${lands[c.land].name} · cấp ${rank(c.rank)} · nhiệm kỳ ${c.term}, ${c.minutes} phút`,
    seed: (seed: number): string => `mã bản đồ ${seed}`,
    goals: {
      title: "mục tiêu",
      help: "Từ ấp, bạn có thể lên cấp làng, thị trấn rồi thành phố. Đạt cùng lúc mọi mục tiêu của cấp tiếp theo và giữ vững trong hai phút để thăng cấp và nhận xu từ Hoàng gia. Bạn có thể chơi tiếp mà không lo mất cấp đã đạt.",
      top: (now: number): string => `${capital(rank(now))} là cấp cao nhất. Hãy giữ vững qua từng nhiệm kỳ.`,
      holding: (now: number, left: string): string => `Đã đạt tất cả: giữ vững thêm ${left} để ${rank(now)} lên cấp ${rank(now + 1)}.`,
      toward: (now: number): string => `Hiện là ${rank(now)}: đạt các mục tiêu sau để lên cấp ${rank(now + 1)}.`
    },
    approval: {
      title: "tín nhiệm",
      help: "Tín nhiệm càng cao, mỗi nhà càng có nhiều người ở. Nếu tín nhiệm ở mức −50 suốt hai phút, dân chúng sẽ phế truất thị trưởng.",
      heading: "hiện tại → xu hướng"
    },
    treasury: {
      title: "ngân khố",
      help: "Các khoản thu chi tính bằng xu mỗi phút. Chỉ nhà đủ ăn mới đóng thuế, và càng nhiều nhu cầu được đáp ứng thì thuế càng cao. Phí hành chính tính theo từng nhà và tăng nhanh hơn quy mô thị trấn. Khi thị trấn lớn, thuế từ một nhà di dân mới chỉ vừa đủ bù chi phí. Với cùng chi phí, nhà thị dân có số người ở gấp đôi, nhà phố gấp ba. Nợ liên tục ba phút sẽ phá sản.",
      taxes: "thuế",
      supplied: "nếu mọi nhà được đáp ứng đủ nhu cầu",
      trade: "giao thương",
      upkeep: "bảo trì",
      admin: "hành chính",
      net: "mỗi phút",
      netCoins: (n: number): string => `${signed(n)} xu`,
      leftOnTable: (gap: number): string => `có thể thu thêm ${gap} xu/phút. Nhà đói không đóng thuế, nhà di dân có bánh mì đóng gấp rưỡi, nhà trên phố đẹp đóng thêm 1/4`
    },
    taxes: {
      title: "mức thuế",
      help: `Giảm thuế giúp tăng tín nhiệm, tăng thuế làm giảm tín nhiệm tùy theo tỷ lệ dân số từng tầng lớp. Khi thuế vượt 100%, một số cư dân rời đi, di dân đi trước thị dân. Tăng thuế chưa chắc đã tăng thu. Dòng bên dưới ước tính số thu ở từng mức khi dân số ổn định. Thuế trên ${mood.grudge.above}% gây bất mãn kéo dài cả khi bạn đã hạ thuế.`,
      slider: "Kéo để chỉnh mức thuế, bấm đúp để về mức chuẩn 100%",
      effect: (sway: number, grudge: boolean): string =>
        `${sway === 0 ? "mức thuế chuẩn" : `${signed(sway)} tín nhiệm`}${grudge ? " · bất mãn tích tụ khi giữ mức cao này và tan rất chậm" : ""}`,
      outlook: (steps: ReadonlyArray<{ readonly rate: number; readonly taxes: number }>, best: number): string =>
        `thuế/phút khi ổn định: ${steps.map((o) => `${o.rate}% ${o.taxes}`).join(" · ")} · cao nhất ở ${best}%`,
      outlookTitle: "Ước tính thuế mỗi phút từ mọi căn nhà nếu giữ mức này đến khi ổn định: cư dân rời đi trên mức 100% và tín nhiệm thay đổi theo thuế"
    },
    people: {
      title: "dân cư",
      settlers: "di dân",
      citizens: "thị dân",
      burghers: "trong đó, phú hộ",
      homes: "nhà ở",
      jobs: "việc làm",
      jobsOf: (employed: number, jobs: number): string => `${employed}/${jobs}`,
      staffed: "mọi nơi làm việc đều đủ nhân công",
      short: (n: number, places: ReadonlyArray<ShortPlace>, more: boolean): string =>
        `${n} nơi thiếu nhân công: ${places.map((w) => `${w.title} ${w.assigned}/${w.needed}${w.nobodyNear ? " (không có nhà trong tầm)" : ""}`).join(", ")}${more ? ", …" : ""} · bấm bộ đếm việc làm để xem`
    },
    needs: {
      title: "nhu cầu của hộ dân",
      help: "Nhà đói không đóng thuế. Di dân cần cá, cá hun khói hoặc bánh mì từ chợ. Nhà di dân có bánh mì đóng thuế gấp rưỡi. Mỗi lượt phát, cứ 4 cư dân cần 1 con cá hoặc 1 ổ bánh mì. Nhà thị dân ăn gấp đôi nhà di dân, nhà phố ăn gấp ba. Thị dân và phú hộ cần bánh mì, vải và tín ngưỡng. Phú hộ còn cần đồ nội thất từ xưởng mộc. Độ hấp dẫn của phố phải đạt 5 để nhận vải và 12 để nhận đồ nội thất. Cá hỏng sau khoảng 3 phút, bánh mì sau 5 phút. Kho lương giữ cả hai lâu gấp 5 lần.",
      larder: "thực phẩm trong kho",
      eaten: "đã ăn · đã hỏng trong phút qua",
      trouble: "nhà có người bệnh · nhà đang cháy"
    },
    crown: {
      title: "Hoàng gia",
      help: "Giao hàng đúng hạn cho Hoàng gia để nhận xu. Trễ hạn sẽ bị phạt tiền và giảm tín nhiệm trong một thời gian. Nếu bỏ lỡ quá nhiều yêu cầu liên tiếp, thị trưởng sẽ bị bãi nhiệm.",
      tally: "đáp ứng · bỏ lỡ",
      wants: (what: string, left: string, reward: string): string => `Cần ${what} · còn ${left} · ${reward}`,
      what: (good: GoodId, amount: number): string => count(amount, goods[good]),
      reward: (coins: number): string => `+${coins} xu`,
      next: (left: string, patience: number): string => `Yêu cầu tiếp theo sau ${left} · lỡ ${patience} lần liên tiếp sẽ kết thúc nhiệm kỳ`
    },
    trade: {
      title: "hàng hóa và giao thương",
      help: "Cứ vài giây, thương nhân lại ghé qua. Kéo sang trái để bán phần vượt mức dự trữ, sang phải để mua cho đủ mức đó với giá gấp rưỡi, đưa về giữa để ngừng giao dịch. Kéo càng xa, mỗi chuyến giao dịch càng nhiều. Bán làm giá giảm, mua làm giá tăng nhanh gấp ba. Khi đã tăng, giá giảm rất chậm nên nếu phải mua thực phẩm cho cả thị trấn, chi phí sẽ tăng từng phút.",
      keep: "mức dự trữ kho",
      keepTitle: "Lượng hàng tối thiểu thị trấn giữ lại: chỉ bán phần vượt mức này và chỉ mua cho đủ mức này",
      keepNote: "mỗi loại hàng: chỉ bán khi vượt mức này, chỉ mua tới mức này",
      deal: (good: GoodId): string => `Kéo sang trái để bán ${goods[good].word}, sang phải để mua. Kéo càng xa, mỗi chuyến giao dịch càng nhiều. Bấm đúp để ngừng giao dịch.`,
      none: "không giao dịch",
      sell: (most: number): string => `bán ≤${most}/phút`,
      buy: (most: number): string => `mua ≤${most}/phút`,
      price: (coins: number, percent: number | null): string => `${grouping(coins)} xu${percent === null ? "" : ` (${percent}%)`}`,
      asks: "giá bán của thương nhân",
      pays: "giá thương nhân thu mua"
    },
    chronicle: "biên niên sử"
  },
  build: {
    title: "xây dựng",
    sub: token.device("Chọn công trình rồi chạm lên bản đồ để đặt", "Chọn công trình rồi bấm lên bản đồ · Esc để hủy"),
    categories: { storage: "kho bãi", gathering: "khai thác", crafts: "thủ công", food: "thực phẩm", services: "dịch vụ" } satisfies Record<Category, string>,
    cost: "chi phí",
    does: "công dụng",
    needsResidents: (n: number): string => `cần ${n} cư dân`,
    needsCitizens: (n: number): string => `cần ${n} thị dân`,
    recipe: (r: { readonly input: GoodId | null; readonly inputs: number; readonly output: GoodId; readonly batch: number; readonly seconds: number }): string =>
      `${r.input ? `chuyển ${count(r.inputs, goods[r.input])} thành ${count(r.batch, goods[r.output])}` : `sản xuất ${count(r.batch, goods[r.output])}`} mỗi ${grouping(r.seconds)} giây`,
    serves: (range: number): string => `phục vụ các nhà trong phạm vi ${range} ô đường tính từ cửa`,
    holds: (cap: number, keeps: number | null): string => `chứa tối đa ${cap} mỗi loại hàng${keeps === null ? "" : `, giữ thực phẩm lâu gấp ${keeps} lần`}`,
    crew: (workers: number, tier: Tier): string => `cần ${workers} ${tiers[tier].people} sống trong phạm vi ${COMMUTE} ô đường`,
    appeal: (value: number, reach: number): string => `độ hấp dẫn ${signed(value)} trong phạm vi ${reach} ô${value < 0 ? ", nên xây xa khu dân cư" : ", có lợi cho nhà dân"}`,
    upkeep: "bảo trì: số xu mỗi phút khi hoạt động (giảm còn 1/4 khi tạm dừng)",
    option: (id: KindId, k: { readonly workers: number; readonly citizens: boolean; readonly range: number | null; readonly appeal: { readonly value: number; readonly reach: number } | null; readonly upkeep: number }): string =>
      `${names.kind.title(id)}: ${built(id).blurb}${k.workers > 0 ? ` · ${k.workers} ${k.citizens ? "thị dân" : "di dân"} trong phạm vi ${COMMUTE} ô đường` : ""}${k.range === null ? "" : ` · phạm vi phục vụ ${k.range} ô đường`}${k.appeal ? ` · độ hấp dẫn ${signed(k.appeal.value)} lan ${k.appeal.reach} ô` : ""} · ${k.upkeep} xu/phút`,
    parks: {
      title: "công viên",
      help: `Đặt nền rồi bố trí tiện ích. Các ô nền liền kề tạo thành một công viên. Càng nhiều tiện ích, phố xung quanh càng hấp dẫn (thị dân cần ${home.tiers[2].appeal} điểm, nhà phố cần ${home.tiers[3].appeal} điểm). Cứ ${park.cellsPerProp} ô nền được tính một tiện ích. Nơi có nhiều công viên cùng ảnh hưởng, công viên đẹp nhất được tính đủ điểm.`,
      ground: "nền · kéo hình chữ nhật",
      furnishings: "tiện ích · bấm vào ô công viên",
      beauty: "vẻ đẹp cộng thêm cho công viên",
      upkeep: "phí bảo trì, xu mỗi phút",
      piece: (name: string, blurb: string, p: { readonly beauty: number; readonly upkeep: number; readonly ground: boolean }): string =>
        `${name} · ${blurb} · vẻ đẹp +${grouping(p.beauty)}${p.ground ? " mỗi ô" : ""} · ${grouping(p.upkeep)} xu/phút`
    }
  },
  selection: {
    park: "công viên",
    ruin: "phế tích",
    home: {
      1: "di dân sống tại đây và làm các công việc phổ thông",
      2: "thị dân sống tại đây, làm việc có tay nghề và đóng thuế gấp đôi",
      3: "phú hộ sống tại đây và đóng mức thuế cao nhất"
    } satisfies Record<Tier, string>,
    aboutRuin: "dùng công cụ phá dỡ để dọn sạch lô đất",
    aboutPark: "mọi ô nền liền kề tạo thành công viên này: mở rộng thêm hoặc đặt tiện ích để làm đẹp các con phố xung quanh",
    status: "trạng thái",
    statuses: {
      building: "đang xây",
      idle: "nhàn rỗi",
      working: "đang hoạt động",
      starved: "thiếu nguyên liệu",
      blocked: "đầy kho",
      unstaffed: "thiếu nhân công",
      unconnected: "chưa nối đường",
      paused: "tạm dừng"
    } satisfies Record<Status, string>,
    causes: { burnt: "cháy rụi", collapsed: "đổ sập", derelict: "hoang phế" } satisfies Record<Extract<Panel, { readonly type: "ruin" }>["cause"], string>,
    parkWorth: (value: number, reach: number): string => `${signed(value)} lan tới ${reach} ô`,
    whatMakesIt: "yếu tố ảnh hưởng",
    whatIsLeft: "tình trạng phế tích",
    pause: "Tạm dừng",
    resume: "Hoạt động trở lại",
    pauseTitle: "Công trình tạm dừng không dùng nhân công và chỉ tốn 1/4 phí bảo trì",
    closeHome: "Đóng cửa nhà",
    reopenHome: "Mở lại nhà",
    closeTitle: "Nhà đóng cửa để trống: không đóng thuế và không tốn phí hành chính. Mở lại để di dân dọn vào.",
    remove: "Phá dỡ"
  },
  upgrade: {
    title: (id: KindId, to: number): string => `nâng cấp lên ${built(id, to).noun.word}`,
    begin: (id: KindId, to: number): string => `Khởi công ${built(id, to).noun.word}`,
    needed: (why: string): string => `cần lúc này: ${why}`,
    notNeeded: "chưa cần thiết lúc này: mũi tên vàng sẽ hiện khi cần",
    pay: "chi phí",
    get: "nhận được",
    now: "trả ngay khi khởi công",
    price: (coins: number): string => token.coins(coins),
    short: (coins: number): string => `thiếu ${token.coins(coins)}`,
    later: "vật liệu chuyển sau",
    lacks: (lacking: ReadonlyArray<{ readonly good: GoodId; readonly count: number }>): string =>
      `kho còn thiếu ${lacking.map((l) => token.amount(l.good, l.count)).join(", ")}: công trình sẽ chờ đủ hàng`,
    fromStore: "lấy từ kho: thi công ngay khi vật liệu được chuyển tới",
    upkeepAfter: "bảo trì sau nâng cấp",
    goesOn: "công trình vẫn hoạt động trong lúc nâng cấp. Giàn giáo sẽ được dựng trong khuôn viên"
  },

  // ── Các màn hình hộp thoại ──────────────────────────────────────────────

  charter: {
    by: "tác giả",
    sub: "Chọn vùng đất và phát triển thị trấn để đạt mục tiêu trước khi hết nhiệm kỳ.",
    land: {
      title: "vùng đất",
      note: (residents: string, income: string): string => `cấp thị trấn cần ${residents}${income}`,
      residents: (n: number): string => `${n} cư dân`,
      income: (coins: number): string => `+${coins}/phút`,
      tip: (residents: number, income: number): string => `Cấp thị trấn cần ${residents} cư dân và thu nhập ${income} xu/phút. Cấp làng yêu cầu ít hơn, cấp thành phố nhiều hơn.`
    },
    term: {
      title: "nhiệm kỳ",
      label: (minutes: number): string => `${minutes} phút`,
      years: (years: number, minutes: number): string => `${years} năm × ${minutes} phút`,
      winters: (n: number): string => `${n} mùa đông`,
      tip: (minutes: number, years: number): string => `${minutes} phút ở tốc độ 1×, tương ứng với ${years} năm. Từ năm thứ hai, mỗi năm đều có mùa đông vào cuối năm.`
    },
    richness: {
      title: "tài nguyên",
      coins: (n: number): string => `khởi đầu với ${grouping(n)} xu`
    },
    reroll: "↻ đổi bản đồ",
    rerollTitle: (seed: number): string => `Tạo vùng đất khác (mã hiện tại ${seed})`,
    cells: (n: number): string => `${grouping(n)} ô`,
    trees: (n: number): string => `${n} cây`,
    stone: (n: number): string => `${n} đá`,
    ore: (n: number): string => `${n} quặng`,
    start: "Bắt đầu mới",
    resume: "Chơi tiếp bản lưu",
    resumeTitle: (title: string, saved: string | null): string => `Chơi tiếp thị trấn đã lưu trong trình duyệt này: ${title}${saved === null ? "" : `, lưu ${saved}`}`
  },
  reckoning: {
    lost: "nhiệm kỳ thất bại · xem lý do",
    over: (term: number): string => `hết nhiệm kỳ ${term} · xem chi tiết`,
    title: (term: number, verdict: string): string => `hết nhiệm kỳ ${term}: ${verdict}`,
    verdict: { unrooted: "thị trấn chưa kịp bén rễ", flourishing: "phồn thịnh", holding: "đứng vững", declining: "suy giảm" },
    facts: {
      rank: "cấp bậc",
      minutes: "số phút tại vị",
      residents: "cư dân",
      citizens: "thị dân · phú hộ",
      coins: "xu",
      approval: "tín nhiệm",
      crown: "yêu cầu đã đáp ứng · bỏ lỡ",
      score: "điểm số"
    },
    legend: "— cư dân (nét đứt: cấp kế tiếp) · xu · - - tín nhiệm · vùng tô màu là mùa đông",
    next: "Nhiệm kỳ tiếp theo",
    nextTitle: (minutes: number): string => `Điều hành thị trấn thêm ${minutes} phút, đón những mùa đông mới. Hoàng gia sẽ lại bắt đầu với những yêu cầu nhỏ.`,
    retire: "Từ nhiệm và lập thị trấn mới",
    found: "Lập thị trấn mới",
    look: "Ngắm lại thị trấn",
    share: "Chia sẻ thị trấn",
    shareTitle: "Ảnh chụp thị trấn kèm kết quả, hoặc liên kết ai cũng mở xem được"
  },
  card: {
    lost: (ended: string): string => capital(ended),
    over: (now: number, term: number, verdict: string): string => `Cấp ${rank(now)}: hết nhiệm kỳ ${term}, ${verdict}`,
    playing: (now: number, year: number, term: number): string => `Cấp ${rank(now)} · năm ${year} · nhiệm kỳ ${term}`,
    land: (size: SizeId, land: LandId, minutes: number): string => `Đất ${sizes[size]}, ${lands[land].name} · nhiệm kỳ ${minutes} phút`,
    residents: "cư dân",
    citizens: "thị dân",
    coins: "xu",
    approval: "tín nhiệm"
  },
  share: {
    title: "chia sẻ thị trấn",
    sub: "Đăng ảnh hoặc tạo liên kết để chia sẻ thị trấn. Người mở liên kết sẽ thấy thị trấn từ góc nhìn hiện tại của bạn và có thể chơi tiếp.",
    sharePicture: "Chia sẻ ảnh",
    savePicture: "Lưu ảnh",
    makeLink: "Tạo liên kết",
    making: "Đang tạo liên kết…",
    again: "Thử tạo lại liên kết",
    shareLink: "Chia sẻ liên kết",
    copyLink: "Sao chép liên kết",
    open: "Mở",
    noPicture: "Không thể tạo ảnh chụp",
    offered: {
      shared: () => "Đã chia sẻ",
      notShared: () => "Chưa chia sẻ",
      saved: (o) => `Đã lưu ảnh thành ${o.name}`,
      copied: () => "Đã sao chép liên kết",
      link: (o) => o.url
    } satisfies Wording<Offered>,
    failed: {
      unreachable: (f): string => (f.sending ? "Không kết nối được máy chủ để chia sẻ thị trấn" : "Không kết nối được máy chủ để mở thị trấn đó"),
      notFound: () => "Không tìm thấy thị trấn nào ở liên kết này (bản chia sẻ được giữ trong sáu tháng)",
      refused: (f) => `${f.sending ? "Không thể chia sẻ thị trấn" : "Không thể mở thị trấn đó"}: ${f.error ?? `máy chủ phản hồi ${f.status}`}`,
      unpacked: () => "Không thể đóng gói dữ liệu thị trấn"
    } satisfies Wording<ShareFailure>,
    notShared: "Không thể chia sẻ thị trấn",
    notOpened: "Không thể mở thị trấn đó"
  },
  visit: {
    shared: "thị trấn được chia sẻ",
    play: "Chơi tiếp từ đây",
    playTitle: "Tiếp quản thị trấn này: xây dựng, điều hành và tự động lưu trong trình duyệt này",
    yours: "Thị trấn đã thuộc về bạn và sẽ tự động lưu khi chơi",
    own: "Tự lập thị trấn riêng"
  },
  save: {
    notReady: "Chưa sẵn sàng",
    saved: "Đã lưu",
    title: (c: { readonly size: SizeId; readonly land: LandId; readonly year: number; readonly minutes: number }): string =>
      `đất ${sizes[c.size]}, ${lands[c.land].name} · năm ${c.year} · phút ${c.minutes}`,
    untitled: "một thị trấn",
    earlier: "bản lưu trước đó",
    loaded: (title: string): string => `Đã tải ${title}`,
    loadedAuto: (title: string): string => `Đã tải bản tự động lưu: ${title}`,
    trouble: {
      nothingSaved: (e): string => (e.auto ? "Chưa có bản tự động lưu" : "Chưa có bản lưu nào"),
      unreadable: () => "Không thể đọc bản lưu",
      wrongVersion: (e): string => (e.older ? "Bản lưu này thuộc phiên bản cũ hơn của trò chơi" : "Bản lưu này thuộc phiên bản mới hơn của trò chơi"),
      rejected: (e) => `Bản lưu không tương thích với trò chơi: ${e.reason}`,
      storageFailed: (e) => `Không thể lưu: ${e.reason}`,
      unsaveable: (e) => `Không thể lưu thị trấn: ${e.reason}`
    } satisfies Wording<Trouble>
  },
  signup: {
    label: "Trò chơi mới từ Typeonce Games",
    moment: { lead: "Mùa xuân năm 3.", text: "Thị trấn đã vượt qua mùa đông đầu tiên." },
    headline: "Chơi ngay khi Typeonce ra mắt trò chơi mới",
    body: "Typeonce Games là nhà phát triển Inkline Town. Để lại email để nhận trò chơi miễn phí tiếp theo ngay ngày ra mắt.",
    email: "Địa chỉ email",
    placeholder: "ban@example.com",
    submit: "Nhận trò chơi mới",
    keep: "Chơi tiếp",
    outcome: {
      ok: "Hãy kiểm tra hộp thư để xác nhận.",
      invalid_email: "Địa chỉ email có vẻ không hợp lệ.",
      rate_limited: "Thử quá nhiều lần. Vui lòng đợi một phút rồi thử lại.",
      unavailable: "Không gửi được lúc này. Vui lòng thử lại."
    }
  },
  loading: "đang vẽ thị trấn…",
  fatal: {
    start: (why: string): string => `Không thể khởi chạy thị trấn: ${why}`,
    frame: (delta: number): string => `Bước thời gian khung hình không hợp lệ: ${delta}`,
    stopped: "Thị trấn đã dừng do lỗi hệ thống.",
    loop: (field: string): string => `Tùy chọn vòng lặp cố định không hợp lệ: ${field}`
  }
}
