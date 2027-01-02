extends "res://welt/stadt/fuellung.gd"
# Park, Bänke, Kiosk

func _park() -> void:
	var weg := Mat.flaeche("gehweg", Color(0.95, 0.85, 0.65))
	Bau.kasten(self, Vector3(72, 0.02, 32), Vector3(3, 0.04, 46), weg)
	Bau.kasten(self, Vector3(74, 0.025, 30), Vector3(34, 0.04, 3), weg)
	Bau.zylinder(self, Vector3(72, 0.35, 30), 4.0, 0.7, Mat.flaeche("gehweg"))
	Bau.zylinder(self, Vector3(72, 0.68, 30), 3.6, 0.1, Mat.farbe(Color(0.15, 0.45, 0.55), 0.05, 0.3))
	fest_rund(Vector3(72, 0.35, 30), 4.0, 0.7)
	fest_rund(Vector3(72, 1.2, 30), 0.35, 2.4)
	Bau.zylinder(self, Vector3(72, 1.4, 30), 0.3, 1.6, Mat.flaeche("gehweg"), 0.2)
	Bau.kugel(self, Vector3(72, 2.4, 30), 0.45, Mat.farbe(Color(0.6, 0.85, 0.95), 0.05, 0.2))
	var holz := Mat.flaeche("holz")
	var eisen := Mat.farbe(Color(0.12, 0.12, 0.12), 0.5, 0.8)
	for p in baenke():
		Bau.kasten(self, p + Vector3(0, 0.46, 0), Vector3(2.0, 0.08, 0.55), holz, true)
		Bau.kasten(self, p + Vector3(0, 0.92, 0.3), Vector3(2.0, 0.45, 0.07), holz)
		for x in [-0.8, 0.8]:
			Bau.kasten(self, p + Vector3(x, 0.23, 0), Vector3(0.1, 0.46, 0.5), eisen)
	Bau.schild(self, Vector3(62, 2.6, 9), "STADTPARK", 96, Color(0.8, 1, 0.7), PI)
	Bau.kasten(self, Vector3(63, 1.4, 17), Vector3(3.5, 2.8, 3), Mat.flaeche("putz", Color(0.55, 0.85, 0.75)), true)
	Bau.kasten(self, Vector3(63, 2.95, 17), Vector3(4.2, 0.2, 3.7), Mat.farbe(Color(0.7, 0.15, 0.15), 0.5))
	for s in [-1.0, 1.0]:
		Bau.kasten(self, Vector3(63, 1.65, 17 + s * 1.52), Vector3(2.4, 1.1, 0.05), fenster_mat)
		Bau.kasten(self, Vector3(63, 1.05, 17 + s * 1.7), Vector3(2.8, 0.1, 0.45), holz)
		var l := Bau.schild(self, Vector3(63, 3.55, 17 + s * 1.8), "KIOSK", 110, Color(1, 0.2, 0.55), 0.0 if s > 0 else PI)
		l.outline_size = 0
		l.double_sided = false

static func baenke() -> Array:
	return [Vector3(66, 0, 33), Vector3(79, 0, 33), Vector3(66, 0, 27), Vector3(79, 0, 27), Vector3(74.5, 0, 47), Vector3(74.5, 0, 16)]
