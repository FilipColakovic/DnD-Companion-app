# Pregled projekta

## Opseg i dokazi

Kompajliranje, analiza upotrebe Java simbola i automatske provjere obuhvatile su 112 produkcijskih i 32 testne Java datoteke desktop projekta. Ručno su pregledani ključni tokovi izračuna, odabira, učitavanja, spremanja, prikaza, izgradnje i prijenosa. To nije ručna provjera svakog retka, svakog pravila u knjizi ili svake kombinacije likova. Privatne baze u `data/` nisu ulaz u testove.

| Područje | Nalaz i provjera |
| --- | --- |
| Pokretanje i pohrana | Windows koristi lokalnu SQLite bazu i pozadinski rad za učitavanje. Postoje testovi za migraciju, zasebne identitete, zaključavanje, povrat spremljenog stanja i neuspjeli zapis. Web koristi po jedan zapis po liku i provjerava reviziju prije zapisa. |
| Pravila lika | Potvrda odabira, provjera proficijencija, bonusi vještina i uvjetna prednost koriste zajednički Java kod. Provjereni su HP, promjene razina i uklanjanje featova. |
| Čarolije i resursi | Desktop učitava SQLite, a web dobiva izvoz iz iste baze. Oba koriste iste izračune i validaciju preko PlaySession. Testovi obuhvaćaju neuspješno bacanje bez naplate, odmor, Metamagic i uvjet za Telekinetic. |
| Swing | GridBagLayout je pri maloj širini mogao dodijeliti nultu visinu mreži featova. Novi raspored mjeri svaki odjeljak na širini vidljivog prostora. Test na širini prozora 980 i veličini teksta 18 sada provjerava visinu kartica. Efektivne vrijednosti vještina računaju se jednom po osvježavanju panela. |
| Web | CSS prilagođava broj stupaca, položaj navigacije i raspored statistika. U pregledniku su provjerene širine 320, 360, 390, 768, 1024 i 1440 CSS piksela te uvećani tekst na 320 px. Test je simulacija u Chromium pregledniku. |
| Prijenos JSON-a | Poseban test izvozi i ponovno učitava oba tipa lika u Javi nakon prolaska kroz web. Kodiranje proširenih Unicode znakova sprječava gubitak dijela bilješki u TeaVM učitavanju Properties zapisa. |
| Izgradnja | Web se izgrađuje zasebno. ZIP koristi popis dopuštenih datoteka. Za produkciju se prenose samo statički resursi. JDK, TeaVM, Maven i Playwright služe izgradnji ili testiranju. |

## Preostala poboljšanja po prioritetu

1. **Otpornost na oštećeni zapis.** `SQLiteCharacterRepository.list()` dekodira sve snimke, a `web/public/store.js` čita sve JSON zapise pri prikazu popisa. Jedan nečitljiv zapis može prekinuti prikaz. Uvesti zaseban prikaz greške za taj lik i omogućiti izvoz izvornog zapisa bez automatskog brisanja.
2. **Uređivanje na mobitelu.** `web/public/app.js` zamjenjuje sadržaj cijelog prikaza nakon promjene, zatim vraća fokus i pomak. Velike popise i unos s virtualnom tipkovnicom treba dodatno provjeriti na fizičkom Androidu i iPhoneu. Sljedeći korak je osvježavanje samo promijenjenih polja i kartica.
3. **Podjela odgovornosti.** `PlaySession` i `CharacterChoices` još objedinjuju mnoge funkcije. Izdvojiti izračun dostupnih odabira i upravljanje resursima u manje cjeline. Zadržati jedinstvenu prijavu promjene nakon uspješne operacije i testove oba sučelja.
4. **Ista pravila za izvoz.** `CharacterJson` i `web/java/CharacterFiles` dijele model i format, ali imaju različite pretvornike. Dodati zajedničke testne datoteke za stare verzije i neispravne kombinacije prije svake promjene sheme.
5. **Rad na više uređaja.** Privatna stranica koristi ChatGPT prijavu, D1 i provjeru revizija. Testovi pokrivaju dva profila preglednika, razdvajanje korisnika, prekid veze, sukobe, zaključavanje i brisanje. Windows aplikacija i lokalni statički pregled još koriste ručni prijenos JSON datotekama.

## Ponovljiva provjera

Pokrenuti `scripts/Verify.ps1` i `scripts/Verify-Web.ps1`. Upute i zahtjevi su u [web/README.md](web/README.md). Posebno provjeriti prikaz fizičke tipkovnice na računalu i virtualne tipkovnice na mobitelu prije šire objave.
