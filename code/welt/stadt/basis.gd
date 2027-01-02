extends Node3D
# Gemeinsame Werte der Stadt
# Die Map: Boden, Fluss, Straßen, Grundstücke, Park, Pflanzen.
const HALB_X := 125.0     # halbe Kartenbreite (Ost-West)
const HALB_Z := 115.0     # halbe Kartentiefe (Nord-Süd)
const FLUSS_A := 40.0
const FLUSS_B := 56.0
var haeuser := []        # {"tuer","kasten","pos","basis","zuhause"}
var zuhause := {}
var belegt := []         # {"p": Vector3, "r": float}
var fenster_mat: StandardMaterial3D
var lampen_mat: StandardMaterial3D
var staub_mat: StandardMaterial3D
var staub_wolke: MultiMeshInstance3D
var neon := []
var lampen_lichter := []
var bruecken := []       # z-Werte
var hecke := []
var gaerten := []        # Nachbarsgärten zum Mähen: {"haus", "zaun_z"}
const RASEN := Rect2(-6.2, 5.9, 12.4, 7.7)   # Rasenfläche im Hauskoordinatensystem (x, z)
var frei_von_gras := []  # [Transform, Rect2 lokal]
var rng := RandomNumberGenerator.new()
var bau: Haeuser
var _laden := 0
