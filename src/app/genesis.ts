import type { discover, Invention } from "../evolution/search.ts"
import type { Genome } from "../game/rules/delivery-program.ts"

const form = document.querySelector<HTMLFormElement>("#experiment")!
const button = document.querySelector<HTMLButtonElement>("#run")!
const status = document.querySelector("#status")!
const results = document.querySelector<HTMLElement>("#results")!
const summary = document.querySelector("#summary")!
const trials = document.querySelector("#trials")!
const picker = document.querySelector<HTMLSelectElement>("#invention")!
const lineage = document.querySelector("#lineage")!
const code = document.querySelector("#genome")!
const download = document.querySelector<HTMLButtonElement>("#download")!
const mechanisms: Record<Invention["mechanism"], string> = {
  generated: "geração inicial", inherited: "herança", mutated: "mutação", recombined: "recombinação"
}
const symbols = { add: "+", subtract: "−", multiply: "×", divide: "÷", min: "mín", max: "máx" }
const names = { demand: "demanda", urgency: "urgência", scarcity: "escassez", distance: "distância" }
type Report = ReturnType<typeof discover>
let report: Report | undefined

function expression(genome: Genome): string {
  if (genome.kind === "constant") return String(genome.value)
  if (genome.kind === "feature") return names[genome.name]
  const left = expression(genome.left)
  const right = expression(genome.right)
  const op = symbols[genome.op]
  return genome.op === "min" || genome.op === "max" ? `${op}(${left}, ${right})` : `(${left} ${op} ${right})`
}

function showInvention() {
  const invention = report?.registry.find(entry => entry.id === Number(picker.value))
  if (!invention) return
  const parents = invention.parents.length ? ` · Pais ${invention.parents.join(", ")}` : ""
  lineage.textContent = `Geração ${invention.generation} · ${mechanisms[invention.mechanism]}${parents} · Treino ${invention.trainingScore} pontos`
  code.textContent = expression(invention.genome)
}

function showReport(result: Report) {
  report = result
  const { validation } = result
  summary.textContent = `${validation.approved ? "Aprovada" : "Reprovada"} · ${result.registry.length} programas · ${validation.additionalMeals} refeições de diferença · ${validation.improvement} pontos de diferença`
  trials.replaceChildren(...validation.trials.map(trial => {
    const row = document.createElement("tr")
    for (const value of [trial.seed, trial.profile + 1, trial.baseline.consumed, trial.candidate.consumed, trial.improvement]) {
      const cell = document.createElement("td")
      cell.textContent = String(value)
      row.append(cell)
    }
    return row
  }))
  picker.replaceChildren(...result.registry.map(invention =>
    new Option(invention.id === result.champion.id ? `Invenção ${invention.id} · vencedora` : `Invenção ${invention.id}`, String(invention.id))))
  picker.value = String(result.champion.id)
  showInvention()
  results.hidden = false
}

form.addEventListener("submit", event => {
  event.preventDefault()
  const data = new FormData(form)
  const worker = new Worker(new URL("./genesis-worker.ts", import.meta.url), { type: "module" })
  button.disabled = true
  status.textContent = "Pesquisa em execução…"
  const finish = (message: string) => {
    worker.terminate()
    button.disabled = false
    status.textContent = message
  }
  worker.addEventListener("message", (response: MessageEvent<{ result: Report } | { error: string }>) => {
    if ("error" in response.data) finish(response.data.error)
    else {
      showReport(response.data.result)
      finish("Pesquisa concluída.")
    }
  }, { once: true })
  worker.addEventListener("error", () => finish("Não foi possível iniciar a pesquisa."), { once: true })
  worker.postMessage({ seed: Number(data.get("seed")), generations: Number(data.get("generations")) })
})

picker.addEventListener("change", showInvention)
download.addEventListener("click", () => {
  if (!report) return
  const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }))
  const link = document.createElement("a")
  link.href = url
  link.download = `genesis-${report.seed}-${report.generations}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
})
