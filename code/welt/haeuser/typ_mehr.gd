extends "res://welt/haeuser/typ_modern.gd"
# Mehrfamilienhäuser mit Balkonen

func _typ_mehr(n: Node3D, t: Transform3D, typ: String, zuhause: bool, w: float, d: float) -> float:
	var z := d / 2
	var tuer_x := 0.0
	var etagen := rng.randi_range(4, 5)
	var h := etagen * 3.0 + 0.5
	block(n, Vector3(0, h / 2, 0), Vector3(w, h, d), Mat.flaeche("putz", PUTZ[rng.randi() % PUTZ.size()]))
	block(n, Vector3(0, h / 2, z + 0.05), Vector3(3.2, h, 0.12), Mat.flaeche("putz", Color(0.3, 0.32, 0.36)))
	# jedes Haus bekommt eigene Balkone
	var stil := rng.randi() % STILE
	var platte: String = ["balkon_rot", "balkon_blau", "balkon_gelb", "anthrazit"][rng.randi() % 4]
	var breite := rng.randf_range(2.9, 3.7)
	var tiefe := rng.randf_range(1.3, 1.6)
	var luecken := rng.randf() < 0.3     # versetzte Balkone
	var versatz := not luecken
	for e in etagen:
		var y := 1.8 + e * 3.0
		for x in [-4.3, 4.3]:
			if e > 0 and (versatz or e % 2 == (0 if x < 0 else 1) or not luecken):
				balkon(t, x, y - 1.06, z, breite, tiefe, stil, platte)
			else:
				fenster(t, Vector3(x, y, z + 0.02), 2.0, 1.7, "anthrazit")
		if e > 0:
			fenster(t, Vector3(0, y, z + 0.12), 1.3, 1.6, "anthrazit")
		rundum(t, w, d, [y], "anthrazit")
	_flachdach(n, t, w, d, h)
	drumherum(t, w, d, h)
	eingang(n, t, 0, z + 0.1, 3)
	_kollision(n, Vector3(0, h / 2, 0), Vector3(w, h, d))
	return tuer_x
