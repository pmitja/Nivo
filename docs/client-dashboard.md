# Client Dashboard

Client Dashboard je namenjen obrtnikom. Mora biti zelo enostaven, pregleden in brez tehničnih izrazov. Client User vidi samo podatke svojega podjetja.

## Navigacija

- Pregled
- Povpraševanja
- Stranke
- Google ocene
- Kampanje
- Spletna stran
- Analitika
- Podpora
- Nastavitve

## Pregled

Prikaži nova povpraševanja, neodgovorjena povpraševanja, zahteve za Google ocene, aktivne kampanje, obisk spletne strani, konverzije obrazcev in priporočena opravila.

## Povpraševanja

Povpraševanje vsebuje ime, telefon, email, lokacijo, storitev, sporočilo, datum in status. AI povzetki so označeni kot »Pride kmalu«.

Povpraševanja nastanejo izključno z oddajo obrazca na spletni strani stranke. V dashboardu ni ročnega vnosa; uporabnik prejeta povpraševanja samo pregleda in obdeluje.

Statusi: Novo, Kontaktirano, Ponudba poslana, Dogovorjeno, Zaključeno, Izgubljeno.

Akcije: Pokliči stranko, Spremeni status, Dodaj opombo, Pošlji zahtevo za Google oceno. AI priprava ponudbe pride kmalu.

## Stranke / CRM

Kontakt vsebuje ime, priimek, telefon, email, naslov, kraj, opombe, vir, marketing consent, datum soglasja, zgodovino povpraševanj in status.

Statusi: Nov kontakt, Potencialna stranka, Stranka, Pretekla stranka, Neaktiven.

Za marketinške kampanje se lahko uporabljajo samo kontakti z `marketing_consent = true`.

## Obvestila

Vsa obvestila gredo po e-pošti, SMS-ov platforma ne pošilja. Glej `docs/notifications.md`.

## Google ocene

Stranka vidi Google review link, število poslanih zahtev, zadnje poslane zahteve, kontakte za pošiljanje in gumb za pošiljanje zahteve za oceno.

Če Google review link ni nastavljen:

> Google review povezava še ni nastavljena. Pošljite nam povezavo ali nas kontaktirajte, da jo uredimo za vas.

## Kampanje

Za MVP naj stranka vidi aktivne kampanje, pripravljene kampanje, rezultate, možnost oddaje zahteve za novo kampanjo in možnost potrditve pripravljene kampanje.

## Spletna stran

Payload CMS zaenkrat ne uporabljamo. Stranka spletne strani ne ureja sama; za vsebino in tehnično delovanje v celoti skrbi ekipa Obrtio.

Modul omogoča, da stranka ekipi Obrtio preprosto sporoči novo željo ali podatek, izvedbo pa v celoti prevzame ekipa.

Opis:

> Napišite, kaj želite spremeniti na spletni strani. Naša ekipa bo spremembo uredila in vas obvestila, ko bo objavljena.

Stranka lahko odda naslov zahtevka, opis, priloge in prioriteto.

## Analitika

Prikaži obiske spletne strani, oddana povpraševanja, delež obiskovalcev, ki so poslali povpraševanje, poslane zahteve za Google oceno in trend zadnjih 30 dni.

## Podpora

Kategorije: splošno vprašanje, tehnična težava, sprememba spletne strani, pomoč pri kampanji, pomoč pri Google ocenah, pomoč pri oglaševanju.

## Nastavitve

Stranka lahko ureja podatke podjetja, kontaktno osebo, email, telefon, naslov, Google review link, obvestila in uporabnike ekipe.

Stranka ne sme urejati cene paketa, aktivnih storitev, sistemskih nastavitev, billing statusa ali drugih podjetij.
