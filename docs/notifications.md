# Obvestila

Platforma ne pošilja SMS-ov. Vsa samodejna sporočila gredo po e-pošti prek Resenda (`src/lib/email.ts`, predloge v `src/lib/email-templates.ts`).

## Ob novem povpraševanju

1. Stranka izpolni kontaktni obrazec.
2. Sistem shrani povpraševanje in kontakt v bazo.
3. Obrtnik prejme e-poštno obvestilo s podatki stranke in povezavo v dashboard (`sendContractorLeadEmail`). Odgovor na to e-pošto gre neposredno stranki.
4. Stranka prejme e-poštno potrdilo (`sendLeadConfirmationEmail`). Odgovor gre obrtniku.
5. Povpraševanje se prikaže v dashboardu.

Ko obrtnik ne sprejema povpraševanj (dopust ali zapolnjena kapaciteta), se povpraševanje shrani in stranka dobi potrdilo, obrtniku pa obvestila ne pošljemo.

## Prošnja za Google oceno

Ko je povpraševanje zaključeno, obrtnik v dashboardu pošlje prošnjo za oceno. Stranka prejme e-pošto s povezavo na `/ocena/[id]` (`sendReviewRequestEmail`). Brez e-poštnega naslova stranke prošnje ni mogoče poslati.

## Okoljske spremenljivke

```txt
RESEND_API_KEY
EMAIL_FROM
RESEND_DEV_RECIPIENT   # izven produkcije preusmeri vso pošto na testni naslov
NEXT_PUBLIC_APP_URL    # osnovni URL za povezave v e-pošti (neobvezno)
```

## Soglasja

Servisna komunikacija (potrdilo povpraševanja, prošnja za oceno) ne potrebuje marketinškega soglasja. Marketinška sporočila se lahko pošljejo samo kontaktom z `marketing_consent = true` in `opt_out = false`. Marketinškega checkboxa na obrazcu ne nastavljaj privzeto na true.

## Baza

Tabele `sms_messages`, `sms_opt_outs`, `sms_inbound_messages` in `company_sms_settings` ostajajo v bazi zaradi zgodovinskih zapisov, aplikacija pa jih ne uporablja več.
