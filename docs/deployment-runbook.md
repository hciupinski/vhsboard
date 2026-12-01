# Runbook wdrożenia

## Pomiar GTM, GA4 i Meta Pixel

Kontener jest konfigurowany przez publiczną zmienną **`VITE_GTM_CONTAINER_ID`**.
W GitHub → Settings → Environments → **production** → Environment variables
ustaw `VITE_GTM_CONTAINER_ID=GTM-547GFMS9`. W **development** pozostaw ją pustą
lub nieustawioną. Workflow przekazuje wartość do walidacji i buildu;
nie konfiguruj jej wyłącznie w panelu Cloudflare, ponieważ build działa w GitHub
Actions. Zmiana wartości wymaga nowego buildu/deployu. Pusta wartość wyłącza
integrację; nieprawidłowy niepusty identyfikator zatrzymuje walidację deployu.
Identyfikator jest widoczny w przeglądarce i nie jest sekretem.

GA4 **G-HKM8QPPSNR** i Meta Pixel
**2872379682827018** są zarządzane w GTM. Nie wklejaj dodatkowych skryptów
Google ani Meta do aplikacji, Cloudflare ani CMS. Kontener **GTM-N9H7QGFM**
nie jest częścią tej integracji.

Pomiar działa tylko przy `VITE_SITE_URL=https://vhsboard.pl` i pod tym samym
originem przeglądarki. Develop, lokalny serwer, adresy Pages, CMS i podglądy ofert
nie uruchamiają kontenera. Po odmowie obu kategorii nie jest pobierany nawet GTM.
Nie dodawaj bezwarunkowego iframe `noscript`, który omijałby baner.

### Przygotowanie kontenera

1. W Google Tag Manager otwórz kontener **GTM-547GFMS9** i utwórz obszar roboczy.
   Najpierw wyeksportuj bieżącą wersję kontenera jako kopię do przywrócenia.
   Sprawdź istniejące tagi przed dodawaniem nowych, aby nie zdublować pomiaru.
2. W Administracja → Ustawienia kontenera włącz przegląd zgód
   (Enable consent overview).
3. W Zmienne → Nowa utwórz zmienne typu **Zmienna warstwy danych**, wersja 2.
   Nazwa zmiennej w GTM może być identyczna z nazwą pola. Potrzebne pola:
   `consent_analytics`, `consent_marketing`, `send_analytics`, `send_marketing`,
   `page_location`, `page_title`, `page_referrer`.
   Pierwsze cztery mają wartości logiczne, nie napisy `granted`/`denied`.
4. W Reguły → Nowa utwórz cztery reguły **Zdarzenie niestandardowe**:

   | Nazwa reguły             | Nazwa zdarzenia           | Warunki (wszystkie wymagane)                                             |
   | ------------------------ | ------------------------- | ------------------------------------------------------------------------ |
   | VHS — zgoda analityczna  | `vhsboard_consent_update` | `consent_analytics` równa się `true`                                     |
   | VHS — zgoda marketingowa | `vhsboard_consent_update` | `consent_marketing` równa się `true`                                     |
   | VHS — odsłona GA4        | `vhsboard_page_view`      | `consent_analytics` równa się `true` i `send_analytics` równa się `true` |
   | VHS — odsłona Meta       | `vhsboard_page_view`      | `consent_marketing` równa się `true` i `send_marketing` równa się `true` |

5. Nie twórz w GTM dodatkowego tagu HTML ustawiającego zgody. Aplikacja kolejkuje
   `consent default` (cztery wartości `denied`) i `consent update` przed
   uruchomieniem kontenera. Przy rozszerzaniu mechanizmu wewnątrz GTM używaj
   natywnych Consent APIs w szablonie, nie tagu Custom HTML z `gtag()`.

### Tagi GA4

1. W istniejącym tagu **Tag Google** ustaw identyfikator `G-HKM8QPPSNR`.
   W parametrach konfiguracji ustaw `send_page_view` na logiczne `false`.
   Ustaw `page_location`, `page_title` i `page_referrer` na odpowiadające im
   zmienne warstwy danych, aby korzystać z oczyszczonych adresów.
2. Jako regułę wybierz **VHS — zgoda analityczna**. Usuń bezwarunkowe reguły
   All Pages/Initialization oraz History Change z tego tagu.
   W ustawieniach zaawansowanych wybierz uruchamianie **raz na stronę**.
   W ustawieniach zgody wymagaj dodatkowej zgody `analytics_storage`.
3. Utwórz lub dostosuj tag **Google Analytics: zdarzenie GA4**:
   identyfikator pomiaru `G-HKM8QPPSNR`, nazwa zdarzenia `page_view`.
   Dodaj parametry `page_location`, `page_title`, `page_referrer`, każdy ze
   swojej zmiennej warstwy danych. Reguła: **VHS — odsłona GA4**.
   Wymagaj dodatkowo `analytics_storage`; uruchamianie **raz na zdarzenie**.
   Nie dodawaj drugiego automatycznego wysyłania `page_view`.
4. W GA4 → Administracja → Strumienie danych otwórz strumień z identyfikatorem
   `G-HKM8QPPSNR` i sprawdź adres `https://vhsboard.pl`.
   Wyłącz **Pomiar zaawansowany** dla tego wdrożenia: aplikacja kontroluje odsłony,
   a automatyczny pomiar historii/kliknięć mógłby tworzyć drugi kanał zdarzeń.
   Kolejne zdarzenia dodawaj świadomie przez reguły respektujące zgodę.

### Tagi Meta

1. W istniejącym tagu bazowym Meta zachowaj inicjalizację Pixela
   `2872379682827018`, ale usuń z niego automatyczne wywołanie
   `fbq('track', 'PageView')` i ewentualny obrazek `noscript`.
   Jeśli tag jest oparty na szablonie, wyłącz wysyłanie PageView podczas
   inicjalizacji albo rozdziel inicjalizację i zdarzenie zgodnie z jego opcjami.
2. Reguła tagu bazowego: **VHS — zgoda marketingowa**, uruchamianie
   **raz na stronę**. Usuń reguły All Pages/History Change.
   Jako dodatkową zgodę wymagaj `ad_storage`.
3. Dla osobnego tagu PageView użyj istniejącego szablonu Meta w trybie
   zdarzenia albo tagu **Niestandardowy HTML**:

   ```html
   <script>
     if (typeof window.fbq === "function") {
       window.fbq("track", "PageView");
     }
   </script>
   ```

   Reguła: **VHS — odsłona Meta**; dodatkowo `ad_storage`;
   uruchamianie **raz na zdarzenie**. Skrypt bazowy inicjalizuje kolejkę `fbq`,
   więc PageView może trafić do niej przed zakończeniem pobierania biblioteki.

4. Wyłącz inne automatyczne PageView i reguły historii oraz sprawdź ustawienia
   automatycznych zdarzeń Pixela z osobą zarządzającą Meta. Test ma wykazać
   dokładnie jedną odsłonę na wejście i przejście między stronami.
   Sam Google Consent Mode nie steruje Pixelem; wymagana jest osobna reguła
   marketingowa również dla przyszłych tagów Meta.

### Publikacja i sprawdzenie

1. **Najpierw opublikuj w GTM reguły respektujące zgody**, zgodnie z powyższą
   konfiguracją, lub wstrzymaj dotychczasowe bezwarunkowe tagi. Dopiero potem
   wdrażaj frontend na produkcję. Sam zapis w obszarze roboczym/Podgląd nie
   chroni pozostałych odwiedzających: pobierają oni opublikowaną wersję kontenera.
   Nowe reguły są nieaktywne na starym frontendzie, który nie wysyła tych zdarzeń.
   Publikacja GTM i wdrożenie frontendu to osobne operacje; merge do develop
   nie włącza pomiaru na `vhsboard.pl`.
2. Po wdrożeniu frontendu z main uruchom **Podgląd** GTM dla
   `https://vhsboard.pl`. Przy odmowie GTM celowo się nie ładuje, więc połączenie
   Tag Assistant może czekać na zgodę. Testuj bez blokera reklam.
3. W nowym oknie prywatnym sprawdź poniższą macierz. Między niezależnymi próbami
   wyczyść dane witryny albo używaj nowych sesji prywatnych. W narzędziach
   przeglądarki obserwuj Network i Cookies; sprawdź też GA4 DebugView.

   | Wybór                                      | Oczekiwane zachowanie                                                                             |
   | ------------------------------------------ | ------------------------------------------------------------------------------------------------- |
   | Brak decyzji / odrzucenie obu              | Brak pobrania GTM, GA4, Meta i ich żądań pomiarowych                                              |
   | Tylko analityczne                          | GTM i GA4; brak biblioteki i zdarzeń Meta                                                         |
   | Tylko marketingowe                         | GTM i Meta; brak uruchomienia Google tag/GA4                                                      |
   | Obie kategorie                             | Oba narzędzia, po jednej odsłonie na stronę                                                       |
   | Zmiana tylko przełączników bez zapisu      | Brak zmiany aktywnych zgód                                                                        |
   | Dodanie drugiej zgody na tej samej stronie | Odsłona tylko dla nowo włączonego narzędzia                                                       |
   | Cofnięcie aktywnej zgody                   | Przeładowanie, usunięcie znanych cookies cofniętej kategorii i dalszy pomiar tylko zaakceptowanej |
   | Cofnięcie w innej karcie / powrót z historii przeglądarki | Odczyt aktualnego cookie i zakończenie wcześniej aktywnych tagów cofniętej kategorii |
   | Powrót na stronę z zapisaną zgodą          | Automatyczne odtworzenie wyboru, bez ponownego pytania                                            |
   | CMS, podgląd oferty, develop               | Brak uruchomienia kontenera                                                                       |

4. Sprawdź bezpośrednie wejście w ofertę, przejścia między stronami i Wstecz.
   Przewinięcie do kotwicy i zmiana samych parametrów URL nie dodają odsłony.
   Po cofnięciu zgody nowy dokument jest nowym wejściem dla zachowanej kategorii.
5. W Tag Assistant sprawdź kolejność: domyślne `denied` → zapisane zgody →
   `vhsboard_consent_update` → `vhsboard_page_view`. Dla analityki wymagane jest
   `analytics_storage=granted`; trzy zgody reklamowe odzwierciedlają marketing.
6. Jeśli podgląd wymagał poprawek, opublikuj poprawioną wersję kontenera.
   Sprawdź produkcję ponownie poza trybem podglądu. Nie przywracaj wersji
   z bezwarunkowymi tagami. Osoba z dostępem do Meta powinna dodatkowo
   potwierdzić odbiór PageView w Test Events. Zaktualizuj dokumenty prywatności
   dostępne na stronie tak, aby opisywały faktycznie uruchomione usługi.

Dokumentacja: [podstawowy Consent Mode](https://developers.google.com/tag-platform/security/guides/consent?consentmode=basic),
[zgody w GTM](https://support.google.com/tagmanager/answer/10718549),
[ręczne odsłony GA4](https://developers.google.com/analytics/devguides/collection/ga4/views).

## Środowiska

Jeden projekt Cloudflare Pages Direct Upload `vhsboard` obsługuje produkcję
z `main` (`https://vhsboard.pl`) i preview
z `develop` (`https://develop.vhsboard.pages.dev`). Budowanie i migracje prowadzi
GitHub Actions, bez integracji Git Cloudflare i bez serwera aplikacyjnego.
Adres `vhsboard.pages.dev` jest techniczną subdomeną projektu Pages.

| Ustawienie                                | production                                 | development                                |
| ----------------------------------------- | ------------------------------------------ | ------------------------------------------ |
| Dozwolony ref                             | `refs/heads/main`                          | `refs/heads/develop`                       |
| Supabase project ref                      | `jiqgcbqsbmzokcmtjtsw`                     | `hrtxiivubihmxsjuxzer`                     |
| `VITE_SUPABASE_URL`                       | `https://jiqgcbqsbmzokcmtjtsw.supabase.co` | `https://hrtxiivubihmxsjuxzer.supabase.co` |
| `VITE_SITE_URL`                           | `https://vhsboard.pl`               | `https://develop.vhsboard.pages.dev`       |
| `VITE_SEO_INDEXING`                       | `true`                                    | `false`                                    |

## Jednorazowe przygotowanie

1. Potwierdź w API Pages: projekt `vhsboard`, subdomena `vhsboard.pages.dev`,
   `production_branch=main`. Direct Upload może wymagać API do zmiany tej gałęzi.
   Nie ustawiaj develop jako production branch; sprawdź domenę i TLS produkcji.
2. GitHub Environments: `production` dopuszcza tylko branch `main`,
   `development` tylko `develop`; bez reguł tagów. Zachowaj istniejące reguły ochrony.
3. W każdym Environment ustaw publiczne variables: `CLOUDFLARE_PAGES_PROJECT=vhsboard`,
   `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SITE_URL`,
   `VITE_SEO_INDEXING` oraz opcjonalne `VITE_GTM_CONTAINER_ID`. Nie ustawiaj ich
   na poziomie całego workflow: muszą być
   odczytane dopiero przez job związany z właściwym Environment.
4. Dane firmy `VITE_CONTACT_*` i `VITE_BUSINESS_*` z `.env.example` mogą pozostać
   wspólne jako repository variables. W Environment można je nadpisać, np. na
   testowe dane kontaktowe; pamiętaj, że wszystkie `VITE_*` są publiczne.
5. Repozytoryjne variables `SUPABASE_PRODUCTION_PROJECT_REF` i
   `SUPABASE_DEVELOPMENT_PROJECT_REF` przechowują powyższe dwa różne refs jako
   oczekiwane cele walidacji. Nie są sekretami.
6. Każdy Environment zawiera secrets: `SUPABASE_ACCESS_TOKEN`,
   `SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_ID`, `CLOUDFLARE_API_TOKEN`,
   `CLOUDFLARE_ACCOUNT_ID`. Użytkownik wpisuje prywatne wartości bezpośrednio
   w GitHub. `SUPABASE_PROJECT_ID` musi zgadzać się z oczekiwanym refem.
   `GITHUB_TOKEN` jest automatyczny. Nigdy nie dodawaj `service_role`.
7. Projekt Supabase dev odtwarza schemat, RLS i prywatne buckety z migracji;
   nie kopiujemy automatycznie ofert, Auth ani obiektów Storage z produkcji.
   Skonfiguruj Auth i testowe konto według [runbooka Supabase](supabase-runbook.md).

Tokeny mogą mieć szersze uprawnienia niż jedno środowisko. Samo rozdzielenie
GitHub Environments nie ogranicza tokenu Pages do preview ani tokenu Supabase
do jednego projektu. Ten układ izoluje dane i normalne wdrożenia; nie jest
izolacją produkcji od złośliwego workflow dysponującego szerokim tokenem.

## Pipeline i kontrole

PR do `main` albo `develop` uruchamia **Verify**: jobs `test`, `lint`,
`typecheck`, `build`. Weryfikacja używa syntetycznej konfiguracji publicznej,
bez Environment i deployment secrets. `build:ci` pomija prerender i sitemapę.

Push do main/develop lub ręczny **Deploy Pages** z jednego z tych branchy:

1. `resolve-target` wybiera Environment wyłącznie z pełnego Git refa; inne
   branche i tagi nie uruchamiają uprzywilejowanych jobs.
2. `verify` wykonuje typecheck, test, lint i build:ci bez danych produkcyjnych.
3. `deploy-supabase` sprawdza head brancha i komplet konfiguracji; URL i project ID
   muszą wskazywać oczekiwany Supabase. CLI `3.0.0` wykonuje jawne link,
   `db push --remote --dry-run`, potem `db push --remote --yes`.
4. `deploy-cloudflare` ponownie waliduje konfigurację, wykonuje pełny build i SEO,
   zapisuje publiczny `_deployment.json` z SHA/branchem/Environment i sprawdza head
   oraz rzeczywisty `production_branch=main` przez Pages API przed uploadem.
5. Wrangler publikuje wyłącznie `.output/public`, z jawnym branchem i SHA.
   Kontrola po deployu porównuje środowisko/branch/SHA/status w API oraz wersję
   serwowaną z konkretnego deployment URL i stałego adresu. Maksymalnie sześć prób,
   z timeoutami HTTP i przerwami po 5 s. Summary podaje zweryfikowane URL i SHA.

Po udanej weryfikacji produkcji osobny job publikuje GitHub Release i tag `vYYYY-MM-DD.N` dla dokładnie wdrożonego SHA, jeśli ten commit dodał jedną notatkę wydania. Zwykły push main bez nowej notatki pomija publikację. Ponowienie nieudanego joba publikacji wznawia częściową publikację; ponowienie całego workflow wymaga aktualnego head main (kontrola deployu). Konflikt tagu lub treści zatrzymuje job bez nadpisywania. Publikacja nie zmienia oznaczenia „Latest”; wcześniejsze wydania nie są uzupełniane automatycznie.

Błąd migracji blokuje frontend. W nowym workflow nieaktualny commit jest odrzucany
przed migracją oraz uploadem; wdrażaj najnowszy head, zamiast uruchamiać stary run. Osobne grupy
concurrency chronią każde środowisko przed nakładającymi się migracjami;
`cancel-in-progress=false` nie przerywa trwającej migracji. GitHub może zastąpić
oczekujący run nowszym, więc nie każdy commit musi zostać osobno opublikowany.

## Codzienna praca

Feature → PR do develop → testy na stałym aliasie → gałąź wydania od świeżego develop → PR do main → produkcja. Przygotowanie
wydania opisuje [skill VHSBOARD release](../.agents/skills/vhsboard-release/SKILL.md).
Hotfix i commit notatek wydania z main przenieś również do develop przez PR
przed kolejnym wydaniem. Wymagaj czterech
rzeczywistych kontroli Verify na obu branchach; nie omijaj istniejących reguł.
Merge przenosi kod i migracje, ale nie oferty, konta ani pliki CMS.

## Przygotowanie i publikacja wydania

Gałąź `releases/YYYY-MM-DD.N` powstaje z zapisanego, świeżego SHA develop;
data używa `Europe/Warsaw`, a numer nie może kolidować z istniejącą gałęzią,
notatką, tagiem lub wydaniem. PR kieruje do `main`. Przed przygotowaniem
potwierdź, że develop zawiera wszystkie commity main, narzędzia wydania
(`cliff.toml`, przypięty git-cliff i `release:notes`) oraz rzeczywistą zmianę.
Nie kopiuj narzędzi z innego checkoutu ani nie dodawaj po cichu merge'a main.

`bun run release:notes --tag "$release_id" "$main_sha..$develop_sha"` generuje
notatki z jawnego zakresu snapshotów. Opcja `--tag` nadaje nagłówek i nie tworzy
taga Git. Przejrzyj wynik względem commitów, diffu i migracji, także gdy commity
nie używają Conventional Commits. Zapisz notatki i pełne źródłowe SHA main oraz
develop w `docs/releases/YYYY-MM-DD.N.md`. Nie dodawaj do nich planów ani
raportów sesji. Commit notatek wymaga późniejszego PR synchronizującego main
do develop przed następnym wydaniem. Kontrole i bezpieczne wznowienie istniejącego
PR opisuje [skill wydania](../.agents/skills/vhsboard-release/SKILL.md).

Po zweryfikowanym deployu main job `publish-release` uruchamia
`scripts/publish-github-release.ts`. Dokładnie jedna nowa notatka wydania w diffie
wdrożonego commita względem pierwszego rodzica wyznacza GitHub Release i tag
`vYYYY-MM-DD.N`, wskazujący wdrożony SHA main. Brak nowej notatki pomija
publikację, a wiele notatek lub niepoprawna nazwa zatrzymuje ją. Wznowienie
sprawdza zgodność istniejącego taga i treści wydania; nie nadpisuje konfliktów.
Develop i wcześniejsze wydania nie są automatycznie publikowane ani uzupełniane.

Przy awarii publikacji sprawdź osobno wynik deployu, tag i GitHub Release:
nieudany job publikacji nie oznacza cofnięcia wdrożenia. Nie twórz ręcznie taga
na SHA gałęzi wydania i nie omijaj kontroli konfliktu. Przygotowanie PR nie jest
zgodą na merge lub deploy; nie uruchamiaj ich bez polecenia użytkownika.

## Diagnostyka i dowody

- Przy błędzie konfiguracji sprawdź nazwy i Environment; nie wypisuj wartości
  sekretów, pełnego środowiska ani odpowiedzi API do logów.
- Przy błędzie migracji sprawdź project ref i konkretny krok; nie uruchamiaj resetu,
  seedów QA ani automatycznych down migrations na produkcji.
- Przy błędzie Pages sprawdź cel projektu, uprawnienia tokenu, production branch,
  SHA oraz wersję pod stałym aliasem; sam HTTP 200 nie potwierdza nowego kodu.
- Publiczny preview ma noindex, ale domyślnie nie jest prywatny. Access można
  włączyć osobno; wtedy kontrola publicznych URL wymaga odpowiedniego dostępu.
- Sprawdź publiczne trasy, refresh szczegółów ofert i admina, logowanie/reset,
  odczyt draftów i izolację zapisów dev od produkcji. Wyniki, URL, SHA, run CI
  przedstaw w czacie lub PR. Screenshoty mogą pomóc w kontroli UI, ale nie są
  wymaganym artefaktem. Nie twórz wpisów ani dowodów do trackera bez wyraźnego
  polecenia użytkownika. Nie twórz raportu sesji ani kolekcji dowodów w `docs/`.
- Nie zgłaszaj wdrożenia na podstawie merge lub samego lokalnego buildu.

## Kontrola domeny

Sprawdzaj domenę produkcyjną, TLS, DNS poczty, przekierowania, Auth i SEO
po zmianach konfiguracji. Redirect z technicznej subdomeny Pages nie może
objąć aliasu develop. Procedury i mapowania legacy opisuje [runbook SEO](seo-runbook.md).

## Zmiany treści

CMS zapisuje oferty, galerie, PDF-y i motyw w Supabase wybranego
środowiska. Nie przebudowuje Pages. Kod, katalog lokalnych fotografii, fonty,
OG oraz publiczne dane firmy z `VITE_*` wymagają nowego buildu/deployu.

## Zdjęcia, fonty i podglądy udostępniania

Po zmianie oryginałów w `src/assets` uruchom:

```bash
bun run images:generate
bun run images:check
bun run typecheck
bun run og:generate
bun run build
bun run check:seo
```

Zacommituj warianty `public/images/generated`, manifest oraz
`src/lib/images/local-assets.generated.ts` razem ze źródłami. Generator tworzy
AVIF/WebP dla szerokości 480, 960 i 1600 px (bez powiększania i kadrowania,
maksymalna wysokość 1920 px); budżety to 180 KiB dla najmniejszego i 450 KiB
na każdy większy wariant. Checker wykrywa brak plików, rozbieżne hashe źródeł,
rozmiary i nieaktualny katalog TypeScript. `images:check` jest obecnie kontrolą
lokalną, nie osobnym krokiem CI. Katalog zachowuje konkretne klucze plików;
`getLocalImage` przyjmuje tylko `LocalImagePath`. Po zmianie nazwy lub usunięciu
zdjęcia regeneracja katalogu i `typecheck` wykryją pozostałe odwołania w kodzie.
Sprawdzaj oba polecenia: `images:check` wykrywa nieaktualne wygenerowane pliki,
a `typecheck` błędne ścieżki w aplikacji. W tablicach zdjęć zachowuj literały
ścieżek, np. przez `as const`; nie omijaj sprawdzania rzutowaniem na `LocalImagePath`.

`og:generate` zapisuje siedem JPEG-ów 1200×630 w `public/og`, do 300 KiB każdy.
`check:seo` weryfikuje ich obecność, rozmiar i metadane. Obejrzyj wygenerowane
kadry przed commitem. Te grafiki są ogólne dla sekcji, nie powstają przy edycji
oferty w CMS.

Fonty są importowane z `@fontsource` w `src/styles.css`: Bebas Neue 400 oraz
Barlow 400/500/600/700 i kursywa 400, z latin i latin-ext. Przy zmianie fontów
zaktualizuj importy i lockfile, sprawdź polskie znaki oraz łamanie nagłówków na
telefonie, następnie wykonaj build/deploy. Nie przywracaj Google Fonts CSS.

## Kontrola i diagnoza przed merge

```bash
bun run typecheck
bun run test
bun run lint
bun run build:ci
bun run build
bun run check:seo
bun run images:check
```

Pełny build wymaga prawidłowych publicznych zmiennych w `.env.local`. Kontrola
PR `build:ci` nie zastępuje pełnego prerenderingu ani `check:seo`. Jeśli problem
występuje tylko na deployu, zacznij od logów konkretnego kroku w Actions,
porównaj nazwy i konfigurację publicznych zmiennych, potem sprawdź stronę Pages
oraz dostępność Supabase. Do problemów z logowaniem sprawdź Auth i rekord roli;
do błędów treści — odpowiednią tabelę, RLS i logi Storage. Nie obchodź RLS.

Repozytorium nie wdraża automatycznych backupów, alertów ani rollbacku bazy.
Sprawdź możliwości i aktualną konfigurację kopii w projekcie Supabase przed
operacją na danych. Nie traktuj ponownego deployu starego frontendu jako
cofnięcia migracji bazy. Migracje powinny zachowywać zgodność ze starszym kodem.

Pole `offers.audience` jest opcjonalne i zastępuje publiczny wiersz liczebności grupy; historyczne `group_size_min` i `group_size_max` pozostają w bazie. Migrację dodającą kolumnę oraz walidację ikon programu zastosuj przed publikacją frontendu, który ją odczytuje.
