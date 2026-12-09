"""Evidencia de costos del candidato; ausencia de un cobro no confirma gratuidad."""
import html
import re
import unicodedata


def equipment_policy(description):
    text = html.unescape(re.sub(r'<[^>]+>', ' ', str(description or '')))
    text = unicodedata.normalize('NFKD', text).encode('ascii', 'ignore').decode().lower()
    clauses = re.split(r'[.!?;\n]+|\bbut\b|\bhowever\b|\bpero\b', text)
    risk = r'(?:pay|purchase|buy|deposit|fee|charge|cost|comprar|pagar|deposito|costo|cheque|check)'
    subject = r'(?:equipment|laptop|software|licen[cs]e|training|background check|onboarding|registration|activation|shipping|customs|equipos?|capacitacion|envio|aduanas|inscripcion)'
    bad = []
    for clause in clauses:
        if not re.search(subject, clause):
            continue
        if re.search(r'(?:do(?:es)? not|never) (?:charge|ask|require)[^.]{0,75}(?:fees?|pay|purchase)|(?:fees?|costs?) (?:are )?(?:not required|waived|covered by (?:us|the company))', clause):
            continue
        if re.search(r'(?:shipping|customs|equipment|software|training)[^.]{0,45}at your expense|you are responsible for (?:shipping|customs)', clause):
            bad.append(clause.strip())
            continue
        # A negated fee is not an actual charge. A separate contradictory charge wins.
        cleaned = re.sub(r'\b(?:no|without|never|sin)\s+(?:(?:any|upfront|initial|registration|training|onboarding|equipment)\s+){0,3}(?:fees?|costs?|charges?|payments?|pagos?|costos?)\b|\b(?:fees?|costs?|charges?)\s+(?:are\s+)?(?:not required|waived|covered by (?:us|the (?:company|employer)))\b', '', clause)
        if re.search(r'(?:we|company|employer)\s+(?:will\s+)?(?:pay|cover|purchase|buy|ship|provide)', cleaned) and not re.search(r'you (?:must|pay)|candidate|applicant|reimburs|deposit|cheque|\bcheck\b', cleaned):
            continue
        if (re.search(risk, cleaned) and re.search(r'you (?:must |will |are required to )?(?:pay|buy|purchase|cover)|(?:candidate|applicant)[^.]{0,60}(?:pay|cost|responsib)|(?:pay|purchase|buy)[^.]{0,70}(?:upfront|reimburs)|(?:refundable )?(?:security )?deposit|(?:send|receive|mail)[^.]{0,40}(?:check|cheque)|(?:registration|activation|onboarding|training|background check) fee|pagar|comprar|deposito', cleaned)):
            bad.append(clause.strip())
    if bad:
        return {'status': 'blocked', 'equipment': 'upfront_cost', 'evidence': bad[0][:240]}
    free = re.search(r'no (?:upfront|initial) (?:costs?|payments?|fees?)|all equipment provided at no cost|(?:equipment|laptop)[^.]{0,65}(?:free of charge|at no cost)|sin (?:costos?|pagos?) (?:iniciales|adelantados)|(?:company|employer) covers 100%[^.]{0,40}equipment[^.]{0,40}(?:no upfront|without advance)', text)
    byod = re.search(r'\bbyod\b|bring your own (?:device|computer|equipment)|(?:use|using) your (?:existing|own) (?:computer|equipment|device)|equipos? propios?', text)
    provided = re.search(r'company[- ](?:provided|issued) (?:equipment|laptop)|(?:all )?equipment (?:is )?(?:provided|shipped directly)|(?:company|employer) (?:provides|ships|purchases)[^.]{0,40}(?:equipment|laptop)', text)
    return {'status': 'confirmed' if free else 'unknown', 'equipment': 'provided' if provided else 'byod' if byod else 'unspecified', 'evidence': (free or provided or byod).group(0)[:240] if free or provided or byod else 'No se publican costos iniciales ni la política de equipos'}
