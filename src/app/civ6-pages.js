import { mountPages } from "../../civilizacao_v6.ts"
import { kinds } from "../game/content/index.ts"

mountPages(kinds, () => window.__CIV6_TOWN)
