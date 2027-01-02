extends Node3D
# Lohn, Schwelle und gemeinsame Werte
# Nebenauftrag: Rasen mähen bei Nachbarn. Lohn und Schwelle hier ändern.
const LOHN := 20.0
const FERTIG_AB := 0.92        # ab hier zählt der Rasen als fertig
const ZELLE := 0.2
const NACHWACHSEN := 480.0     # Sekunden, bis es den Auftrag wieder gibt
const RADIUS := 0.55
var spiel: Node
var gaerten := []
var aktiv := -1
var maeher: Node3D
var raeder := []
var schnipsel: CPUParticles3D
var ton: AudioStreamPlayer
var tafel: PanelContainer
var tafel_text: Label
var balken: ProgressBar
var zeigen := 0.0
