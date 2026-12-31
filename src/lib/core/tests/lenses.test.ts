import { describe, expect, it } from "vitest";
import { lensRanges, readable } from "$lib/core/lenses";

const options = { language: "it", longSentence: 8, window: 10 };
const marked = (text: string, lens: Parameters<typeof lensRanges>[1], o = options) => lensRanges(text, lens, o).map((r) => text.slice(r.from, r.to));

describe("revision lenses", () => {
  it("marks what the characters say, between quotes or after a dash", () => {
    expect(marked("Renzo disse: «Vengo subito», e uscì.\n\n“Aspetta” gridò lei.", "dialogue")).toEqual(["Vengo subito", "Aspetta"]);
    expect(marked("— Vieni, — disse Renzo, — è tardi.\nNessuno parlò.", "dialogue")).toEqual(["Vieni,", "è tardi."]);
  });

  it("marks both uses of a word that comes back a few words on, and not the small words", () => {
    const text = "La finestra dava sul porto. Dalla finestra si vedeva l’acqua, e l'acqua era ferma sul porto.";
    expect(marked(text, "repetitions")).toEqual(["finestra", "finestra"]);
    // With a wider window the port comes back too; "l’acqua, e l'acqua" is said on purpose.
    expect(marked(text, "repetitions", { ...options, window: 15 })).toEqual(["finestra", "porto", "finestra", "porto"]);
    expect(marked("Dall’acqua saliva il freddo, e nell'acqua tremava la luna.", "repetitions")).toEqual(["acqua", "acqua"]);
    expect(marked("Zitto, zitto, disse.", "repetitions")).toEqual([]);
  });

  it("marks the sentences longer than the limit, whole", () => {
    const long = "Scese le scale piano piano tenendosi al muro con la mano destra.";
    expect(marked(`Uscì. ${long} Pioveva.`, "long")).toEqual([long]);
  });

  it("reads past comments, deleted words and the names inside links, without moving anything", () => {
    const text = "---\npov: Anna\n---\n«Ciao»{>>@anna 2026-10-14: «troppo»?<<} disse [[Renzo Tramaglino|Renzo]]. {--«Addio»--}{++«A presto»++}";
    expect(readable(text)).toHaveLength(text.length);
    expect(marked(text, "dialogue")).toEqual(["Ciao", "A presto"]);
    expect(marked("Il porto{>>porto porto<<} era vuoto.", "repetitions")).toEqual([]);
  });
});
