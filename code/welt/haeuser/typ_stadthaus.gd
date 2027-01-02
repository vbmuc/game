extends "res://welt/haeuser/typ_bungalow.gd"
# Stadthäuser und Klinkerhäuser (auch Zuhause)

func _typ_stadthaus(n: Node3D, t: Transform3D, typ: String, zuhause: bool, w: float, d: float) -> float:
	var z := d / 2
	var tuer_x := 0.0
	var etagen := 2 if zuhause else rng.randi_range(2, 3)
	var h := etagen * 3.0 + 0.6
	var ton: Color = PUTZ[rng.randi_range(1, PUTZ.size() - 1)]
	var wand := Mat.flaeche("ziegel") if typ == "klinker" else Mat.flaeche("putz", ton)
	block(n, Vector3(0, h / 2, 0), Vector3(w, h, d), wand)
	block(n, Vector3(0, 0.3, 0), Vector3(w + 0.14, 0.6, d + 0.14), Mat.flaeche("gehweg", Color(0.5, 0.5, 0.5)))
	block(n, Vector3(0, 3.45, z), Vector3(w + 0.12, 0.16, 0.16), _mat("weiss"))
	tuer_x = -2.4 if rng.randf() < 0.5 else 2.4
	var mit_balkon := zuhause or rng.randf() < 0.55
	var stil: int = [1, 1, 2, 3, 0][rng.randi() % 5]
	for e in etagen:
		for x in [-2.4, 0.0, 2.4]:
			if mit_balkon and e == 1 and x == -tuer_x:
				balkon(t, x, 3.75, z, 2.5, 1.1, stil, "balkon_rot")
			elif not (e == 0 and x == tuer_x):
				fenster(t, Vector3(x, 1.9 + e * 3.0, z + 0.02), 1.15, 1.45)
	rundum(t, w, d, range(etagen).map(func(e): return 1.9 + e * 3.0))
	drumherum(t, w, d, h)
	_satteldach(n, t, w, d, h, DACH[rng.randi() % DACH.size()], wand)
	eingang(n, t, tuer_x, z, 1 if zuhause else rng.randi_range(1, 2))
	_kollision(n, Vector3(0, h / 2, 0), Vector3(w, h, d))
	return tuer_x
