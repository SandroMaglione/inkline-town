/**
 * Ngữ pháp tiếng Việt: danh từ không chia số ít/số nhiều hay giống,
 * nhưng có thể kèm loại từ khi đếm ("3 căn nhà", "12 cư dân").
 *
 * Các bộ định dạng `Intl` được tạo sẵn một lần tại đây để tránh chi phí
 * khởi tạo lặp lại mỗi khung hình.
 */
const conjunction = new Intl.ListFormat("vi", { type: "conjunction" })
const disjunction = new Intl.ListFormat("vi", { type: "disjunction" })
const grouped = new Intl.NumberFormat("vi")

/** Một danh từ tiếng Việt: từ gốc và loại từ tùy chọn khi đếm. */
export interface Noun {
  readonly word: string
  readonly classifier: string
}

/** Tạo danh từ kèm loại từ (hoặc đếm trực tiếp nếu không truyền loại từ). */
export const noun = (word: string, classifier = ""): Noun => ({ word, classifier })

/** Đếm số lượng kèm loại từ: "3 căn nhà", "12 cư dân", "20 tấm ván gỗ". */
export const count = (n: number, word: Noun, shown = word.word): string =>
  word.classifier === "" ? `${n} ${shown}` : `${n} ${word.classifier} ${shown}`

/** Viết hoa chữ cái đầu câu theo quy tắc tiếng Việt. */
export const capital = (text: string): string => text.charAt(0).toLocaleUpperCase("vi") + text.slice(1)

/** "công viên, nhà nguyện và lát đá". */
export const and = (words: ReadonlyArray<string>): string => conjunction.format(words)
/** "công viên, nhà nguyện hoặc lát đá". */
export const or = (words: ReadonlyArray<string>): string => disjunction.format(words)
/** Định dạng số lớn theo tiếng Việt: "12.500". */
export const grouping = (n: number): string => grouped.format(n)
/** Số kèm dấu, dùng dấu trừ chuẩn: "+3", "−2", "0". */
export const signed = (n: number): string => `${n > 0 ? "+" : n < 0 ? "−" : ""}${grouping(Math.abs(n))}`
