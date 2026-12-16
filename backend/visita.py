"""Guida di visita locale: profili di lettura e risposte tratte dal repertorio."""
from __future__ import annotations

import re
import unicodedata
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

Level = Literal["breve", "approfondito", "ragazzi"]


class VisitQuestion(BaseModel):
    model_config = ConfigDict(extra="forbid")
    monument: str = Field(min_length=1, max_length=80)
    question: str | None = Field(default=None, max_length=280)
    level: Level = "breve"


class Source(BaseModel):
    name: str
    url: str


class VisitAnswer(BaseModel):
    found: bool
    answer: str
    source: Source | None
    monument: str
    level: Level


# Riscritture editoriali dei soli fatti già presenti nelle schede. L'ordine
# segue la scheda (prima la panoramica, poi ciascuna risposta documentata).
YOUNG = {
    "monte": (
        "Hai notato quanti lati ha il castello? Sono otto: anche il cortile e le torri riprendono l’ottagono. Federico II volle questo castello nel Medioevo.",
        "Segui con gli occhi la forma a otto lati. La ritrovi nel castello, nel cortile e nelle torri. Non sappiamo con certezza se avesse un unico significato.",
        "Il castello è legato a Federico II di Svevia. Risale al Duecento, cioè al XIII secolo.",
        "L’UNESCO ha inserito il castello nella lista dei luoghi patrimonio mondiale nel 1996. La sua particolare forma è una delle cose che lo rendono riconoscibile.",
    ),
    "basilica": (
        "La Basilica custodisce le reliquie di San Nicola, arrivate a Bari nel 1087. Guarda la facciata: le sue forme robuste aiutano a riconoscere il romanico pugliese.",
        "Le reliquie di San Nicola arrivarono a Bari nel 1087. La Basilica è il luogo in cui sono custodite.",
        "Questo stile si chiama romanico pugliese. Osserva la facciata: ha forme robuste e semplici.",
        "Prima della Basilica qui abitava il catepano, il governatore bizantino. Una parte dei materiali precedenti fu usata nella nuova costruzione.",
    ),
    "svevo": (
        "Questo castello cambiò diverse volte. Subì assedi e ricostruzioni e, con Federico II, entrò a far parte del sistema difensivo.",
        "L’ingresso originario, il vestibolo e la loggia aiutano a riconoscere il lavoro fatto nell’epoca di Federico II.",
        "Prima di Federico II il castello fu assediato, distrutto e ricostruito. In seguito entrò nel suo sistema di difesa.",
    ),
    "colosseo": (
        "Il Colosseo è un grande anfiteatro di Roma. Nell’antichità qui si tenevano spettacoli pubblici, come i giochi dei gladiatori.",
        "Il Colosseo fu costruito nel I secolo dopo Cristo dagli imperatori della famiglia dei Flavi. Per questo si chiama anche Anfiteatro Flavio.",
    ),
    "pantheon": (
        "Il Pantheon è un edificio dell’antica Roma che si è conservato molto bene. Nel 609 diventò una chiesa.",
        "Il Pantheon cambiò funzione nel 609: diventò una chiesa dedicata a Santa Maria ad Martyres.",
    ),
    "pisa": (
        "La Torre di Pisa è il campanile della piazza del Duomo. È alta circa 56 metri ed è famosa perché pende da una parte.",
        "La Torre è alta circa 56 metri. La scheda ufficiale del campanile riporta questa misura.",
    ),
    "onda": (
        "Guarda oltre la grande onda: in lontananza c’è un piccolo triangolo. È il monte Fuji! Hokusai ha giocato con quello che appare grande e quello che sembra piccolo.",
        "Cerca un piccolo triangolo dietro l’onda. È il monte Fuji: sembra piccolo perché è molto più lontano.",
        "Questa è una xilografia. Inchiostro e colori sono stati stampati sulla carta usando matrici di legno.",
        "La fece l’artista giapponese Katsushika Hokusai. La copia del museo risale all’incirca al 1830–1832.",
    ),
    "william": (
        "Questo ippopotamo in miniatura viene dall’antico Egitto. La statuetta era in una tomba a Meir. Non si chiamava William nell’antichità: il soprannome è molto più recente.",
        "La statuetta viene dalla tomba di Senbi, a Meir, in Egitto. È stata fatta al tempo del Medio Regno.",
        "Il museo ci dice che la statuetta è in faïence. È il nome del materiale con cui è stata realizzata.",
        "Una famiglia aveva in casa una copia della statuetta e la chiamò William. Il museo usa ancora questo soprannome.",
    ),
}

WEAK = {
    "a", "al", "alla", "che", "chi", "come", "con", "cosa", "cui", "da", "del",
    "della", "di", "dove", "e", "era", "fa", "fu", "ha", "il", "in", "l",
    "la", "le", "lo", "nel", "non", "per", "perche", "piu", "prima", "qual",
    "quale", "quali", "quando", "quanta", "quanti", "quanto", "se", "si",
    "sono", "un", "una", "venne",
}
# Informazioni volatili/assenti non diventano deduzioni a partire dalla scheda.
LOGISTICS = re.compile(
    r"\b(?:orari|orario|a\s+che\s+ora|biglietti?|prezzi?|costa|costano|costava|"
    r"apert[oaie]|apre|aprono|apertur\w*|chius[oaie]|chiud\w*|chiusur\w*|"
    r"prenot\w*|accessibil\w*|parcheggi\w*|disabil\w*|tariff\w*|raggiung\w*|gratuit\w*)\b"
)
OTHER_TOPICS = re.compile(
    r"\b(?:password|ristorant\w*|telefono|cellulare|meteo|hotel|calorie|calcio|"
    r"oroscopo|ricetta|computer|codice\s+fiscale|bagni|servizi\s+igienici)\b"
)
OVERVIEW = re.compile(
    r"^(?:raccontami|racconta|descrivi|presentami|presenta|introduzione|panoramica|"
    r"che\s+cos[ae]\s+e|che\s+cos[’']e|cos[’']e|parlami|dimmi)\b"
)


def normalize(text: str) -> str:
    return "".join(ch for ch in unicodedata.normalize("NFD", text.casefold())
                   if not unicodedata.combining(ch)).strip()


CONSTRUCTION_TERMS = frozenset({
    "costruire", "costrui", "costruirono", "costruito", "costruita", "costruzione",
    "commissionare", "commissiono", "commissionato", "commissionata",
    "edificare", "edifico", "edificato", "edificata", "edificazione",
})


def tokens(text: str) -> set[str]:
    return {
        "costruzione" if word in CONSTRUCTION_TERMS else word
        for word in re.findall(r"[a-z0-9]+", normalize(text))
    }


def _short(text: str) -> str:
    first = re.split(r"(?<=[.!?])\s+(?=[A-ZÀ-Ü])", text.strip(), maxsplit=1)[0]
    if len(first) <= 320:
        return first
    return first[:315].rsplit(" ", 1)[0] + "…"


def guide(question: VisitQuestion, current: dict, available: list[dict]) -> VisitAnswer:
    source = current.get("source")
    q = normalize(question.question or "")

    def answer(value: str, found=True, attribution=source) -> VisitAnswer:
        return VisitAnswer(found=found, answer=value, source=attribution,
                           monument=current["id"], level=question.level)

    if LOGISTICS.search(q):
        return answer("La scheda non verifica orari, biglietti o condizioni di visita attuali. "
                      "Per queste informazioni consulta la fonte indicata, se disponibile.", False)
    if OTHER_TOPICS.search(q):
        return answer("Non trovo una risposta documentata per questa domanda nella scheda della visita.", False, None)

    title = normalize(current["name"])
    aliases = {normalize(a) for a in current.get("aliases", [])} | {title}
    for other in available:
        other_title = normalize(other["name"])
        # Confronta il nome completo, non singole parole come “torre” o “basilica”.
        if other["id"] != current["id"] and other_title not in aliases and re.search(
            r"\b" + re.escape(other_title) + r"\b", q
        ):
            return answer("La visita riguarda un’altra scheda rispetto al bene che hai nominato. "
                          "Apri la scheda di quel bene per approfondire.", False, None)

    overview = not q or q.strip(" !?.") in aliases
    if not overview and OVERVIEW.search(q):
        tail = OVERVIEW.sub("", q, count=1)
        for alias in sorted(aliases, key=len, reverse=True):
            tail = re.sub(r"\b" + re.escape(alias) + r"\b", " ", tail)
        overview = not (tokens(tail) - WEAK - {
            "bene", "edificio", "monumento", "questa", "questo", "qui", "su",
            "sul", "sulla", "generale", "qualcosa", "scheda", "mi",
        })
    fact_index = None
    if q and not overview:
        query_tokens = tokens(q)
        facts = current.get("facts", [])
        for i, fact in enumerate(facts):
            if query_tokens == tokens(fact["question"]):
                fact_index = i
                break
        if fact_index is None:
            # Una parola del nome attuale da sola non identifica un argomento.
            # Il titolo completo viene rimosso; le parole specifiche (es. "metri")
            # restano e sono valutate contro le chiavi della sola scheda attiva.
            reduced = re.sub(r"\b" + re.escape(title) + r"\b", " ", q)
            name_tokens = tokens(title)
            strong_query = tokens(reduced) - WEAK - name_tokens
            ranks = []
            for i, fact in enumerate(facts):
                keys = set().union(*(tokens(key) for key in fact["keys"])) - WEAK - name_tokens
                rank = len(keys & strong_query)
                if rank:
                    ranks.append((rank, i))
            ranks.sort(reverse=True)
            if ranks and (len(ranks) == 1 or ranks[0][0] > ranks[1][0]):
                fact_index = ranks[0][1]
        if fact_index is None:
            return answer("Non trovo una risposta documentata nella scheda della visita. "
                          "Prova con una delle domande suggerite.", False, None)

    if fact_index is None:
        text = current["story"]
    else:
        text = current["facts"][fact_index]["answer"]

    if question.level == "breve":
        text = _short(text)
    elif question.level == "ragazzi":
        young = YOUNG.get(current["id"])
        text = young[(fact_index + 1) if fact_index is not None else 0] if young else _short(text)
    elif fact_index is not None and not current.get("personal"):
        context = _short(current["story"])
        if context not in text and text not in context:
            text += "\n\nPer orientarti: " + context

    if current.get("personal"):
        text = "Dalla tua scheda personale (non verificata): " + text
    return answer(text)
