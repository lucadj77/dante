import { describe, expect, it } from "vitest";
import { spokenParts } from "../readAloud";
import { splitSentences } from "../sentences";
import { styleReport } from "../style";

const split = (text: string) => splitSentences(text).map((s) => s.text.trim());

describe("sentences", () => {
  it.each([
    "“My dear Mr. Bennet,” said his lady to Mrs. Long of St. James.",
    "Il sig. Rossi e la sig.ra Bianchi salutarono il dott. Verdi e la prof.ssa Neri.",
    "Chiamò l'ing. Conti, l’on. Riva e il rag. Fantozzi.",
    "Il ten. Drogo e il gen. Cadorna partirono.",
    "Lesse J. R. R. Tolkien, J.K. Rowling e John F. Kennedy.",
    "Comprò pane, latte, ecc. e tornò a casa.",
    "Erano le 10.30 e costava 3.50 euro, a pag. 12 del n. 5.",
    "At 5 p.m. they left for No. 10, Downing Street.",
    "Portò frutta (mele, pere, ecc.) e pane.",
    "Nel 44 a.C. morì Cesare, ad es. Bruto lo sapeva.",
    "He met Mr. *Darcy* there.",
  ])("does not end at an abbreviation: %s", (text) => {
    expect(split(text)).toEqual([text]);
  });

  it.each([
    ["Pioveva. Renzo uscì.", ["Pioveva.", "Renzo uscì."]],
    ["Go on. He was ill. She left.", ["Go on.", "He was ill.", "She left."]],
    ["He stood under the arch. Ten. No. Never.", ["He stood under the arch.", "Ten.", "No.", "Never."]],
    ["It was I. He can’t. They know.", ["It was I.", "He can’t.", "They know."]],
    ["Comprò pane, latte, ecc. Poi tornò.", ["Comprò pane, latte, ecc.", "Poi tornò."]],
    ["They left at 5 p.m. He stayed.", ["They left at 5 p.m.", "He stayed."]],
    ["Nacque nel 1990. Morì giovane.", ["Nacque nel 1990.", "Morì giovane."]],
    ["«Vado.» disse lui. Chiamò il dott.", ["«Vado.»", "disse lui.", "Chiamò il dott."]],
    ["Aspetta... forse. Sì!", ["Aspetta...", "forse.", "Sì!"]],
  ])("ends where a sentence does: %s", (text, expected) => {
    expect(split(text)).toEqual(expected);
  });

  it("serves reading aloud, with the place in the file, and the statistics", () => {
    const text = "Vide *Mr. Darcy* alla porta. Uscì.";
    const parts = spokenParts(text);
    expect(parts.map((p) => p.text)).toEqual(["Vide Mr. Darcy alla porta.", "Uscì."]);
    expect(text.slice(parts[0].from, parts[0].to)).toBe("Vide *Mr. Darcy* alla porta.");
    expect(spokenParts(text, text.indexOf("Darcy"))[0].text).toBe("Vide Mr. Darcy alla porta.");
    expect(styleReport([{ path: "a.md", title: "A", text }], "it").sentences).toBe(2);
  });
});
