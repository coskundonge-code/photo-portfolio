# Şehir seçimi için ek kaynaklar

18 Aralık 2026 tarihli incelemede ana şehir katmanında kaydı olmayan 32 ülke ve bölgeye baktık. Katalogda, küçük ada ülkelerinde kentsel merkez işlevi gören başkentler de yer alır. Bu, her ülkenin idari mevzuatında aynı şehir tanımını kullandığı anlamına gelmez. Bir yerin başkent olması tek başına yeterli sayılmadı. Köyler, mahalleler, adalar, tarihî kalıntılar ve araştırma üsleri ayrı şehirler olarak eklenmedi.

[GeoNames](https://www.geonames.org/export/) kimlikleri ve koordinatları eski kayıtların eşleştirilmesini sağlar. `tools/atlas-city-supplement.json` yalnızca aşağıdaki seçkiyi içerir. `tools/atlas-cities.mjs` bunu ana veriyle birleştirir. Her güncellemede hem toplu katalog hem de tek ülke dosyaları üretilir.

## Listeye eklenen 25 merkez

| Kod | Merkezler | Kaynak |
| --- | --- | --- |
| AI, GG, JE, LI, PM | The Valley, Saint Peter Port, Saint Helier, Vaduz, Saint-Pierre | [BM Demografi Yıllığı, tablo 8](https://unstats.un.org/unsd/demographic-social/products/dyb/documents/DYB2024/table08.pdf) |
| AS, CK, PW, TV | Pago Pago, Avarua, Koror, Funafuti | [UN-Habitat, Pasifik kentsel alanları, şekil 5](https://fukuoka.unhabitat.org/wp-content/uploads/2025/06/State-of-Urbanization-in-the-Blue-Pacific-Report_Jun2025_Online.pdf#page=13) ve [Palau kentsel gelişim planı](https://www.palaugov.pw/wp-content/uploads/2022/01/Koror-Babeldaob-Resilient-Urban-Development-Strategy-and-Action-Plan-Vol.-1.pdf#page=23) |
| FM | Colonia, Kolonia, Lelu, Palikir, Weno | [Mikronezya ulusal raporu, s. 88](https://sustainabledevelopment.un.org/content/documents/26668VNR_2020_Micronesia_Report.pdf#page=88) ve [Palikir](https://dofa.gov.fm/wp-content/uploads/2025/10/P181237117f6750a1ad6614db16e5b3c0f.pdf#page=3) |
| EH | Boujdour, Dakhla, El Marsa, Laayoune, Smara | [HCP kentsel belediyeler](https://www.hcp.ma/region-laayoune/attachment/2258177#page=15), [Dakhla](https://www.hcp.ma/region-eddakhla/docs/docs/mono%202010.pdf#page=100) ve [BM Batı Sahra haritası](https://www.un.org/geospatial/sites/www.un.org.geospatial/files/files/documents/2020/Apr/western_sahara_3175_r5_jan20.pdf#page=1) |
| BQ | Kralendijk, Oranjestad | [Bonaire](https://bonaireisland.com/experiences/sightseeing/sites/downtown-kralendijk/) ve [Sint Eustatius](https://www.visitstmaarten.com/things-to-do/st-eustatius/) |
| BL, MF, SX, TC | Gustavia, Marigot, Philipsburg, Cockburn Town | [Saint Barthélemy](https://www.saintbarth-tourisme.com/locations/gustavia), [Saint Martin](https://saint-martin.com/activites-saint-martin-sint-maarten-sxm/a-explorer-sint-maarten-st-martin/), [Sint Maarten](https://www.vacationstmaarten.com/our-island/philipsburg/) ve [Grand Turk](https://www.visittci.com/grand-turk/cockburn-town) |

Pago Pago geniş kentsel alanı temsil eder. [ABD sayımı](https://www2.census.gov/programs-surveys/decennial/2020/data/island-areas/american-samoa/population-and-housing-unit-counts/american-samoa-phc-table02.pdf#page=2) bu alanın içindeki yerleşimleri köy düzeyinde kaydeder. Bunlar ayrı seçenekler değildir. Mikronezya'da Colonia ve Kolonia ise farklı adalardadır. Smara'nın GeoNames kaydındaki ülke kodu farklı olduğundan [konumu](https://www.geonames.org/2461874/smara.html) atlasın mevcut sınırlarıyla birlikte değerlendirilmiştir.

## Şehir eklenmeyen 16 kayıt

Şehir düzeyinde bir merkez doğrulanamadığında ülke kutusu kullanılabilir. Burada eksik istatistik ile bir yerin kesinlikle şehri olmadığı iddiasını ayırıyoruz.

- AQ, BV, GS, HM, IO, TF, UM için araştırma, askerî veya koruma tesislerini şehir olarak saymadık. [Norveç Kutup Enstitüsü](https://npolar.no/en/themes/bouvetoya/), [Avustralya Antarktika Programı](https://www.antarctica.gov.au/antarctic-operations/stations-and-field-locations/heard-island/), [Birleşik Krallık denizaşırı toprakları](https://assets.publishing.service.gov.uk/media/69b1718558d4ef5adaf0e46a/UK_Overseas_Territories_Information_paper.pdf#page=5) ve [TAAF](https://taaf.fr/content/uploads/2021/10/livret-peda-expo-TAAF-2025web.pdf#page=9) bu ayrımda kullanıldı.
- CC, CX ve NF için küçük yerleşimleri ve tarihî alanları listeye eklemedik. [Hint Okyanusu toprakları](https://www.infrastructure.gov.au/sites/default/files/migrated/territories/publications/files/Final_Report_CKI_and_CC.pdf#page=77) ve [Norfolk Adası](https://www.infrastructure.gov.au/sites/default/files/documents/kingston-and-arthurs-vale-historic-area-heritage-management-plan-public-consultation-draft-july2024.pdf#page=20) kayıtlarını inceledik.
- MS için [Montserrat'ın eski başkentini](https://www.visitmontserrat.com/faqs/) güncel bir şehir olarak göstermedik. NR için [Yaren bölgesini](https://www.nauru.gov.nr/government-information-office/fact-sheet.aspx) şehir saymadık.
- NU, PN, TK ve WF için [Niue](https://www.gov.nu/media/pages/gazette/51f3b21e75-1758569294/niue-govt-gazette-vcbe-2025-en-5-18.9.2025.pdf#page=1), [Pitcairn](https://www.government.pn/), [Tokelau](https://www.tokelau.org.nz/site/tokelau/TDR4_English_pdf.pdf#page=19) ve [Wallis ve Futuna](https://www.wallis-et-futuna.gouv.fr/Actualites/Visite-des-villages-du-district-de-Hahake) kaynakları köyleri ve küçük yerleşimleri ayırt etmede kullanıldı.
