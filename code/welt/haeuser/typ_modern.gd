extends "res://welt/haeuser/balkon.gd"
# Moderne Flachdach-Häuser

func _typ_modern(n: Node3D, t: Transform3D, typ: String, zuhause: bool, w: float, d: float) -> float:
	var z := d / 2
	var tuer_x := 0.0
	var putz := Mat.flaeche("putz", [Color(0.97, 0.97, 0.95), Color(0.33, 0.35, 0.38), Color(0.82, 0.79, 0.72)][rng.randi() % 3])
	block(n, Vector3(0, 1.7, 0), Vector3(w, 3.4, d), putz)
	block(n, Vector3(-0.9, 4.9, 0.3), Vector3(w - 1.8, 3.0, d), Mat.flaeche("putz", Color(0.96, 0.96, 0.94)))
	block(n, Vector3(w * 0.27, 1.95, z + 0.04), Vector3(w * 0.4, 2.9, 0.06), _mat("holz"))
	fenster(t, Vector3(w * 0.27, 1.8, z + 0.09), 2.6, 1.9, "anthrazit")
	fenster(t, Vector3(-2.4, 5.0, z + 0.33), 3.4, 2.0, "anthrazit")
	fenster(t, Vector3(1.4, 5.0, z + 0.33), 1.4, 2.0, "anthrazit", false)
	# Dachterrasse neben dem Obergeschoss
	var stil: int = [0, 1, 2, 4][rng.randi() % 4]
	var x0 := w / 2 - 1.75
	var x1 := w / 2 - 0.05
	teil("holz", t, Vector3(w / 2 - 0.9, 3.42, 0), Vector3(1.8, 0.05, d))
	gelaender(t, Vector3(x0, 3.42, z - 0.05), Vector3(x1, 3.42, z - 0.05), stil, "anthrazit")
	gelaender(t, Vector3(x1, 3.42, -z + 0.05), Vector3(x1, 3.42, z - 0.05), stil, "anthrazit")
	gelaender(t, Vector3(x0, 3.42, -z + 0.05), Vector3(x1, 3.42, -z + 0.05), stil, "anthrazit")
	for i in 3:
		_topf(t, Vector3(x1 - 0.3, 3.44, -z + 0.5 + i * (d - 1.0) / 2), 1.2)
	_flachdach(n, t * Transform3D(Basis(), Vector3(-0.9, 0, 0.3)), w - 1.8, d, 6.4)
	rundum(t, w, d, [1.8], "anthrazit")
	rundum(t * Transform3D(Basis(), Vector3(-0.9, 0, 0.3)), w - 1.8, d, [5.0], "anthrazit")
	drumherum(t, w, d, 3.4)
	tuer_x = -w * 0.22
	eingang(n, t, tuer_x, z, 0)
	_kollision(n, Vector3(0, 3.2, 0), Vector3(w, 6.4, d))
	return tuer_x
