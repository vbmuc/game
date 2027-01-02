# Wo ändere ich was?
| Wunsch | Datei |
|---|---|
| Lohn Rasen, „fertig ab 92 %“ | jobs/rasen/basis.gd |
| Rasenmäher Aussehen / Motor / Prozentliste | jobs/rasen/maeher.gd, motor.gd, tafel.gd |
| Gras-Aussehen und Höhe | welt/wiese.gdshader, welt/wiese.gd |
| Wo Gras wächst | welt/stadt/wiesenmaske.gd |
| Ein Haustyp | welt/haeuser/typ_*.gd |
| Türen, Dach, Zäune, Seitenfenster | welt/haeuser/eingang.gd, dach.gd, zaun.gd, umgebung.gd |
| Welche Häuser wo, Rasen-Gärten | welt/stadt/siedlung.gd, bauplatz.gd |
| Straßenverlauf / Aussehen | welt/strassen.gd / welt/stadt/strassenbau.gd |
| Fluss, Park, Lampen, Bäume | welt/stadt/fluss.gd, park.gd, lampen.gd, natur.gd |
| Menschen, Hunde, wer wo läuft | leute/teile/figur.gd, hund.gd, laufen.gd, leute/leute.gd |
| Autos, Verkehr | autos/ |
| iPad-Seiten | ipad/teile/seite_*.gd |
| Texte auf dem Bildschirm, Job-Start | spiel/anzeige.gd, steuerung.gd |
| Wetter, Licht, Farben | welt/wetter.gd, welt/wetter/aufbau.gd |
| Preise, Job-Texte, Tasten | daten/daten.gd |
| Laufen, Fahrrad | spieler/spieler.gd |
| Story | story/intro.gd |

Neue Dateien klein halten (unter ca. 120 Zeilen). Tests: `-- --autotest` (auch `--rasen`, `--stadt`, `--maus`, `--kurz`).
